# Modelagem do Banco de Dados — Beholder

Este documento descreve a modelagem do banco de dados relacional do sistema **Beholder**, alinhada ao contrato da API REST ([contrato_da_api_rest.md](./contrato_da_api_rest.md)), aos requisitos do protótipo ([requisitos_e_historias_de_usuario_sistema_rpg.md](./requisitos_e_historias_de_usuario_sistema_rpg.md)), às decisões arquiteturais ([adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md](./adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md)) e aos diagramas C4 ([diagramas_c4.md](./diagramas_c4.md)).

O modelo cobre exclusivamente o escopo do protótipo (**HU01, HU03A, HU03B e HU04**) da forma mais simples possível, preservando integridade referencial e desempenho.

---

## 1. Premissa Arquitetural, Persistência e LGPD

* **Banco único no Neon/PostgreSQL (ADR-002):** O sistema utiliza **PostgreSQL** hospedado no **Neon** como única fonte de verdade dos dados. Não há persistência local de dados de domínio no navegador.
* **Acesso exclusivo pela API via Prisma (ADR-001 e ADR-006):** A camada de persistência é acessada apenas pela API REST (Node.js + TypeScript + Express, hospedada no Render) por meio do **Prisma ORM**, na camada de *repositories*. Toda evolução de estrutura é versionada por **migrations** e os dados iniciais fictícios são populados por **seeds**.
* **Conformidade com a LGPD (ADR-007):** O protótipo atende a um mestre único e não possui cadastro de usuários, login ou autenticação. **Nenhum dado pessoal é armazenado no banco** (não há nomes reais, e-mails, senhas ou identificadores pessoais) — apenas dados fictícios de campanhas, notas de sessão, monstros e encontros.

---

## 2. Escopo de Entidades (O que entra e o que fica fora)

Para manter o schema enxuto e fiel ao contrato da API v1 e às 4 histórias priorizadas (**HU01, HU03A, HU03B, HU04**):

* **Entram no banco:** `campaigns`, `session_notes`, `monsters`, `encounters` e `combatants`.
* **Ficam fora do escopo do banco:**
  * **`pcs` (e `pc_id`):** Pertencia à HU02 (fora do protótipo). PJs entram no combate diretamente como combatentes com `type = 'pc'` (HU04).
  * **`roll_logs`:** Pertencia à HU05; não há rota de histórico de rolagens no contrato da API (rolagens ocorrem no cliente pela ADR-005).
  * **Compêndio SRD:** Pertencia à HU06 (fora do protótipo).
  * **`settings`:** Atalhos configuráveis (RNF03) estão fora das 4 HUs do escopo; o atalho `Espaço` para avançar turno é fixo no cliente.

---

## 3. Modelagem Passo a Passo e Justificativas

Todas as tabelas utilizam `uuid` como chave primária (gerado pelo servidor), `timestamptz` para datas/horários, `integer` para números inteiros e nomes de coluna em `snake_case` (mapeados para *camelCase* no código via `@map` no Prisma).

### Passo 1 — `campaigns` (Agregado Raiz e Isolamento)

* **Origem:** RF01, HU01, Seção 2 do Contrato da API.
* **Colunas:**
  * `id` (`uuid`, PK)
  * `name` (`varchar(100)`, NOT NULL)
  * `system` (`varchar(50)`, NOT NULL — ex.: `"D&D 5e"`)
  * `created_at` (`timestamptz`, NOT NULL, default `now()`)
  * `updated_at` (`timestamptz`, NOT NULL)
* **Justificativa:** Representa a raiz de isolamento dos dados entre mesas (HU01 e ADR-007). Como `DELETE /campaigns/:id` remove a campanha e tudo que pertence a ela, todas as tabelas filhas diretas apontam para `campaigns(id)` com `ON DELETE CASCADE`.

---

### Passo 2 — `session_notes` (Notas de Sessão)

* **Origem:** RF01, HU01, Seção 3 do Contrato da API (`/campaigns/:id/notes` e `/notes/:id`).
* **Colunas:**
  * `id` (`uuid`, PK)
  * `campaign_id` (`uuid`, FK -> `campaigns(id)` `ON DELETE CASCADE`, NOT NULL)
  * `title` (`varchar(150)`, NOT NULL)
  * `content` (`text`, NOT NULL — limite de até 10.000 caracteres validado no Zod)
  * `created_at` (`timestamptz`, NOT NULL, default `now()`)
  * `updated_at` (`timestamptz`, NOT NULL)
