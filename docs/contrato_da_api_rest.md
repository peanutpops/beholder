# Contrato da API REST (v1) - Sistema Beholder

Com base nos requisitos, histórias de usuário e nas decisões arquiteturais (ADRs 001 a 007), o contrato da API foi desenhado seguindo o princípio **KISS (Keep It Simple, Stupid)**, removendo endpoints redundantes e aproveitando as seguintes definições arquiteturais:

1. **Sem autenticação (ADR-007):** O sistema atende a um mestre único e opera sem fluxo de login ou tokens.
2. **Processamento no cliente (ADR-005):** O frontend possui motor próprio de rolagem de dados e busca indexada em memória, eliminando rotas de cálculo ou pesquisa complexa no servidor.
3. **Carga agregada (ADR-002):** O carregamento de uma campanha ocorre em uma única requisição agregada para garantir performance abaixo de $1,5\text{s}$ (Matriz de Validação).
4. **Sincronização consolidada (ADR-004):** O estado do combate vive na *store* reativa do cliente (Zustand), sincronizando o encontro/combate como um documento consolidado.

---

## Especificações Gerais

* **Base URL:** `/api/v1`
* **Formato de Dados:** `application/json` (UTF-8)
* **Padrão de Erro (ADR-006):**
  ```json
  {
    "error": {
      "code": "RESOURCE_NOT_FOUND",
      "message": "Descrição legível do erro."
    }
  }
  ```

---

## 1. Infraestrutura e Compêndio

| Método | Rota | Descrição | Payload / Resposta |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Healthcheck exigido pelo Render/Neon (ADR-001 e ADR-006). | **200 OK:** `{ "status": "ok", "db": "connected" }` |
| `GET` | `/srd` | Baixa o compêndio completo para indexação em memória no cliente (ADR-005 / HU06). | **200 OK:** `[{ "id", "category", "title", "content" }]` |

---

## 2. Campanhas (Agregado Raiz)

Para cumprir a meta de carregamento em $<1,5\text{s}$ e simplificar a sincronização (ADR-002), `GET /campaigns/:id` retorna **toda a árvore da campanha** de uma só vez.

| Método | Rota | Descrição | Payload (Request) | Resposta (200 / 201 / 204) |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/campaigns` | Lista campanhas existentes (HU01). | — | `[{ "id", "name", "system", "updatedAt" }]` |
| `POST` | `/campaigns` | Cria nova campanha (HU01). | `{ "name", "system" }` | `{ "id", "name", "system" }` |
| `GET` | `/campaigns/:id` | **Carga completa** da campanha (Notas, PJs, Bestiário, Encontros e Combate Ativo). | — | `{ "id", "name", "system", "notes": [...], "pcs": [...], "monsters": [...], "encounters": [...] }` |
| `DELETE` | `/campaigns/:id` | Remove uma campanha e seus dados em cascata. | — | **204 No Content** |

---

## 3. Notas de Sessão (HU01)

| Método | Rota | Descrição | Payload (Request) | Resposta (200 / 201 / 204) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/notes` | Cria nota de sessão (data gerada no servidor). | `{ "title", "content" }` | `{ "id", "title", "content", "createdAt" }` |
| `PUT` | `/notes/:id` | Edita título ou texto da nota. | `{ "title", "content" }` | `{ "id", "title", "content", "createdAt" }` |
| `DELETE` | `/notes/:id` | Exclui uma nota. | — | **204 No Content** |

---

## 4. Fichas de PJs - Visão do Mestre (HU02)

| Método | Rota | Descrição | Payload (Request) | Resposta (200 / 201 / 204) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/pcs` | Cadastra métricas defensivas/passivas do PJ. | `{ "name", "ac", "maxHp", "currentHp", "passivePerception" }` | `{ "id", ...campos }` |
| `PATCH` | `/pcs/:id` | Atualização parcial (ex.: alteração rápida de `currentHp` em combate). | `{ "currentHp"?: number, "ac"?: number, ... }` | `{ "id", ...camposAtualizados }` |
| `DELETE` | `/pcs/:id` | Remove PJ da campanha. | — | **204 No Content** |

---

## 5. Bestiário / Moldes de Monstros (HU03A)

| Método | Rota | Descrição | Payload (Request) | Resposta (200 / 201 / 204) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/monsters` | Cria molde de monstro na biblioteca. | `{ "name", "ac", "maxHp", "speed", "actions": [{ "name", "attackBonus", "damageFormula", "description" }] }` | `{ "id", ...campos }` |
| `PUT` | `/monsters/:id` | Atualiza molde (não afeta encontros já criados - ADR-003). | Mesmo do `POST` | `{ "id", ...campos }` |
| `DELETE` | `/monsters/:id` | Remove molde do bestiário. | — | **204 No Content** |

---

## 6. Encontros e Combate Ativo (HU03B e HU04)

Para manter a API extremamente simples e atender ao **ADR-003 (Snapshot)** e **ADR-004 (Estado em memória com sync agrupado)**, um Encontro funciona tanto como **preparação** quanto como **rastreador de combate ativo** (`isActive: true`).

| Método | Rota | Descrição | Payload (Request) | Resposta (200 / 201 / 204) |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/encounters` | Cria encontro pré-montado. O backend recebe os IDs/quantidades dos monstros, aplica o **Snapshot** e numera (`Goblin 1`, `Goblin 2`). | `{ "name", "monsters": [{ "monsterId", "quantity": 3 }] }` | `{ "id", "name", "round": 1, "turnIndex": 0, "isActive": false, "combatants": [...] }` |
| `PUT` | `/encounters/:id` | **Sincronização do Combate (ADR-004):** Salva o estado completo do encontro/combate (ordem de iniciativa, rodada, turno atual, PVs e condições das instâncias) em uma única chamada. | `{ "name", "round", "turnIndex", "isActive", "combatants": [{ "id", "name", "type", "initiative", "ac", "maxHp", "currentHp", "tempHp", "conditions": ["Envenenado"], "actions": [...] }] }` | Objeto do encontro atualizado |
| `DELETE` | `/encounters/:id` | Exclui encontro. | — | **204 No Content** |

---

## Resumo das Simplificações Arquiteturais

* **Total de 16 endpoints** cobrindo 100% das Histórias de Usuário e ADRs.
* **Zero endpoints de ação granular de combate** (como `/next-turn` ou `/apply-damage`): como o estado do combate é gerenciado pelo Zustand no cliente com *Undo/Redo* e atualização otimista (ADR-004), o cliente apenas envia o estado consolidado via `PUT /encounters/:id` (com *debounce* para dano/condições e envio imediato na troca de turno).
* **Remoção de rotas de listagem redundantes:** Como `GET /campaigns/:id` carrega a campanha inteira de uma vez (ADR-002), não há necessidade de `GET /campaigns/:id/notes`, `GET /campaigns/:id/pcs` ou `GET /campaigns/:id/monsters`.