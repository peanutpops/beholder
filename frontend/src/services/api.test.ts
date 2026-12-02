import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  activeEncounterFixture,
  campaignFixture,
  goblinFixture,
  goblinInputFixture,
  savedEncounterFixture,
} from '../test-fixtures/campaign.fixture';
import {
  addEncounterMonsters,
  ApiError,
  createEncounter,
  createMonster,
  deleteEncounter,
  deleteMonster,
  fetchCampaign,
  updateEncounter,
  updateMonster,
} from './api';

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

describe('updateEncounter', () => {
  const { id: encounterId, ...encounterInput } = activeEncounterFixture;

  it('envia o estado completo com PUT /encounters/:id e devolve o encontro salvo', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, activeEncounterFixture));

    await expect(updateEncounter(encounterId, encounterInput)).resolves.toEqual(
      activeEncounterFixture,
    );
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/encounters/${encounterId}$`));
    expect(init?.method).toBe('PUT');
    expect(JSON.parse(init?.body as string)).toEqual(encounterInput);
  });

  it('transforma o 409 em ApiError com a mensagem do contrato', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(409, {
        error: {
          code: 'ACTIVE_ENCOUNTER_CONFLICT',
          message: 'Já existe um encontro ativo nesta campanha.',
        },
      }),
    );

    const updating = updateEncounter(encounterId, encounterInput);
    await expect(updating).rejects.toBeInstanceOf(ApiError);
    await expect(updating).rejects.toThrow('Já existe um encontro ativo nesta campanha.');
  });
});

describe('encontros: criar, adicionar monstros e excluir', () => {
  const monsters = [{ monsterId: goblinFixture.id, quantity: 3 }];

  it('cria o encontro com POST /campaigns/:id/encounters', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, savedEncounterFixture));

    await expect(
      createEncounter(campaignFixture.id, { name: 'Emboscada', monsters }),
    ).resolves.toEqual(savedEncounterFixture);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/campaigns/${campaignFixture.id}/encounters$`));
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual({ name: 'Emboscada', monsters });
  });

  it('adiciona monstros com POST /encounters/:id/monsters', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, savedEncounterFixture));

    await addEncounterMonsters(savedEncounterFixture.id, monsters[0]);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/encounters/${savedEncounterFixture.id}/monsters$`));
    expect(init?.method).toBe('POST');
    expect(JSON.parse(init?.body as string)).toEqual(monsters[0]);
  });

  it('exclui com DELETE /encounters/:id e devolve undefined no 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteEncounter(savedEncounterFixture.id)).resolves.toBeUndefined();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(new RegExp(`/api/v1/encounters/${savedEncounterFixture.id}$`));
    expect(init?.method).toBe('DELETE');
  });

  it('transforma o 404 de um encontro inexistente em ApiError com a message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(404, { error: { code: 'NOT_FOUND', message: 'Encontro não encontrado.' } }),
    );

    await expect(deleteEncounter(savedEncounterFixture.id)).rejects.toThrow(
      'Encontro não encontrado.',
    );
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