* **Índices:** `idx_session_notes_campaign_id` em `(campaign_id)`.
* **Justificativas:**
  1. **Alinhamento ao contrato:** Renomeada de `sessions` para `session_notes` e sem coluna `session_date` — a HU01 pede *"salva com a data atual"* e o contrato retorna `createdAt`, já atendido por `created_at`.
  2. **Índice explícito na FK:** O PostgreSQL não cria índice automático para chaves estrangeiras; o índice em `campaign_id` acelera a carga agregada `GET /campaigns/:id` e a exclusão em cascata.

---

### Passo 3 — `monsters` (Biblioteca de Monstros / Moldes)

* **Origem:** RF03, HU03A, Seção 4 do Contrato da API, ADR-003.
* **Colunas:**
  * `id` (`uuid`, PK)
  * `campaign_id` (`uuid`, FK -> `campaigns(id)` `ON DELETE CASCADE`, NOT NULL)
  * `name` (`varchar(100)`, NOT NULL)
  * `ac` (`integer`, NOT NULL — `CHECK (ac BETWEEN 0 AND 50)`)
  * `max_hp` (`integer`, NOT NULL — `CHECK (max_hp BETWEEN 1 AND 10000)`)
  * `speed` (`varchar(50)`, NOT NULL — ex.: `"9 m, voo 18 m"`)
  * `initiative_bonus` (`integer`, NOT NULL — `CHECK (initiative_bonus BETWEEN -10 AND 20)`)
  * `actions` (`jsonb`, NOT NULL, default `'[]'` — lista de ações **sem `id`**: `{ name, attackBonus?, damageFormula?, description? }`)
  * `created_at` (`timestamptz`, NOT NULL, default `now()`)
  * `updated_at` (`timestamptz`, NOT NULL)
* **Índices:** `idx_monsters_campaign_id` em `(campaign_id)`.
* **Justificativas:**
  1. **Ações em `jsonb` sem `id`:** Conforme o contrato da API, as ações não possuem identificador próprio nem ciclo de vida independente; são sempre lidas junto ao monstro e copiadas em bloco no momento do snapshot (ADR-003). Mantê-las em `jsonb` evita uma tabela `monster_actions` e `JOIN`s desnecessários.
  2. **Integridade no banco:** As restrições `CHECK` refletem exatamente as faixas validadas na camada Zod (seção 6 do contrato).

---

### Passo 4 — `encounters` (Encontros e Estado do Rastreador)

* **Origem:** RF03, RF04, HU03B, HU04, Seção 5 do Contrato da API, ADR-004.
* **Colunas:**
  * `id` (`uuid`, PK)
  * `campaign_id` (`uuid`, FK -> `campaigns(id)` `ON DELETE CASCADE`, NOT NULL)
  * `name` (`varchar(100)`, NOT NULL)
  * `round` (`integer`, NOT NULL, default `1` — `CHECK (round >= 1)`)
  * `turn_index` (`integer`, NOT NULL, default `0` — `CHECK (turn_index >= 0)`)
  * `is_active` (`boolean`, NOT NULL, default `false`)
  * `created_at` (`timestamptz`, NOT NULL, default `now()`)
  * `updated_at` (`timestamptz`, NOT NULL)
* **Índices:**
  * `idx_encounters_campaign_id` em `(campaign_id)`.
  * **Índice único parcial:** `CREATE UNIQUE INDEX uq_encounters_one_active_per_campaign ON encounters (campaign_id) WHERE is_active = true;`
* **Justificativas:**
  1. **Alinhamento ao contrato:** Substitui `status` e `activeTurnIndex` por `is_active` (`boolean`) e `turn_index` (`integer`), idênticos ao payload de `PUT /encounters/:id`.
  2. **Garantia de regra crítica no banco (`409 ACTIVE_ENCOUNTER_CONFLICT`):** O índice único parcial impede, em nível de banco de dados (mesmo sob requisições concorrentes), que dois encontros fiquem com `is_active = true` na mesma campanha.

---

### Passo 5 — `combatants` (Instâncias de Combate e Snapshot)

