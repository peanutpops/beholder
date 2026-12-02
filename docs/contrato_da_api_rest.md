# Contrato da API REST (v1) - Sistema Beholder

Com base nos requisitos, nas histórias de usuário do escopo do protótipo (**HU01, HU03A, HU03B e HU04** — ver seção 5 do documento de requisitos) e nas decisões arquiteturais (ADRs 001 a 007), o contrato da API foi desenhado seguindo o princípio **KISS (Keep It Simple, Stupid)**, removendo endpoints redundantes e aproveitando as seguintes definições arquiteturais:

1. **Sem autenticação (ADR-007):** O sistema atende a um mestre único e opera sem fluxo de login ou tokens.
2. **Processamento no cliente (ADR-005):** O frontend possui motor próprio de rolagem de dados (usado para rolar a iniciativa dos PNJs), eliminando rotas de cálculo no servidor.
3. **Carga agregada (ADR-002):** O carregamento de uma campanha ocorre em uma única requisição agregada para garantir performance abaixo de $1,5\text{s}$ (Matriz de Validação).
4. **Sincronização consolidada (ADR-004):** O estado do combate vive na *store* reativa do cliente (Zustand), sincronizando o encontro/combate como um documento consolidado.

---

## Especificações Gerais

* **Base URL:** `/api/v1` para todas as rotas de negócio. A rota de healthcheck fica **fora** do prefixo, em `GET /health`, para ser usada diretamente pelo Render e pela página de status do frontend.
* **Formato de Dados:** `application/json` (UTF-8).
* **Identificadores:** `id` em formato UUID, gerado pelo servidor.
* **Campos extras:** campos não previstos no payload são ignorados.
* **Padrão de Erro (ADR-006):** toda resposta de erro tem o mesmo formato. Em erros de validação, o campo `details` lista os campos inválidos.
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Dados inválidos.",
      "details": [{ "field": "name", "message": "Campo obrigatório." }]
    }
  }
  ```
  Mensagens usadas em `details`: "Campo obrigatório." (ausente, vazio ou só espaços), "Deve ser um texto." (tipo errado), "Deve ser um número inteiro." (tipo errado ou número com casas decimais), "Deve ser uma lista.", "Deve ser um objeto.", "Deve ter no máximo N caracteres." (acima do limite), "Deve ser no mínimo N." e "Deve ser no máximo N." (fora da faixa numérica) "Deve seguir o padrão XdY+Z (ex.: 1d6+2)." (fórmula de dano), "Deve ser verdadeiro ou falso." (booleano com tipo errado) e "Deve ser menor que o número de combatentes." (`turnIndex`).
* **`field` em listas:** um erro dentro de uma lista traz o caminho completo, com o índice começando em 0 (ex.: `actions.1.name` é o `name` da segunda ação).
* **`:id` da rota:** fora do formato UUID, o `details` traz `{ "field": "id", "message": ... }` com a mensagem do recurso: "ID da campanha inválido.", "ID da nota inválido.", "ID do monstro inválido." ou "ID do encontro inválido.". O `:id` é validado antes do corpo: se os dois estiverem inválidos, a resposta só aponta o `:id`.

### Catálogo de Erros

| HTTP | `code` | Quando ocorre |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Corpo da requisição ou parâmetro fora das regras de validação (ver seção 6). Também quando o `:id` da rota não é um UUID válido, quando o corpo não é um JSON válido ou quando passa de 100 kB; nesses dois últimos casos a resposta não tem `details`. |
| `404` | `NOT_FOUND` | Campanha, nota, monstro ou encontro inexistente. A `message` indica qual recurso não foi encontrado. |
| `409` | `ACTIVE_ENCOUNTER_CONFLICT` | Tentativa de ativar um encontro quando outro já está ativo na mesma campanha (ver seção 5). |
| `500` | `INTERNAL_ERROR` | Erro inesperado no servidor. A `message` é genérica e os detalhes ficam apenas no log do servidor. Pode ocorrer em qualquer rota e não é repetido nas tabelas abaixo. |
| `503` | `DATABASE_UNAVAILABLE` | O banco de dados (Neon) não respondeu. Usado pelo `GET /health`. |

---

## 1. Infraestrutura

| Método | Rota | Descrição | Resposta de sucesso | Erros |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Healthcheck exigido pelo Render/Neon (ADR-001 e ADR-006). Executa `SELECT 1` no banco. | **200 OK:** `{ "status": "ok", "db": "connected" }` | **503** `DATABASE_UNAVAILABLE`: `{ "status": "error", "db": "disconnected" }` |

---

## 2. Campanhas (Agregado Raiz)

Para cumprir a meta de carregamento em $<1,5\text{s}$ e simplificar a sincronização (ADR-002), `GET /campaigns/:id` retorna **toda a árvore da campanha** de uma só vez.

| Método | Rota | Descrição | Payload (Request) | Resposta de sucesso | Erros |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/campaigns` | Lista campanhas existentes (HU01). | — | **200 OK:** `[{ "id", "name", "system", "updatedAt" }]` (lista vazia se não houver campanhas) | — |
| `POST` | `/campaigns` | Cria nova campanha (HU01). | `{ "name", "system" }` | **201 Created:** `{ "id", "name", "system" }` | **400** `VALIDATION_ERROR` |
| `GET` | `/campaigns/:id` | **Carga completa** da campanha (Notas, Bestiário, Encontros e Combate Ativo). | — | **200 OK:** `{ "id", "name", "system", "notes": [...], "monsters": [...], "encounters": [...] }` | **400** `VALIDATION_ERROR` (id inválido), **404** `NOT_FOUND` |

