# Modelagem do Banco de Dados — Beholder

Este documento descreve a modelagem de dados local do sistema **Beholder**, derivada diretamente da visão do produto ([README.md](../README.md)), dos requisitos e modelo conceitual ([requisitos_e_historias_de_usuario_sistema_rpg.md](./requisitos_e_historias_de_usuario_sistema_rpg.md)) e das decisões arquiteturais ([adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md](./adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md)).

O objetivo central é alcançar a **modelagem mais simples possível** que atenda integralmente aos requisitos funcionais e não-funcionais, respeitando o paradigma de armazenamento adotado.

---

## 1. Premissa Arquitetural: Banco de Documentos Local (IndexedDB + Dexie.js)

* **Referências:** **ADR-001** (*Local-First / Offline-First Client-Side*) e **ADR-002** (*Persistência via IndexedDB com Dexie.js*).
* **Decisão:** O sistema não utiliza servidor backend nem banco relacional (SQL), operando integralmente no navegador do mestre (SPA/PWA). Embora exista um diretório `backend/` vazio no repositório inicial, a ADR-001 elimina explicitamente a necessidade de banco remoto.
* **Justificativa na modelagem:** O IndexedDB armazena objetos JSON em *object stores* indexadas, sem suporte nativo a `JOIN` ou integridade referencial por chaves estrangeiras SQL. Em vez de fragmentar entidades em múltiplas tabelas normalizadas, a abordagem mais simples, rápida e atômica é **modelar agregados coesos por tabela**, embutindo subestruturas exclusivas no próprio documento e indexando apenas os campos necessários para isolamento por campanha, filtragem e ordenação.

---

## 2. Modelagem Passo a Passo e Justificativas

### Passo 1 — `campaigns` (Raiz de Isolamento)

* **Origem:** RF01, HU01 (*Gestão de Campanhas e Sessões*), Modelo Conceitual.
* **Campos:**
  * `id` (`string`, PK — UUID)
  * `name` (`string` — nome da campanha)
  * `system` (`string` — sistema base, ex.: `"D&D 5e"`)
  * `createdAt` (`string` — ISO 8601)
  * `updatedAt` (`string` — ISO 8601)
* **Índices Dexie:** `id, updatedAt`
* **Justificativa:** A HU01 exige apenas nome e sistema base para criar painéis isolados por grupo de jogo. Não há requisito de multiusuário, permissões ou configurações complexas no nível de campanha; manter a raiz enxuta reduz o custo de criação e listagem.

---

### Passo 2 — `sessions` (Notas de Sessão)

* **Origem:** RF01, HU01, README (*Bloco de Notas de Sessão*), Seção 4 das ADRs.
* **Campos:**
  * `id` (`string`, PK — UUID)
  * `campaignId` (`string` — vínculo com a campanha)
  * `title` (`string` — título da sessão)
  * `content` (`string` — texto livre/Markdown com resumos, ganchos e preparação)
  * `sessionDate` (`string` — data da sessão em ISO 8601)
  * `createdAt` (`string`)
  * `updatedAt` (`string`)
* **Índices Dexie:** `id, [campaignId+id], [campaignId+sessionDate]`
* **Justificativas:**
  1. **Unificação textual:** O README e a RF01 mencionam notas de sessão, resumos, ganchos de trama e quadros de preparação. Reunir tudo em `content` evita criar tabelas auxiliares desnecessárias (como `plot_hooks` ou `prep_notes`).
  2. **Índices compostos:** `[campaignId+id]` garante o isolamento estrito definido na Seção 4 das ADRs; `[campaignId+sessionDate]` permite listar as sessões da campanha em ordem cronológica diretamente pelo índice.

---

### Passo 3 — `pcs` (Fichas Rápidas de Jogadores)

* **Origem:** RF02, HU02 (*Consulta Rápida de PJs*), README (*Fichas de Jogadores*), Seção 4 das ADRs.
* **Campos:**
  * `id` (`string`, PK — UUID)
  * `campaignId` (`string`)
  * `name` (`string` — Nome do PJ)
  * `ac` (`number` — Classe de Armadura / CA)
  * `maxHp` (`number` — PV Máximo)
  * `currentHp` (`number` — PV Atual)
  * `passivePerception` (`number` — Percepção Passiva)
  * `updatedAt` (`string`)