* **Origem:** HU03B, HU04, Seção 5 e 6 do Contrato da API, ADR-003, ADR-004.
* **Colunas:**
  * `id` (`uuid`, PK)
  * `encounter_id` (`uuid`, FK -> `encounters(id)` `ON DELETE CASCADE`, NOT NULL)
  * `template_id` (`uuid`, FK -> `monsters(id)` `ON DELETE SET NULL`, **NULL**)
  * `type` (`varchar(10)`, NOT NULL — `CHECK (type IN ('monster', 'pc'))`)
  * `name` (`varchar(100)`, NOT NULL — ex.: `"Goblin 1"`)
  * `initiative` (`integer`, **NULL** — `null` enquanto não rolada/informada)
  * `initiative_bonus` (`integer`, **NULL** para PJs — `CHECK (initiative_bonus BETWEEN -10 AND 20)`)
  * `ac` (`integer`, **NULL** para PJs — `CHECK (ac BETWEEN 0 AND 50)`)
  * `max_hp` (`integer`, **NULL** para PJs — `CHECK (max_hp BETWEEN 1 AND 10000)`)
  * `current_hp` (`integer`, **NULL** para PJs — aceita valores $\le 0$)
  * `temp_hp` (`integer`, NOT NULL, default `0` — `CHECK (temp_hp >= 0)`)
  * `speed` (`varchar(50)`, **NULL** para PJs — copiado do molde no snapshot)
  * `conditions` (`text[]`, NOT NULL, default `'{}'`)
  * `actions` (`jsonb`, NOT NULL, default `'[]'`)
  * `position` (`integer`, NOT NULL — `CHECK (position >= 0)`)
* **Índices:**
  * `idx_combatants_encounter_id_position` em `(encounter_id, position)` (otimiza a busca ordenada dos combatentes do encontro).
  * `idx_combatants_template_id` em `(template_id)`.
* **Justificativas:**
  1. **Tabela própria em vez de `jsonb` em `encounters`:**
     * Explicita a relação 1:N real no diagrama ER (chaves, tipos e índices).
     * Permite validar pelo próprio `id` na transação de `PUT /encounters/:id` a regra do contrato de que instâncias `type = 'monster'` só nascem via `POST` (snapshot no servidor).
     * No `PUT /encounters/:id`, a sincronização consolidada do combate regrava o encontro e seus combatentes de forma atômica dentro de uma transação (`prisma.$transaction`).
  2. **Snapshot com `ON DELETE SET NULL` em `template_id` (ADR-003):** Se o mestre editar ou apagar o molde em `monsters` (`DELETE /monsters/:id`), o histórico e o combate em andamento permanecem intactos, apenas zerando `template_id` para `NULL`.
  3. **Coluna `position`:** Tabelas SQL não garantem ordem física das linhas. Como `encounters.turn_index` aponta para uma posição na lista ordenada de iniciativa, `position` preserva exatamente a ordem exibida e sincronizada pelo rastreador. O valor é derivado pelo servidor da ordem da lista `combatants` recebida no `PUT /encounters/:id` (o cliente não envia `position`).
  4. **Estatísticas anuláveis apenas para PJs:** A HU04 exige somente nome e iniciativa manual para PJs (a ficha completa pertence à HU02, fora do escopo). Por isso `ac`, `max_hp`, `current_hp`, `initiative_bonus` e `speed` podem ser `NULL` quando `type = 'pc'`. Para monstros, o snapshot sempre preenche todos esses campos; a regra é garantida pelo `CHECK chk_combatants_monster_stats` (seção 5.2). Da mesma forma, `template_id` só pode ser preenchido quando `type = 'monster'`.

---