Formato e ordem das listas do `GET /campaigns/:id`:

| Lista | Cada item | Ordem |
| :--- | :--- | :--- |
| `notes` | `{ "id", "title", "content", "createdAt" }` (mesmo formato da resposta do `POST /campaigns/:id/notes`) | `createdAt` decrescente (nota mais recente primeiro) |
| `monsters` | `{ "id", "name", "ac", "maxHp", "speed", "initiativeBonus", "actions" }` (mesmo formato da resposta do `POST /campaigns/:id/monsters`) | `name` em ordem alfabética |
| `encounters` | `{ "id", "name", "round", "turnIndex", "isActive", "combatants": [...] }`, com o Objeto Combatente da seção 5 | `createdAt` crescente (ordem de criação) |
| `encounters[].combatants` | Objeto Combatente (seção 5) | `position` crescente (ordem de iniciativa; `turnIndex` aponta para uma posição desta lista) |
| `DELETE` | `/campaigns/:id` | Remove uma campanha e seus dados em cascata. | — | **204 No Content** | **400** `VALIDATION_ERROR` (id inválido), **404** `NOT_FOUND` |

---

## 3. Notas de Sessão (HU01)

| Método | Rota | Descrição | Payload (Request) | Resposta de sucesso | Erros |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/notes` | Cria nota de sessão (data gerada no servidor). | `{ "title", "content" }` | **201 Created:** `{ "id", "title", "content", "createdAt" }` | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (campanha) |
| `PUT` | `/notes/:id` | Edita título ou texto da nota. | `{ "title", "content" }` | **200 OK:** `{ "id", "title", "content", "createdAt" }` | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (nota) |
| `DELETE` | `/notes/:id` | Exclui uma nota. | — | **204 No Content** | **400** `VALIDATION_ERROR` (id inválido), **404** `NOT_FOUND` (nota) |

---

## 4. Bestiário / Moldes de Monstros (HU03A)

| Método | Rota | Descrição | Payload (Request) | Resposta de sucesso | Erros |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/monsters` | Cria molde de monstro na biblioteca. | `{ "name", "ac", "maxHp", "speed", "initiativeBonus", "actions": [{ "name", "attackBonus", "damageFormula", "description" }] }` | **201 Created:** `{ "id", ...campos }` | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (campanha) |
| `PUT` | `/monsters/:id` | Atualiza molde (não afeta encontros já criados - ADR-003). | Mesmo do `POST` | **200 OK:** `{ "id", ...campos }` | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (monstro) |
| `DELETE` | `/monsters/:id` | Remove molde do bestiário. As instâncias já criadas em encontros permanecem (ADR-003). | — | **204 No Content** | **400** `VALIDATION_ERROR` (id inválido), **404** `NOT_FOUND` (monstro) |

---

## 5. Encontros e Combate Ativo (HU03B e HU04)

Para manter a API extremamente simples e atender ao **ADR-003 (Snapshot)** e **ADR-004 (Estado em memória com sync agrupado)**, um Encontro funciona tanto como **preparação** quanto como **rastreador de combate ativo** (`isActive: true`).

**Regra de negócio:** cada campanha pode ter **no máximo um encontro ativo**. Enviar `isActive: true` para um encontro enquanto outro da mesma campanha já está ativo retorna **409** `ACTIVE_ENCOUNTER_CONFLICT`. Para trocar de combate, o cliente primeiro encerra o atual (`isActive: false`). Reenviar `isActive: true` para o próprio encontro que já está ativo não é conflito. A `message` do 409 é "Já existe um encontro ativo nesta campanha.".