* **Índices Dexie:** `id, [campaignId+id]`
* **Justificativas:**
  1. **Escopo mínimo intencional:** A HU02 explicita *"Foco exclusivo nas métricas passivas que o mestre consulta com frequência (CA, PV, Percepção Passiva)"* e alerta visual quando $PV \le 0$. Evita modelar os 6 atributos completos, perícias, inventário ou magias de ficha completa.
  2. **Nomenclatura e índice:** Adota o nome `pcs` e o índice `[campaignId+id]` definidos na Seção 4 das ADRs.

---

### Passo 4 — `monsters` (Biblioteca de Monstros / Moldes)

* **Origem:** RF03, HU03A (*Cadastro de Monstros no Bestiário*), HU05 (*Rolador de Dados por Clique*), Modelo Conceitual, ADR-003.
* **Campos:**
  * `id` (`string`, PK — UUID)
  * `campaignId` (`string`)
  * `name` (`string` — Nome da ameaça)
  * `ac` (`number` — CA)
  * `maxHp` (`number` — PV base)
  * `speed` (`string` — Deslocamento, ex.: `"9m / 30ft"`)
  * `initiativeBonus` (`number` — modificador usado ao rolar iniciativa de PNJs na HU04)
  * `actions` (`MonsterAction[]` — array embutido)
    * Cada ação: `{ id: string, name: string, attackBonus?: number, damageFormula?: string, description?: string }`
  * `updatedAt` (`string`)
* **Índices Dexie:** `id, [campaignId+id], [campaignId+name]`
* **Justificativas:**
  1. **Embutimento de `actions`:** Em um banco documental, criar uma tabela separada `monster_actions` exigiria múltiplas consultas para montar um único bloco de estatísticas e complicaria a clonagem exigida pela ADR-003. Como as ações pertencem exclusivamente ao monstro e sempre são lidas/clonadas em conjunto, embutir o array é a escolha mais simples e segura.
  2. **Estrutura de ação voltada ao Rolador (HU05):** Campos explícitos `attackBonus` e `damageFormula` (ex.: `+4` e `1d6+2`) permitem que o botão da ação acione o `DiceParser` (ADR-005) diretamente sem depender de parsing frágil sobre texto livre.
  3. **Escopo por `campaignId`:** Reflete o Modelo Conceitual (`[Campanha] 1 ──── * [Biblioteca de Monstros/Ameaças]`) e preserva o isolamento entre campanhas da HU01.

---

### Passo 5 — `encounters` (Encontros, Snapshots de Combate e Rastreador de Turnos)

* **Origem:** RF03, RF04, HU03B, HU04, Modelo Conceitual, ADR-003 (*Padrão Snapshot*), ADR-004 (*Estado em Memória + Persistência*).
* **Campos:**
  * `id` (`string`, PK — UUID)
  * `campaignId` (`string`)
  * `name` (`string` — ex.: `"Emboscada de 4 Goblins"`)
  * `status` (`'draft' | 'active' | 'finished'`)
  * `round` (`number` — contador de rodadas, inicia em `1`)
  * `activeTurnIndex` (`number` — índice do combatente atual em `combatants`)
  * `combatants` (`CombatantInstance[]` — array ordenado pela iniciativa)
  * `updatedAt` (`string`)
* **Estrutura embutida de `CombatantInstance`:**
  * **Campos comuns:** `id` (UUID da instância no combate), `type` (`'monster' | 'pc'`), `name` (ex.: `"Goblin 1"`), `initiative` (`number | null`), `conditions` (`string[]`).
  * **Quando `type === 'monster'` (Deep Snapshot — ADR-003):** `templateId?` (`string`, referência histórica opcional ao molde em `monsters`), `ac`, `maxHp`, `currentHp`, `tempHp`, `speed`, `initiativeBonus`, `actions` (`MonsterAction[]`).
  * **Quando `type === 'pc'`:** `pcId` (`string`, referência ao registro em `pcs`).
