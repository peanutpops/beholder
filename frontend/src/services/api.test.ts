import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  campaignFixture,
  goblinFixture,
  goblinInputFixture,
} from '../test-fixtures/campaign.fixture';
import { ApiError, createMonster, deleteMonster, fetchCampaign, updateMonster } from './api';

const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal('fetch', fetchMock);

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  fetchMock.mockReset();
  vi.restoreAllMocks();
});

describe('request: sucesso', () => {
  it('devolve o JSON da resposta e não manda Content-Type num GET', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, campaignFixture));

    await expect(fetchCampaign(campaignFixture.id)).resolves.toEqual(campaignFixture);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/campaigns/${campaignFixture.id}$`));
    expect(init?.headers).toBeUndefined();
  });

  it('envia o corpo em JSON no POST de monstro', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, goblinFixture));

    await expect(createMonster(campaignFixture.id, goblinInputFixture)).resolves.toEqual(
      goblinFixture,
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/campaigns/${campaignFixture.id}/monsters$`));
    expect(init).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(goblinInputFixture),
    });
  });

  it('usa PUT /monsters/:id para editar', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, goblinFixture));

    await updateMonster(goblinFixture.id, goblinInputFixture);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/monsters/${goblinFixture.id}$`));
    expect(init?.method).toBe('PUT');
  });

  it('devolve undefined no 204 do DELETE', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteMonster(goblinFixture.id)).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE');
  });
});

describe('request: erros', () => {
  it('transforma o erro do contrato em ApiError com message e details', async () => {
    const details = [{ field: 'actions.1.name', message: 'Campo obrigatório.' }];
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details },
      }),
    );

    const error = await fetchCampaign(campaignFixture.id).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: 'Dados inválidos.', details });
  });

  it('usa details vazio quando o erro não traz details (ex.: 404)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { error: { code: 'NOT_FOUND', message: 'Monstro não encontrado.' } }),
    );

    await expect(deleteMonster(goblinFixture.id)).rejects.toMatchObject({
      message: 'Monstro não encontrado.',
      details: [],
    });
  });

  it('troca a falha de rede por "Não foi possível conectar à API."', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(fetchCampaign(campaignFixture.id)).rejects.toThrow(
      'Não foi possível conectar à API.',
    );
  });

  it('responde "Erro inesperado (HTTP N)." quando o corpo não é JSON', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response('<html>Bad Gateway</html>', { status: 502 }));

    await expect(fetchCampaign(campaignFixture.id)).rejects.toThrow('Erro inesperado (HTTP 502).');
    // O erro de leitura vai para o log em vez de sumir (AGENTS.md, seção 6).
    expect(console.error).toHaveBeenCalled();
  });
});