**Objeto Combatente** (usado nas respostas do encontro e no `PUT /encounters/:id`):

```json
{
  "id": "uuid",
  "type": "monster",
  "templateId": "uuid | null",
  "name": "Goblin 1",
  "initiative": 14,
  "initiativeBonus": 2,
  "ac": 15,
  "maxHp": 7,
  "currentHp": 7,
  "tempHp": 0,
  "speed": "9 m",
  "conditions": ["Envenenado"],
  "actions": [{ "name": "Cimitarra", "attackBonus": 4, "damageFormula": "1d6+2", "description": "" }]
}
```

* **Ordem:** a ordem da lista `combatants` é a ordem de iniciativa exibida no rastreador. O servidor grava essa ordem (coluna `position`), e `turnIndex` aponta para uma posição dessa lista.
* **`templateId`:** preenchido pelo servidor no snapshot (referência ao molde, ADR-003) e `null` para PJs ou quando o molde foi excluído. É somente leitura: no `PUT` o valor enviado é ignorado.
* **PJs (`type: "pc"`):** a HU04 só exige `name` e `initiative`. `initiativeBonus`, `ac`, `maxHp`, `currentHp` e `speed` são opcionais (`null`) para PJs.
* **Numeração:** o servidor numera as instâncias pelo **nome** do molde, na ordem da lista `monsters`: `[Goblin ×2, Lobo ×1, Goblin ×1]` gera `Goblin 1`, `Goblin 2`, `Lobo 1` e `Goblin 3`, e dois moldes com o mesmo nome seguem a mesma sequência.
* **Lista completa:** o `PUT` trata `combatants` como a lista completa do encontro. Um combatente existente que não aparece na lista é removido do encontro.

