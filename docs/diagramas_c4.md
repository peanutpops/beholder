# Diagramas C4 — Beholder

Diagramas do modelo C4 derivados dos ADRs ([adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md](./adrs_arquitetura_do_sistema_organiza_o_para_mestres_de_rpg.md)) e das histórias de usuário ([requisitos_e_historias_de_usuario_sistema_rpg.md](./requisitos_e_historias_de_usuario_sistema_rpg.md)).

---

## Nível 1 — Contexto

O Beholder é usado por um único ator, o mestre de RPG. Não há integração com sistemas externos nem autenticação no protótipo (ADR-007).

```mermaid
flowchart LR
    mestre["Mestre de RPG<br/>[Pessoa]<br/><br/>Prepara campanhas e<br/>conduz combates nas sessões"]
    beholder["Beholder<br/>[Sistema de software]<br/><br/>Organiza campanhas, notas, fichas de PJs,<br/>bestiário e encontros; conduz o combate<br/>com iniciativa, rolador de dados e compêndio"]

    mestre -->|"Usa pelo navegador<br/>[HTTPS]"| beholder

    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef system fill:#1168bd,stroke:#0b4884,color:#ffffff
    class mestre person
    class beholder system
```

---

## Nível 2 — Contêineres

Três contêineres, conforme ADR-001, ADR-002 e ADR-006.

```mermaid
flowchart LR
    mestre["Mestre de RPG<br/>[Pessoa]"]

    subgraph sistema["Beholder [Sistema de software]"]
        spa["Frontend SPA/PWA<br/>[React + Vite + Zustand]<br/>Hospedado na Vercel<br/><br/>Telas, combate em memória,<br/>rolador e compêndio<br/>(PWA: interface em cache)"]
        api["API REST<br/>[Node.js + Express + TypeScript]<br/>Hospedada no Render<br/><br/>Valida entradas, aplica<br/>as regras de negócio<br/>e expõe GET /health"]
        db[("Banco de dados<br/>[PostgreSQL]<br/>Hospedado no Neon<br/><br/>Campanhas, notas, PJs,<br/>monstros e encontros")]
    end

    mestre -->|"Usa<br/>[HTTPS]"| spa
    spa -->|"Lê e grava dados<br/>[HTTPS/JSON — REST]"| api
    api -->|"Consulta e grava<br/>[SQL via Prisma]"| db

    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef container fill:#438dd5,stroke:#2e6295,color:#ffffff
    class mestre person
    class spa,api,db container
    style sistema fill:none,stroke:#888888,stroke-dasharray:5 5
```

---

## Nível 3 — Componentes do Frontend: Módulo de Combate (HU03B / HU04)

Componentes do contêiner Frontend que carregam o encontro montado no rastreador (HU03B) e executam os turnos do combate (HU04), organizados nas camadas do ADR (seção 2). O fluxo é unidirecional: a interface dispara ações na store, a store usa o domínio e envia as alterações à API (ADR-004). A interface lê o estado da store por *selectors* (setas de retorno omitidas para legibilidade).

```mermaid
flowchart TB
    subgraph apresentacao["Apresentação"]
        direction LR
        hotkeys["HotkeyListener<br/>[react-hotkeys-hook]<br/><br/>Atalhos do combate<br/>(Espaço = próximo turno)"]
        dash["CombatDashboardView<br/>[React]<br/><br/>Fila de iniciativa, turno atual,<br/>rodada e iniciativa manual dos PJs"]
    end

    subgraph aplicacao["Aplicação & Estado"]
        store["CombatStore<br/>[Zustand]<br/><br/>Estado do combate ativo<br/>Casos de uso: CarregarEncontro,<br/>RolarIniciativas, AvancarTurno"]
    end

    subgraph dominio["Domínio (TypeScript puro)"]
        direction LR
        encounter["Encounter<br/>[Entidade TS]<br/><br/>Combatentes, turno atual<br/>e contador de rodadas"]
        sorter["InitiativeSorter<br/>[Serviço TS]<br/><br/>Ordena da maior<br/>para a menor iniciativa"]
        parser["DiceParser<br/>[Serviço TS]<br/><br/>Rola d20 + bônus<br/>(crypto.getRandomValues)"]
    end

    subgraph infraestrutura["Infraestrutura"]
        client["EncounterApiClient<br/>[fetch]<br/><br/>Carrega e salva o encontro<br/>(URL da API em variável de ambiente)"]
    end

    api["API REST<br/>[Node.js + Express]<br/>Render"]

    hotkeys -->|"Dispara comandos"| store
    dash -->|"Dispara ações<br/>(carregar encontro, rolar iniciativas,<br/>próximo turno)"| store
    store -->|"Avança turno<br/>e rodada"| encounter
    store -->|"Rola iniciativas"| sorter
    sorter -->|"Rola d20 + bônus<br/>dos PNJ"| parser
    store -->|"Salva com debounce<br/>(flush ao avançar turno)"| client
    client -->|"HTTPS/JSON"| api

    classDef component fill:#85bbf0,stroke:#5d82a8,color:#000000
    classDef external fill:#999999,stroke:#6b6b6b,color:#ffffff
    class dash,hotkeys,store,encounter,sorter,parser,client component
    class api external
```