* **Índices Dexie:** `id, [campaignId+id], [campaignId+status]`
* **Justificativas:**
  1. **Aplicação direta da ADR-003 (Prototype / Deep Snapshot):** Ao instanciar monstros em um encontro, seus atributos base são copiados integralmente para `combatants`. Assim, editar ou excluir um monstro em `monsters` nunca altera encontros em andamento ou já finalizados (HU03A), e múltiplas cópias (`"Goblin 1"`, `"Goblin 2"`) gerenciam `currentHp`, `tempHp` e `conditions` de forma independente.
  2. **Unificação de Encontro + Instâncias + Rastreador em 1 tabela:** No modelo conceitual aparecem `[Encontro]`, `[Instância no Encontro]` e `[Rastreador de Turno Ativo]`. No IndexedDB, separá-los em 3 tabelas exigiria sincronizar 3 escritas diferentes a cada avanço de turno ou aplicação de dano em lote (RF04). Mantendo tudo em um único documento `encounters`:
     * A *store* em memória no Zustand (ADR-004) faz *flush* atômico do combate inteiro com **1 única chamada `put()`**.
     * Elimina dessincronização entre `activeTurnIndex` e a lista `combatants`.
     * Alinha-se à Seção 4 das ADRs, que enumera exatamente `sessions`, `pcs` e `encounters`.
  3. **Referência `pcId` para PJs:** Evita duplicar `currentHp` e `ac` do jogador entre `pcs` e `encounters`. A ficha defensiva do PJ continua sendo a fonte única de verdade na coluna esquerda da UI, enquanto `initiative` e `conditions` do combate ficam na instância dentro do encontro.

---

### Passo 6 — Decisões sobre Dados Auxiliares (Simplicidade Máxima)

1. **`rollLogs` (Histórico de Rolagens — RF05, HU05, ADR-002, ADR-004):**
   * *Decisão:* Incluir uma tabela simples `rollLogs` (`id`, `campaignId`, `encounterId?`, `sourceLabel`, `formula`, `rolls`, `total`, `createdAt`) com índice `[campaignId+createdAt]`.
   * *Justificativa:* Embora a ADR-004 cite o histórico na *store* da sessão, a ADR-002 lista explicitamente *"logs de rolagem"* como justificativa de volume para o IndexedDB. Uma tabela *append-only* enxuta permite manter histórico entre recarregamentos e filtrá-lo por campanha sem complicar `encounters`.
2. **Compêndio SRD (RF06, HU06, ADR-005):**
   * *Decisão:* **Não criar tabela no IndexedDB** inicialmente; manter como **arquivo JSON estático** empacotado com o app (em cache offline pelo Service Worker / Workbox) e indexado sob demanda em memória pelo **MiniSearch** (ADR-005).
   * *Justificativa:* Dados de referência estáticos não sofrem escrita do usuário e o cache PWA já garante acesso 100% offline. Isso elimina necessidade de *seed* inicial e *migrations* de conteúdo no IndexedDB. Caso no futuro se habilite criação de regras livres pelo mestre, basta adicionar uma tabela simples `compendium` (`id, category, title, content`).
3. **`settings` (Atalhos de Teclado Configuráveis — RNF03):**
   * *Decisão:* Tabela minimalista chave-valor `settings` (`key`, `value`), opcionalmente substituível por `localStorage`.
   * *Justificativa:* Armazenar preferências de atalhos em um único registro no Dexie mantém 100% da persistência unificada e permite incluí-las facilmente na exportação/importação JSON (ADR-001).

---

## 3. Diagrama Consolidado do Banco de Dados

```mermaid
erDiagram
    CAMPAIGNS ||--o{ SESSIONS : "isola (campaignId)"
    CAMPAIGNS ||--o{ PCS : "isola (campaignId)"
    CAMPAIGNS ||--o{ MONSTERS : "isola (campaignId)"
    CAMPAIGNS ||--o{ ENCOUNTERS : "isola (campaignId)"
    CAMPAIGNS ||--o{ ROLL_LOGS : "registra (campaignId)"

    MONSTERS ||..o{ ENCOUNTERS : "clonado em CombatantInstance (templateId?)"
    PCS ||..o{ ENCOUNTERS : "referenciado em CombatantInstance (pcId)"

    CAMPAIGNS {
        string id PK
        string name
        string system
        string createdAt
        string updatedAt
    }

    SESSIONS {
        string id PK
        string campaignId FK
        string title
        string content
        string sessionDate
        string createdAt
        string updatedAt
    }

    PCS {
        string id PK
        string campaignId FK
        string name
        number ac
        number maxHp
        number currentHp
        number passivePerception
        string updatedAt
    }

    MONSTERS {
        string id PK
        string campaignId FK
        string name
        number ac
        number maxHp
        string speed
        number initiativeBonus
        json actions "MonsterAction[]"
        string updatedAt
    }

    ENCOUNTERS {
        string id PK
        string campaignId FK
        string name
        string status "draft | active | finished"
        number round
        number activeTurnIndex
        json combatants "CombatantInstance[]"
        string updatedAt
    }

    ROLL_LOGS {
        string id PK
        string campaignId FK
        string encounterId "opcional"
        string sourceLabel
        string formula
        json rolls "number[]"
        number total
        string createdAt
    }

    SETTINGS {
        string key PK
        json value
    }
```

