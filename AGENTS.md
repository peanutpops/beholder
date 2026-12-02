# Guia de Código — Beholder

Regras e contexto que toda IA (e todo integrante) segue ao gerar ou revisar código neste repositório. Se a ferramenta não lê este arquivo sozinha, cole-o no início da conversa.

## 1. O projeto

O Beholder é o projeto final da disciplina "IA no Ciclo de Vida do Software": uma ferramenta para mestres de RPG de mesa, construída etapa por etapa conforme o PDF da disciplina (1 pacote de contexto → 2 esqueleto ambulante → 3 guia de código → 4 banco → 5 backend → 6 frontend → 7 testes → 8 retrospectiva). Faça só a etapa ou o ponto pedido; o grupo revisa cada passo.

A documentação em `docs/` é a referência para o código. Leia antes de gerar código e não invente endpoints, tabelas ou campos que não estejam lá:

| Arquivo | Conteúdo |
| :--- | :--- |
| `requisitos_e_historias_de_usuario_sistema_rpg.md` | HUs. A seção 5 define o escopo do protótipo: **HU01, HU03A, HU03B e HU04** (HU02, HU05 e HU06 ficam no backlog). |
| `adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md` | ADR-001 a ADR-007 e a stack. |
| `contrato_da_api_rest.md` | Endpoints, catálogo de erros e regras de validação. |
| `modelagem_banco_de_dados.md` | Schema PostgreSQL, `schema.prisma`, constraints SQL extras e seeds. |
| `diagramas_c4.md` | Diagramas C4 em Mermaid. Os `nivel*beholder.png` são exportações desses blocos e precisam ser exportados de novo quando o Mermaid mudar. |

Se o código e a documentação divergirem, não corrija nenhum dos dois: aponte a divergência (o que cada lado diz e onde) e deixe um integrante do grupo decidir e corrigir. Os documentos se referenciam (contrato ↔ modelagem ↔ ADRs), então uma divergência costuma envolver mais de um arquivo.

## 2. Arquitetura

Três contêineres (ADR-001): SPA React + Vite na **Vercel** → API REST (Node + Express + TypeScript) no **Render** → PostgreSQL no **Neon**, acessado só pelo Prisma. Sem autenticação (ADR-007); o isolamento é por campanha (`campaign_id`).

Decisões que atravessam vários arquivos:

- **O estado do combate vive no cliente** (Zustand, ADR-004). Não há endpoints granulares de combate: o cliente envia o encontro inteiro com `PUT /api/v1/encounters/:id`. A lista `combatants` é completa (quem some dela é removido) e a ordem dela vira a coluna `position`.
- **Snapshot no servidor** (ADR-003): instâncias de monstro só nascem em `POST /campaigns/:id/encounters` e `POST /encounters/:id/monsters`, copiando as estatísticas do molde para `combatants`. `template_id` usa `ON DELETE SET NULL`. PJs são combatentes com `type = 'pc'` e estatísticas anuláveis.
- **Um encontro ativo por campanha**, garantido por um índice único parcial escrito em SQL na migration (o Prisma não o representa) → a API responde `409 ACTIVE_ENCOUNTER_CONFLICT`. Confira se migrations futuras do `prisma migrate dev` não apagam esse índice.
- `GET /health` fica na raiz, fora de `/api/v1`, e executa `SELECT 1` (200 ok, 503 se o banco não responde).
- Verificações "existe e depois grava" (ex.: conferir a campanha antes de criar o monstro) não são atômicas. Se o registro for apagado entre as duas consultas, a resposta é `500` em vez de `404`; com um mestre só (ADR-007), isso é aceito.
- **Versões fixas:** Prisma na **versão 6** (`prisma-client-js`, `url` no datasource); TypeScript em `^5`, porque o `typescript-eslint` não suporta o TypeScript 7; `@types/node` do backend na versão 22, a mesma do `engines`. A validação usa **Zod 4**.

## 3. Camadas

**Backend** (`backend/src`), na ordem em que uma requisição passa:

| Camada | Pode | Não pode |
| :--- | :--- | :--- |
| `routes/` | Ligar método + caminho ao controller | Ter lógica |
| `controllers/` | Validar a entrada com Zod, chamar o service, montar a resposta HTTP | Regra de negócio, acesso ao banco |
| `services/` | Regras de negócio (snapshot, numeração "Goblin 1, 2", um encontro ativo) | Conhecer Express (`req`, `res`) ou Prisma |
| `repositories/` | Único lugar com Prisma e SQL | Regra de negócio |

Rotas `/campaigns/:id/<filho>` (ex.: `POST /campaigns/:id/monsters`) são registradas em `campaign.routes.ts`, mas apontam para o controller do filho (`monster.controller.ts`). Rotas `/<filho>/:id` ficam no router do filho (`monster.routes.ts`).