| Método | Rota | Descrição | Payload (Request) | Resposta de sucesso | Erros |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/campaigns/:id/encounters` | Cria encontro pré-montado. O backend recebe os IDs/quantidades dos monstros, aplica o **Snapshot** e numera (`Goblin 1`, `Goblin 2`). | `{ "name", "monsters": [{ "monsterId", "quantity": 3 }] }` | **201 Created:** `{ "id", "name", "round": 1, "turnIndex": 0, "isActive": false, "combatants": [...] }` | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (campanha, ou `monsterId` que não pertence à campanha) |
| `POST` | `/encounters/:id/monsters` | Adiciona monstros a um encontro já existente. O backend aplica o **Snapshot** e continua a numeração (se já existem `Goblin 1` e `Goblin 2`, cria `Goblin 3`). | `{ "monsterId", "quantity": 2 }` | **201 Created:** objeto do encontro atualizado | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (encontro, ou `monsterId` que não pertence à campanha do encontro) |
| `PUT` | `/encounters/:id` | **Sincronização do Combate (ADR-004):** Salva o estado completo do encontro/combate (ordem de iniciativa, rodada, turno atual, PVs e condições das instâncias) em uma única chamada. | `{ "name", "round", "turnIndex", "isActive", "combatants": [ Objeto Combatente, ... ] }` | **200 OK:** objeto do encontro atualizado | **400** `VALIDATION_ERROR`, **404** `NOT_FOUND` (encontro), **409** `ACTIVE_ENCOUNTER_CONFLICT` |
| `DELETE` | `/encounters/:id` | Exclui encontro. | — | **204 No Content** | **400** `VALIDATION_ERROR` (id inválido), **404** `NOT_FOUND` (encontro) |

---

## 6. Regras de Validação (geram `400 VALIDATION_ERROR`)

As regras abaixo são implementadas com Zod no backend (ADR-006). O frontend pode repeti-las para dar retorno imediato, mas a validação do servidor é a que vale.

| Recurso | Campo | Regra |
| :--- | :--- | :--- |
| Todos | `:id` da rota, `monsterId` | UUID válido. |
| Campanha | `name` | Texto obrigatório, 1 a 100 caracteres. Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Campanha | `system` | Texto obrigatório, 1 a 50 caracteres (ex.: "D&D 5e"). Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Nota | `title` | Texto obrigatório, 1 a 150 caracteres. Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Nota | `content` | Texto obrigatório, até 10.000 caracteres. Pode ser vazio (`""`): o campo precisa estar presente, mas a nota pode ser criada sem texto. |
| Monstro | `name` | Texto obrigatório, 1 a 100 caracteres. Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Monstro | `ac` | Inteiro obrigatório, de 0 a 50. |
| Monstro | `maxHp` | Inteiro obrigatório, de 1 a 10.000. |
| Monstro | `speed` | Texto obrigatório, 1 a 50 caracteres (ex.: "9 m, voo 18 m"). Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Monstro | `initiativeBonus` | Inteiro obrigatório, de -10 a 20. |
| Monstro | `actions` | Lista obrigatória (pode ser vazia). Cada ação exige `name` (1 a 100 caracteres, com espaços das pontas removidos). Os demais campos são opcionais e, sem valor, devem ser omitidos (`null` é recusado): `attackBonus` é inteiro de -10 a 30; `damageFormula` segue o padrão `XdY`, `XdY+Z` ou `XdY-Z`, com X e Y ≥ 1, `d` minúsculo e sem espaços internos (ex.: `1d6`, `1d6+2`, `1d4-1`; regex `^[1-9]\d*d[1-9]\d*([+-]\d+)?$`, aplicada depois de remover os espaços das pontas, então `""` é recusado); `description` é texto de até 1.000 caracteres (pode ser vazio). |
| Encontro | `name` | Texto obrigatório, 1 a 100 caracteres. Espaços no início e no fim são removidos antes da validação, então um texto só com espaços é recusado. |
| Encontro | `monsters` | Lista com pelo menos 1 item no `POST /campaigns/:id/encounters` (lista vazia: "Campo obrigatório."). Cada item exige `monsterId` (UUID; fora do formato: "ID do monstro inválido.") e `quantity`. O mesmo `monsterId` pode aparecer em mais de um item. |
| Encontro | `quantity` | Inteiro de 1 a 20. |
| Encontro | `round` | Inteiro maior ou igual a 1. |
| Encontro | `turnIndex` | Inteiro maior ou igual a 0 e menor que o número de combatentes (0 quando a lista está vazia). |
| Encontro | `isActive` | Booleano. |
| Combatente | `type` | `"monster"` ou `"pc"` (senão: 'Deve ser "monster" ou "pc".'). |
| Combatente | `id` | Obrigatório para `type: "monster"`; opcional para `type: "pc"` (PJ sem `id` é criado pelo servidor, que gera o UUID). Quando enviado, deve ser de um combatente já existente neste encontro e do mesmo `type`, e não pode se repetir na lista; senão: "Combatente não encontrado neste encontro.". Assim, monstros só são criados pelos `POST`. |
| Combatente | `name` | Texto obrigatório, 1 a 100 caracteres. |
| Combatente | `initiative` | Inteiro ou `null` (ainda não rolada/informada). |
| Combatente | `initiativeBonus`, `ac` | Inteiros, mesmas faixas do monstro. Obrigatórios para `type: "monster"`; opcionais (`null`) para `type: "pc"`. |
| Combatente | `maxHp` | Inteiro de 1 a 10.000. Obrigatório para `monster`; opcional para `pc`. |
| Combatente | `currentHp` | Inteiro (pode ser negativo ou zero: $PV \le 0$ indica inconsciência). Obrigatório para `monster`; opcional para `pc`. |
| Combatente | `tempHp` | Inteiro maior ou igual a 0 (padrão `0`). |
| Combatente | `speed` | Texto até 50 caracteres. Obrigatório para `monster`; opcional para `pc`. |
| Combatente | `actions` | Mesmas regras das ações do monstro (padrão lista vazia). |
| Combatente | `conditions` | Lista de textos (pode ser vazia). |

---

## Resumo das Simplificações Arquiteturais

* **Total de 15 endpoints** cobrindo as 4 histórias do escopo (HU01, HU03A, HU03B e HU04).
* **Snapshot sempre no servidor (ADR-003):** instâncias de monstros só são criadas por `POST /campaigns/:id/encounters` e `POST /encounters/:id/monsters`. O `PUT /encounters/:id` apenas atualiza o estado das instâncias existentes e os PJs adicionados manualmente ao combate (`type: "pc"`, com iniciativa informada pelo mestre — HU04).
* **Zero endpoints de ação granular de combate** (como `/next-turn` ou `/apply-damage`): como o estado do combate é gerenciado pelo Zustand no cliente com *Undo/Redo* e atualização otimista (ADR-004), o cliente apenas envia o estado consolidado via `PUT /encounters/:id` (com *debounce* para dano/condições e envio imediato na troca de turno).
* **Remoção de rotas de listagem redundantes:** Como `GET /campaigns/:id` carrega a campanha inteira de uma vez (ADR-002), não há necessidade de `GET /campaigns/:id/notes` ou `GET /campaigns/:id/monsters`.
* **Erros padronizados:** cinco códigos de erro cobrem todas as rotas (ver Catálogo de Erros), o que simplifica o tratamento no frontend e os testes.