---

## 4. Schema Dexie.js e Contratos TypeScript (Referência de Implementação)

A definição abaixo traduz diretamente a modelagem para a camada de infraestrutura (Dexie.js) e de domínio (TypeScript estrito, sem dependências de framework):

```ts
// Contratos de Domínio

export interface Campaign {
  id: string;
  name: string;
  system: string;
  createdAt: string;
  updatedAt: string;
}

export interface SessionNote {
  id: string;
  campaignId: string;
  title: string;
  content: string;
  sessionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlayerCharacter {
  id: string;
  campaignId: string;
  name: string;
  ac: number;
  maxHp: number;
  currentHp: number;
  passivePerception: number;
  updatedAt: string;
}

export interface MonsterAction {
  id: string;
  name: string;
  attackBonus?: number;
  damageFormula?: string;
  description?: string;
}

export interface MonsterTemplate {
  id: string;
  campaignId: string;
  name: string;
  ac: number;
  maxHp: number;
  speed: string;
  initiativeBonus: number;
  actions: MonsterAction[];
  updatedAt: string;
}

export type EncounterStatus = 'draft' | 'active' | 'finished';

export interface BaseCombatantInstance {
  id: string;
  type: 'monster' | 'pc';
  name: string;
  initiative: number | null;
  conditions: string[];
}

export interface MonsterCombatantInstance extends BaseCombatantInstance {
  type: 'monster';
  templateId?: string;
  ac: number;
  maxHp: number;
  currentHp: number;
  tempHp: number;
  speed: string;
  initiativeBonus: number;
  actions: MonsterAction[];
}

export interface PcCombatantInstance extends BaseCombatantInstance {
  type: 'pc';
  pcId: string;
}

export type CombatantInstance = MonsterCombatantInstance | PcCombatantInstance;

export interface Encounter {
  id: string;
  campaignId: string;
  name: string;
  status: EncounterStatus;
  round: number;
  activeTurnIndex: number;
  combatants: CombatantInstance[];
  updatedAt: string;
}

export interface RollLog {
  id: string;
  campaignId: string;
  encounterId?: string;
  sourceLabel: string;
  formula: string;
  rolls: number[];
  total: number;
  createdAt: string;
}

export interface AppSetting<T = unknown> {
  key: string;
  value: T;
}
```

```ts
// Infraestrutura: Schema Dexie.js (IndexedDB)
import Dexie, { type Table } from 'dexie';

export class BeholderDatabase extends Dexie {
  campaigns!: Table<Campaign, string>;
  sessions!: Table<SessionNote, string>;
  pcs!: Table<PlayerCharacter, string>;
  monsters!: Table<MonsterTemplate, string>;
  encounters!: Table<Encounter, string>;
  rollLogs!: Table<RollLog, string>;
  settings!: Table<AppSetting, string>;

  constructor() {
    super('beholder-db');
    this.version(1).stores({
      campaigns: 'id, updatedAt',
      sessions: 'id, [campaignId+id], [campaignId+sessionDate]',
      pcs: 'id, [campaignId+id]',
      monsters: 'id, [campaignId+id], [campaignId+name]',
      encounters: 'id, [campaignId+id], [campaignId+status]',
      rollLogs: 'id, [campaignId+createdAt]',
      settings: 'key',
    });
  }
}
```

---

## 5. Atendimento aos Critérios Arquiteturais e de Validação

* **Carga < 1,5s (RNF02 / Matriz de Validação):** Ao selecionar uma campanha, o sistema executa apenas consultas indexadas por `campaignId` (4 leituras principais em paralelo para até 50 fichas e 20 encontros), sem junções em memória.
* **Integridade de Combates Passados (HU03A / ADR-003):** O *Deep Snapshot* em `encounters.combatants` garante independência total entre o catálogo `monsters` e instâncias já criadas.
* **Backup e Portabilidade JSON (ADR-001):** Exportar uma campanha (ou toda a base) resume-se a serializar os documentos retornados pelas consultas por `campaignId` em um único arquivo `.json`.
* **Evolução Controlada (ADR-002):** A redução para 5 tabelas principais (+ 2 auxiliares simples) minimiza o número de *migrations* futuras no versionamento do Dexie.