Pastas de apoio do backend:

- `src/server.ts` só sobe o servidor; `src/app.ts` monta o Express (CORS via `CORS_ORIGIN`, `express.json()`, `/health`, rotas e middleware de erros).
- `middlewares/error-handler.ts`: o único ponto que converte erros em resposta HTTP (seção 6).
- `errors/`: erros de domínio, um por arquivo (`campaign-not-found-error.ts`), nunca dentro de um service. Erros de "recurso inexistente" estendem `NotFoundError`, que o middleware converte em `404`.
- `schemas/`: schemas Zod usados por mais de um controller. Cada recurso tem o seu schema de `:id`, `schemas/<recurso>-id-param.schema.ts`, com a mensagem do contrato (ex.: `campaignIdParamSchema`, "ID da campanha inválido."). Schemas de um só recurso ficam em `controllers/<recurso>.schema.ts`.
- Tipos de resposta usados por mais de um repositório (ex.: o formato do monstro) são definidos uma vez só, no repositório do recurso.

**Frontend** (`frontend/src`):

| Camada | Pode | Não pode |
| :--- | :--- | :--- |
| Componentes e páginas | Exibir dados e disparar ações | Regra de negócio, chamada HTTP direta |
| Store (Zustand) | Estado da tela e casos de uso | Saber detalhes de HTTP |
| Domínio | Regras puras em TypeScript (iniciativa, turnos, dados) | Importar React, fetch ou a store |
| Serviço de API | Única camada que chama a API, com a URL vinda de `VITE_API_URL` | Regra de negócio |

## 4. Nomes

- Código em inglês, usando os nomes do domínio da modelagem: `Campaign`, `SessionNote`, `Monster`, `Encounter`, `Combatant`.
- `camelCase` para variáveis e funções, `PascalCase` para tipos, classes e componentes React.
- Arquivos em `kebab-case` (`encounter.service.ts`); componentes React em `PascalCase.tsx`.
- Funções começam com verbo (`createEncounter`, `advanceTurn`); booleanos com `is`/`has` (`isActive`).
- Sem abreviações obscuras (`enc`, `cmb`) nem nomes vagos sozinhos (`data`, `info`, `temp`): diga o que o valor é (`encounterInput`, `monsterStats`).
- Funções que tratam eventos no React seguem a convenção `handle` + evento (`handleSubmit`, `handleNextTurn`).

## 5. Limites

Verificados pelo ESLint (`backend/eslint.config.js` e `frontend/eslint.config.js`).

| Regra | Limite |
| :--- | :--- |
| Linhas por função | 50 (componentes React em `.tsx`: 100, porque o JSX ocupa linhas) |
| Parâmetros por função | 3 (acima disso, receba um objeto) |
| Complexidade ciclomática | 10 |
| Aninhamento de blocos | 3 |
| Linhas por arquivo | 300 |

## 6. Tratamento de erros

- Respostas de erro seguem o formato do contrato: `{ "error": { "code", "message", "details"? } }`.
- Entrada inválida → `400 VALIDATION_ERROR`; recurso inexistente → `404 NOT_FOUND`; segundo encontro ativo → `409 ACTIVE_ENCOUNTER_CONFLICT`; erro inesperado → `500 INTERNAL_ERROR`.
- Services lançam erros específicos (ex.: `EncounterNotFoundError`); um middleware único converte para HTTP.
- Nunca `catch` vazio nem `catch` genérico que esconde o erro. Detalhes técnicos vão para o log, nunca para a resposta.

## 7. Comentários

- Comente o **porquê** (uma decisão, uma regra do RPG), nunca o que o código já diz.
- Sem código comentado e sem `TODO` sem dono.

## 8. Testes