## 4. Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
    campaigns ||--o{ session_notes : "possui (ON DELETE CASCADE)"
    campaigns ||--o{ monsters : "possui (ON DELETE CASCADE)"
    campaigns ||--o{ encounters : "possui (ON DELETE CASCADE)"
    encounters ||--o{ combatants : "contem (ON DELETE CASCADE)"
    monsters ||--o{ combatants : "origina snapshot (ON DELETE SET NULL)"

    campaigns {
        uuid id PK
        varchar name
        varchar system
        timestamptz created_at
        timestamptz updated_at
    }

    session_notes {
        uuid id PK
        uuid campaign_id FK
        varchar title
        text content
        timestamptz created_at
        timestamptz updated_at
    }

    monsters {
        uuid id PK
        uuid campaign_id FK
        varchar name
        integer ac
        integer max_hp
        varchar speed
        integer initiative_bonus
        jsonb actions
        timestamptz created_at
        timestamptz updated_at
    }

    encounters {
        uuid id PK
        uuid campaign_id FK
        varchar name
        integer round
        integer turn_index
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    combatants {
        uuid id PK
        uuid encounter_id FK
        uuid template_id FK "nullable"
        varchar type "monster | pc"
        varchar name
        integer initiative "nullable"
        integer initiative_bonus "nullable (pc)"
        integer ac "nullable (pc)"
        integer max_hp "nullable (pc)"
        integer current_hp "nullable (pc)"
        integer temp_hp
        varchar speed "nullable (pc)"
        text_array conditions "text[]"
        jsonb actions
        integer position
    }
```

---

## 5. Implementação Prisma (`schema.prisma`), Constraints SQL e Seeds

### 5.1. `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Campaign {
  id        String   @id @default(uuid()) @db.Uuid
  name      String   @db.VarChar(100)
  system    String   @db.VarChar(50)
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  notes      SessionNote[]
  monsters   Monster[]
  encounters Encounter[]

  @@map("campaigns")
}

model SessionNote {
  id         String   @id @default(uuid()) @db.Uuid
  campaignId String   @map("campaign_id") @db.Uuid
  title      String   @db.VarChar(150)
  content    String   @db.Text
  createdAt  DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt  DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  campaign Campaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)

  @@index([campaignId], map: "idx_session_notes_campaign_id")
  @@map("session_notes")
}

model Monster {
  id              String   @id @default(uuid()) @db.Uuid
  campaignId      String   @map("campaign_id") @db.Uuid
  name            String   @db.VarChar(100)
  ac              Int      @db.Integer
  maxHp           Int      @map("max_hp") @db.Integer
  speed           String   @db.VarChar(50)
  initiativeBonus Int      @map("initiative_bonus") @db.Integer
  actions         Json     @default("[]") @db.JsonB
  createdAt       DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt       DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  campaign   Campaign    @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  combatants Combatant[]

  @@index([campaignId], map: "idx_monsters_campaign_id")
  @@map("monsters")
}

model Encounter {
  id        String   @id @default(uuid()) @db.Uuid
  campaignId String  @map("campaign_id") @db.Uuid
  name      String   @db.VarChar(100)
  round     Int      @default(1) @db.Integer
  turnIndex Int      @default(0) @map("turn_index") @db.Integer
  isActive  Boolean  @default(false) @map("is_active")
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz()
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz()

  campaign   Campaign    @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  combatants Combatant[]

  @@index([campaignId], map: "idx_encounters_campaign_id")
  @@map("encounters")
}

model Combatant {
  id              String   @id @default(uuid()) @db.Uuid
  encounterId     String   @map("encounter_id") @db.Uuid
  templateId      String?  @map("template_id") @db.Uuid
  type            String   @db.VarChar(10)
  name            String   @db.VarChar(100)
  initiative      Int?     @db.Integer
  initiativeBonus Int?     @map("initiative_bonus") @db.Integer
  ac              Int?     @db.Integer
  maxHp           Int?     @map("max_hp") @db.Integer
  currentHp       Int?     @map("current_hp") @db.Integer
  tempHp          Int      @default(0) @map("temp_hp") @db.Integer
  speed           String?  @db.VarChar(50)
  conditions      String[] @default([])
  actions         Json     @default("[]") @db.JsonB
  position        Int      @db.Integer

  encounter Encounter @relation(fields: [encounterId], references: [id], onDelete: Cascade)
  template  Monster?  @relation(fields: [templateId], references: [id], onDelete: SetNull)

  @@index([encounterId, position], map: "idx_combatants_encounter_id_position")
  @@index([templateId], map: "idx_combatants_template_id")
  @@map("combatants")
}
```

### 5.2. Constraints e Índice Único Parcial na Migration SQL

Como o Prisma não gera `CHECK` constraints nem índices únicos parciais nativamente no `schema.prisma`, a migration inicial (`prisma migrate dev --create-only`) deve incluir o SQL complementar abaixo:

```sql
-- Regra de negócio (409 ACTIVE_ENCOUNTER_CONFLICT): no máximo 1 encontro ativo por campanha
CREATE UNIQUE INDEX uq_encounters_one_active_per_campaign
  ON encounters (campaign_id)
  WHERE is_active = true;

-- Limites do contrato em monsters
ALTER TABLE monsters
  ADD CONSTRAINT chk_monsters_ac CHECK (ac BETWEEN 0 AND 50),
  ADD CONSTRAINT chk_monsters_max_hp CHECK (max_hp BETWEEN 1 AND 10000),
  ADD CONSTRAINT chk_monsters_initiative_bonus CHECK (initiative_bonus BETWEEN -10 AND 20);

-- Limites do contrato em encounters
ALTER TABLE encounters
  ADD CONSTRAINT chk_encounters_round CHECK (round >= 1),
  ADD CONSTRAINT chk_encounters_turn_index CHECK (turn_index >= 0);

-- Limites do contrato em combatants
ALTER TABLE combatants
  ADD CONSTRAINT chk_combatants_type CHECK (type IN ('monster', 'pc')),
  ADD CONSTRAINT chk_combatants_ac CHECK (ac BETWEEN 0 AND 50),
  ADD CONSTRAINT chk_combatants_max_hp CHECK (max_hp BETWEEN 1 AND 10000),
  ADD CONSTRAINT chk_combatants_temp_hp CHECK (temp_hp >= 0),
  ADD CONSTRAINT chk_combatants_initiative_bonus CHECK (initiative_bonus BETWEEN -10 AND 20),
  ADD CONSTRAINT chk_combatants_position CHECK (position >= 0),
  -- Monstros sempre têm as estatísticas copiadas do molde; PJs podem deixá-las nulas (HU04)
  ADD CONSTRAINT chk_combatants_monster_stats CHECK (
    type = 'pc' OR (
      ac IS NOT NULL AND max_hp IS NOT NULL AND current_hp IS NOT NULL
      AND initiative_bonus IS NOT NULL AND speed IS NOT NULL
    )
  ),
  -- Apenas monstros referenciam um molde do bestiário
  ADD CONSTRAINT chk_combatants_template_only_monster CHECK (type = 'monster' OR template_id IS NULL);
```

> **Atenção na implementação:** o índice único parcial não é representado no `schema.prisma`. Depois de rodar `prisma migrate dev` em migrations futuras, confira se o SQL gerado não inclui um `DROP INDEX uq_encounters_one_active_per_campaign`; se incluir, remova essa linha antes de aplicar. As `CHECK` constraints não são afetadas.

### 5.3. Dados Iniciais (Seeds — `prisma/seed.ts`)

Para demonstrar o sistema funcionando e validar o requisito de carga (< 1,5 s), o script de *seed* cria dados exclusivamente fictícios:

* **1 Campanha:** `"Mina Perdida"` (`system: "D&D 5e"`).
* **1 Nota de Sessão:** `"Sessão 1 — Estrada para Phandalin"` vinculada à campanha.
* **3 Moldes de Monstros no Bestiário:**
  1. `"Goblin"` (CA `15`, PV `7`, deslocamento `"9 m"`, iniciativa `+2`, ação `"Cimitarra"` com `attackBonus: 4`, `damageFormula: "1d6+2"`).
  2. `"Lobo"` (CA `13`, PV `11`, deslocamento `"12 m"`, iniciativa `+2`, ação `"Mordida"` com `attackBonus: 4`, `damageFormula: "2d4+2"`).
  3. `"Bugbear"` (CA `16`, PV `27`, deslocamento `"9 m"`, iniciativa `+2`, ação `"Maça Estrela"` com `attackBonus: 4`, `damageFormula: "2d8+2"`).
* **1 Encontro Pré-montado:** `"Emboscada"` (`isActive: false`, `round: 1`, `turnIndex: 0`), com 3 combatentes instanciados por snapshot (`"Goblin 1"`, `"Goblin 2"` e `"Lobo 1"`, em `position` `0`, `1` e `2`, cada um referenciando seu `templateId`).

---

## 6. Decisões de Alinhamento com o Contrato da API

As três divergências identificadas entre o modelo do banco e o [contrato_da_api_rest.md](./contrato_da_api_rest.md) foram resolvidas assim:

1. **Combatentes em tabela própria (`combatants`):** adotada em vez de `jsonb` dentro de `encounters`, por explicitar a relação 1:N no ER, permitir checar pelo `id` que instâncias `type = 'monster'` só nascem pelo snapshot no servidor e regravar o combate em uma transação no `PUT /encounters/:id`.
2. **PJs com estatísticas opcionais:** para `type = 'pc'`, `ac`, `max_hp`, `current_hp`, `initiative_bonus` e `speed` são anuláveis, pois a HU04 só exige nome e iniciativa manual. O contrato da API foi ajustado com a mesma regra (seção 6 do contrato).
3. **`speed` incluído no contrato:** o campo copiado no snapshot passou a fazer parte do objeto combatente do contrato, permitindo exibir o deslocamento no turno sem consultar o molde.