- Toda regra de `services/` do backend tem teste unitário (Vitest).
- Todo endpoint tem teste de integração (Vitest + Supertest), cobrindo sucesso e os erros do contrato.
- O que depende do banco (cascatas, `SET NULL`, ordenação, transações, `position`, índice de encontro ativo) é testado contra o PostgreSQL local do `backend/compose.yaml`, em `<recurso>-<ação>.db.test.ts`, ao lado do `.routes.test.ts`. Esses testes começam com `beforeEach(resetDatabase)` e criam os dados pela própria API (`src/test-setup/database.ts`).
- Os testes nunca usam o Neon: o `vitest.config.ts` lê `TEST_DATABASE_URL`, recusa qualquer host que não seja local e aplica as migrations antes de rodar.
- Use dados fictícios; nunca dados pessoais reais.
- Testes ficam ao lado do arquivo testado (`campaign.service.test.ts`). Testes de integração ficam em um arquivo por endpoint, `<recurso>-<ação>.routes.test.ts` (ex.: `campaign-create.routes.test.ts`), com um `vi.mock` que simula só as funções de repositório usadas por aquele endpoint (um `vi.mock` por repositório, quando o service usa mais de um). Dados de exemplo usados por mais de um arquivo de teste ficam em `src/test-fixtures/`.
- **Frontend:** Vitest + Testing Library em `jsdom` (`frontend/vitest.config.ts`), sem backend nem banco. Todo domínio, serviço de API, store e componente ou página com regra de tela (formulário, erros por campo, estados de carregamento/erro/vazio, confirmação) tem teste:
  - serviço de API: `fetch` simulado com `vi.stubGlobal`, conferindo URL, método, corpo e a conversão dos erros do contrato;
  - store: um `vi.mock` de `services/api`, com a store zerada antes de cada teste (`useCampaignStore.getInitialState()`);
  - componentes e páginas: as ações da store trocadas por `vi.fn()` com `useCampaignStore.setState`, e os elementos buscados pelo papel e pelo rótulo acessível (`getByRole('textbox', { name: 'Nome' })`), sem `data-testid`; assim o teste também garante os rótulos e o uso pelo teclado (`userEvent`).
- O ESLint conta o callback de cada `describe` como função (limite de 50 linhas): separe os cenários em vários `describe` (ex.: sucesso, 400, 404/500).

## 9. Segurança

- Senhas, tokens e strings de conexão só em variáveis de ambiente (`.env`, nunca commitado). Modelos sem valores em `.env.example`.
- Nunca cole segredos ou dados pessoais em prompts.
- Antes de instalar uma biblioteca sugerida pela IA, confira se ela existe e é mantida.

## 10. Comandos

Dentro de `backend/`:

```bash
docker compose up -d # sobe o PostgreSQL dos testes (compose.yaml); precisa estar no ar para o npm test
npm install          # também roda `prisma generate` (postinstall)
npm run dev          # tsx em modo watch; lê backend/.env se existir
npm start            # o que o Render executa
npm test             # Vitest (unitários e integração, com o banco de TEST_DATABASE_URL)
```

Dentro de `frontend/`:

```bash
npm install
npm run dev          # Vite em http://localhost:5173; lê frontend/.env se existir
npm run build        # o que a Vercel executa (gera dist/)
npm test             # Vitest + Testing Library em jsdom; não precisa do backend nem do banco
```

Nos dois:

```bash
npm run lint         # ESLint com os limites da seção 5
npm run format:check # confere a formatação do Prettier em src (npm run format corrige)
npm run typecheck    # tsc --noEmit: checagem de tipos em modo strict
```

Os dois lados têm `tsconfig.json` em modo `strict`, só para checagem de tipos (`noEmit`): o `tsx` e o Vite removem os tipos sem verificá-los, então quem verifica é o `npm run typecheck`.

Antes de cada commit, rode `npm run lint && npm run format:check && npm run typecheck && npm test` no lado que mudou. Commits pequenos, um incremento que funciona por vez.

## 11. Variáveis de ambiente e deploy

| Variável | Onde | Valor |
| :--- | :--- | :--- |
| `DATABASE_URL` | Backend / Render | String do Neon, com `?sslmode=require` |
| `TEST_DATABASE_URL` | Backend local (`.env`) | Banco do `compose.yaml` (`localhost:5433`). Só para `npm test`; precisa ser local |
| `CORS_ORIGIN` | Backend / Render | Origens liberadas, separadas por vírgula. Sem ela, qualquer origem é aceita |
| `PORT` | Backend / Render | Definida automaticamente pelo Render |
| `VITE_API_URL` | Frontend / Vercel | URL da API no Render, sem barra no final |

Os modelos ficam em `backend/.env.example` e `frontend/.env.example`.

- **Render** (backend): Runtime `Node` (não Docker), Root Directory `backend`, Build `npm install`, Start `npm start`. O plano gratuito hiberna; o primeiro acesso pode levar cerca de 1 minuto.
- **Vercel** (frontend): Root Directory `frontend`, preset Vite. As variáveis `VITE_` entram no build, então mudar uma exige novo deploy. O `vercel.json` da raiz não é usado, porque a Vercel aponta para `frontend/`.

## 12. Estrutura fixa de prompt

Todo pedido de código à IA segue este modelo:

```text
CONTEXTO: <história de usuário e trecho do contrato/modelagem envolvidos>
TAREFA: <uma coisa só: um endpoint, um componente, uma migration>
CRITÉRIOS DE QUALIDADE: siga o AGENTS.md (camadas, nomes, limites, erros, testes)
RESTRIÇÕES: <o que não pode mudar; bibliotecas permitidas>
FORMATO DE SAÍDA: apenas os arquivos criados ou alterados, com os testes
```
