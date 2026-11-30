# Documentação Arquitetural: Sistema de Organização para Mestres de RPG

Este documento estabelece as decisões arquiteturais (ADRs), o estilo arquitetural, a estrutura de camadas e as restrições tecnológicas do **Sistema de Organização para Mestres de RPG (Beholder)**, fundamentado nos requisitos funcionais/não-funcionais, modelo conceitual e histórias de usuário (HUs) elicitados.

> **Revisão 2:** os ADRs foram revisados para atender à restrição de implantação da disciplina (protótipo publicado com banco **Neon/PostgreSQL**, backend no **Render** e frontend na **Vercel**). A arquitetura deixa de ser exclusivamente client-side e passa a ser **cliente-servidor**. ADR-001, ADR-002 e ADR-004 foram substituídos/ajustados; ADR-006 e ADR-007 foram adicionados.

---

## 1. Architecture Decision Records (ADRs)

### ADR-001: Arquitetura Cliente-Servidor com Frontend PWA e API REST *(substitui "Local-First sem backend")*
* **Status:** Aceito (revisado).
* **Contexto:** A disciplina exige um protótipo publicado na internet, com banco de dados no Neon, backend no Render (incluindo a rota `GET /health` que consulta o banco) e frontend na Vercel. Ao mesmo tempo, o sistema precisa de resposta imediata durante o combate (RNF01, RNF03) e tolerância a quedas de conexão durante a sessão (RNF02). Não há requisito de multiusuário em tempo real.
* **Decisão:** Adotar três contêineres:
  1. **Frontend SPA/PWA** (React + Vite), hospedado na **Vercel**, que executa a interface e as regras de combate em memória.
  2. **API REST** (Node.js + TypeScript), hospedada no **Render**, responsável por validação, regras de persistência e acesso ao banco.
  3. **Banco PostgreSQL** gerenciado no **Neon**, fonte da verdade dos dados.
  O frontend comunica-se com a API exclusivamente via HTTPS/JSON, por meio de uma camada de serviço (cliente da API). A URL da API é configurada por variável de ambiente.
* **Consequências:**
  * *Positivas:* Dados persistidos de forma centralizada e com backup gerenciado pelo Neon; acesso à mesma campanha a partir de qualquer dispositivo; separação clara entre interface, regras e persistência.
  * *Negativas:* Dependência de rede para carregar e salvar dados (o combate em andamento permanece em memória; ver ADR-004); o plano gratuito do Render hiberna após inatividade e o primeiro acesso pode levar cerca de 1 minuto (registrado no README e tratado no frontend com estado de carregamento); necessidade de configurar CORS e variáveis de ambiente nos dois lados.

### ADR-002: PostgreSQL (Neon) como Armazenamento Único *(substitui "IndexedDB como persistência primária")*
* **Status:** Aceito (revisado).
* **Contexto:** O sistema precisa armazenar dados estruturados (campanhas, notas, fichas de PJs, bestiário, encontros, instâncias de combate) com isolamento por campanha (HU01) e carregar uma campanha com até 50 fichas e 20 encontros em menos de 1,5 s (Matriz de Validação). Manter uma cópia local dos dados com sincronização offline aumentaria muito a complexidade do protótipo.
* **Decisão:** Utilizar **PostgreSQL no Neon** como **único** armazenamento de dados, com esquema versionado por **migrations** e dados fictícios via **seeds**. O frontend não guarda cópia persistente dos dados: carrega a campanha pela API (em uma única requisição agregada) e envia as alterações à API.
* **Consequências:**
  * *Positivas:* Um só esquema a manter, integridade referencial (chaves estrangeiras), consultas indexadas por `campaign_id` e nenhuma lógica de sincronização ou resolução de conflitos.
  * *Negativas:* Carregar e salvar dados exige conexão. Se a rede cair durante a sessão, o combate em andamento continua visível em memória (ADR-004), mas as alterações só são salvas quando a conexão voltar e o mestre reenviar.

### ADR-003: Padrão Snapshot (Cópia Profunda) para Instâncias de Encontro
* **Status:** Aceito (sem alteração de decisão).
* **Contexto:** Conforme as histórias HU03A e HU03B, editar um monstro na Biblioteca de Monstros (molde) não pode alterar encontros já finalizados ou em andamento. Além disso, cada instância em um combate ("Goblin 1", "Goblin 2") precisa controlar PV Atual, PV Temporário e Condições de forma independente.
* **Decisão:** Implementar o padrão **Prototype / Deep Snapshot**. Ao instanciar um monstro em um encontro, o sistema clona os atributos base do molde para uma entidade `CombatantInstance` desacoplada (tabela `combatants`), mantendo apenas um `templateId` opcional para referência histórica. No banco, a tabela de instâncias armazena sua própria cópia das estatísticas (e não apenas uma chave para o molde).
* **Consequências:**
  * *Positivas:* Integridade histórica garantida e mutação de estado isolada durante a execução do combate.
  * *Negativas:* Ligeiro aumento no armazenamento devido à duplicação controlada dos dados do bloco de estatísticas.

### ADR-004: Estado Reativo em Memória com Gravação Assíncrona via API *(ajustado)*
* **Status:** Aceito (revisado).
* **Contexto:** O Painel de Combate (RF04), o Rolador de Dados (RF05) e os Atalhos de Teclado (RNF03) exigem atualizações instantâneas de interface com o mínimo de cliques e sem perda de estado ao abrir painéis laterais (HU06). Esperar a resposta da API a cada clique tornaria o combate lento, especialmente com o backend hibernando.
* **Decisão:** Manter o estado do combate ativo em uma *store* reativa em memória (**Zustand**), com **atualização otimista** da interface: a tela muda na hora e a alteração é enviada à API em seguida, agrupada (*debounce*). A store é acoplada a um barramento de comandos que atende tanto botões quanto atalhos de teclado. Se o envio falhar, a interface mostra o erro e oferece "Tentar novamente".
* **Consequências:**
  * *Positivas:* Atualizações de UI imediatas, suporte a *Undo/Redo* (desfazer dano acidental) e desacoplamento entre atalhos de teclado e botões visuais.
  * *Negativas:* Necessidade de envio imediato (sem debounce) em ações críticas, como avanço de turno e encerramento de combate; alterações não enviadas se perdem se o navegador for fechado antes do envio.

### ADR-005: Motor Próprio de Rolagem de Dados (Dice Engine) e Busca Indexada no Cliente
* **Status:** Aceito (sem alteração de decisão).
* **Contexto:** O sistema precisa interpretar fórmulas de dados no padrão `XdY+Z` via clique ou texto (RF05, HU05) e filtrar regras do compêndio em menos de 150 ms a cada caractere digitado (RF06, Matriz de Validação).
* **Decisão:** Desenvolver um parser léxico/matemático puro em TypeScript para rolagem de dados (sem uso de `eval()`), executado **no frontend** com números aleatórios de `crypto.getRandomValues`. Para o Compêndio SRD, utilizar busca indexada em memória (**MiniSearch**): o conteúdo do compêndio é baixado da API uma vez por sessão e indexado em memória no navegador.
* **Consequências:**
  * *Positivas:* Rolagens e buscas sem latência de rede, segurança contra injeção de código, determinismo nos testes unitários e respostas de busca na casa de 5 ms a 20 ms.
  * *Negativas:* O primeiro carregamento do compêndio depende da API.

### ADR-006: Stack e Organização do Backend *(novo)*
* **Status:** Aceito.
* **Contexto:** O backend precisa expor uma API REST documentada, validar entradas, isolar regras de negócio das rotas e manter todo SQL na camada de acesso a dados, conforme os critérios de qualidade da disciplina.
* **Decisão:**
  * **Node.js 20 + TypeScript (strict)** com **Express**.
  * **Prisma** como ORM e ferramenta de migrations/seeds sobre o PostgreSQL do Neon.
  * **Zod** para validação de entrada e geração dos tipos de requisição.
  * Organização em camadas: `routes` → `controllers` → `services` → `repositories`. Rotas apenas recebem a requisição e delegam; regras ficam nos services; SQL/Prisma apenas nos repositories.
  * Erros de domínio específicos (ex.: `CampaignNotFoundError`) convertidos em respostas HTTP padronizadas `{ "error": { "code", "message" } }`.
  * Documentação da API em **OpenAPI** e rota `GET /health` que executa `SELECT 1` no banco.
  * Segredos (string de conexão do banco) somente em variáveis de ambiente; `.env.example` versionado sem valores reais.
* **Consequências:**
  * *Positivas:* Mesma linguagem no frontend e no backend (tipos compartilháveis), migrations reprodutíveis do zero, regras testáveis sem banco (services com repositórios simulados).
  * *Negativas:* Camadas a mais para um protótipo pequeno; dependência do cliente gerado pelo Prisma no build do Render.

### ADR-007: Protótipo sem Autenticação (Mestre Único) *(novo)*
* **Status:** Aceito.
* **Contexto:** Nenhuma história de usuário menciona contas, login ou múltiplos mestres: o sistema atende um único mestre organizando suas campanhas, e o isolamento exigido pela HU01 é entre **campanhas**, não entre usuários. Implementar cadastro, login e gestão de senhas aumentaria o escopo do protótipo sem atender a nenhuma HU priorizada. Pela LGPD, também é preferível não coletar dados pessoais desnecessários.
* **Decisão:** O protótipo **não terá autenticação**. A API é pública e opera sobre um único espaço de dados, contendo apenas dados fictícios. O isolamento entre campanhas é garantido pela chave `campaign_id` em todas as tabelas. A proteção mínima da API se limita a **CORS restrito à origem do frontend na Vercel** e à validação de todas as entradas (Zod).
* **Consequências:**
  * *Positivas:* Escopo reduzido, nenhum dado pessoal armazenado (nem e-mail nem senha) e fluxo de uso direto, sem tela de login.
  * *Negativas:* Qualquer pessoa com a URL da API pode ler e alterar os dados; por isso o protótipo usa apenas dados fictícios. Uma versão para uso real exigiria um novo ADR adicionando autenticação (por exemplo, e-mail/senha com JWT) e um campo `owner_id` em `campaigns`.

---

## 2. Projeto Arquitetural: Estilo e Camadas

### Estilo Arquitetural
**Arquitetura Cliente-Servidor em Camadas (*Layered Architecture*), com cliente PWA rico (*Thick Client*), Orientação a Domínio (*DDD Light*) e Fluxo Unidirecional no frontend.**

O sistema isola a regra de negócio do RPG (dano, ordem de iniciativa, regras de estado) da apresentação e dos mecanismos de armazenamento, tanto no navegador quanto no servidor.

### Contêineres

```text
 [Mestre de RPG]
       | HTTPS
       v
+---------------------------+   HTTPS/JSON (REST)         +---------------------------+   SQL/TLS   +--------------------+
|  Frontend SPA/PWA         | --------------------------> |  API REST                 | ----------> |  PostgreSQL        |
|  React + Vite (Vercel)    |                             |  Node + Express (Render)  |             |  (Neon)            |
|  PWA: cache da interface  |                             |  Prisma, Zod, OpenAPI     |             |                    |
+---------------------------+                             +---------------------------+             +--------------------+
```

### Camadas do Frontend

```text
+-----------------------------------------------------------------------+
|                     CAMADA DE APRESENTAÇÃO (UI / View)                |
|  [Painel Combate]  [Bestiário]  [Fichas PJ]  [Drawer Regras/SRD]      |
|  [Global Hotkey Listener]  <--->  [Rolador de Dados Widget]           |
+-----------------------------------+-----------------------------------+
                                    | (Actions / Selectors)
                                    v
+-----------------------------------------------------------------------+
|                CAMADA DE APLICAÇÃO & ESTADO (State / Use Cases)       |
|  [Combat Store (Zustand)]   [Campaign Context]   [Command Dispatcher] |
|  Casos de Uso: CarregarEncontro, AvancarTurno, AplicarDanoEmLote      |
+-----------------------------------+-----------------------------------+
                                    | (Domain Calls)
                                    v
+-----------------------------------------------------------------------+
|                     CAMADA DE DOMÍNIO (Core RPG Engine)               |
|  Entidades: Campanha, PJ, MonstroMolde, Encontro, InstanciaCombate    |
|  Serviços Puros: DiceParser (XdY+Z), InitiativeSorter, SearchEngine   |
+-----------------------------------+-----------------------------------+
                                    | (Repository Interfaces)
                                    v
+-----------------------------------------------------------------------+
|                 CAMADA DE INFRAESTRUTURA (Cliente)                    |
|  [API Client (fetch)]          [Service Worker (PWA Cache)]           |
|  [Web Crypto API (RNG)]                                               |
+-----------------------------------------------------------------------+
```

### Camadas do Backend

```text
+-----------------------------------------------------------------------+
|  ROTAS / CONTROLLERS  — HTTP, CORS, validação de entrada (Zod)       |
+-----------------------------------+-----------------------------------+
                                    v
+-----------------------------------------------------------------------+
|  SERVICES — regras de negócio (ex.: snapshot do monstro no encontro,  |
|  isolamento por dono da campanha, numeração "Goblin 1, 2, 3")         |
+-----------------------------------+-----------------------------------+
                                    v
+-----------------------------------------------------------------------+
|  REPOSITORIES — único lugar com Prisma/SQL                            |
+-----------------------------------+-----------------------------------+
                                    v
                         [PostgreSQL — Neon]
```

### Detalhamento das Camadas e Restrições

1. **Apresentação (frontend):**
   * **Responsabilidade:** Renderização de componentes, captura de eventos de mouse/teclado, estados de carregamento/erro/lista vazia e layout com painéis sobrepostos (*Drawers* para o SRD, garantindo que o estado do combate nunca seja desmontado).
   * **Restrição:** **Zero lógica de negócio, cálculo ou chamada HTTP nos componentes.** Componentes apenas disparam ações e exibem dados formatados.

2. **Aplicação & Estado (frontend):**
   * **Responsabilidade:** Orquestrar fluxos de usuário, manter o estado volátil do combate ativo e interceptar atalhos globais de teclado.
   * **Restrição:** Não conhece detalhes de HTTP; comunica-se com a persistência apenas por interfaces de repositório.

3. **Domínio (frontend):**
   * **Responsabilidade:** Regras puras do RPG: entidades do modelo conceitual (`Campanha`, `NotaSessao`, `FichaPJ`, `Monstro`, `Encontro`, `RastreadorTurno`), parser `XdY+Z`, ordenação de iniciativa e verificação de inconsciência/morte ($PV \le 0$).
   * **Restrição:** **100% TypeScript puro, sem dependências de React, Prisma, fetch ou DOM.**

4. **Infraestrutura (frontend):**
   * **Responsabilidade:** Implementação concreta dos repositórios: cliente da API (com a URL vinda de variável de ambiente), Service Worker para o cache dos assets da interface e RNG seguro (`crypto.getRandomValues`).

5. **Backend (rotas → services → repositories):**
   * **Restrição:** Nenhuma regra de negócio nas rotas e nenhum SQL/Prisma fora dos repositories. Toda consulta a dados de campanha filtra por `campaign_id`.

---

## 3. Restrições Tecnológicas (Tech Stack Definida)

| Camada / Aspecto | Tecnologia Restrita | Justificativa Técnica |
| :--- | :--- | :--- |
| **Linguagem** | **TypeScript (Strict Mode)** no front e no back | Tipagem estática para blocos de estatísticas, condições e contrato da API; tipos compartilháveis entre os lados. |
| **Framework UI** | **React 18+ (via Vite)** | Renderização eficiente de listas dinâmicas (rastreador de iniciativa) e ecossistema maduro para *Drawers* e modais não-bloqueantes. |
| **Estilização & UI** | **Tailwind CSS + Radix UI (Headless)** | Alta densidade de informação, acessibilidade nativa e navegação por teclado. |
| **Estado Global** | **Zustand** | Baixo overhead e atualização apenas do card do combatente alterado. |
| **Busca no SRD** | **MiniSearch** | Busca *full-text* em memória com *fuzzy search*, abaixo da meta de 150 ms. |
| **Atalhos de Teclado** | **react-hotkeys-hook** | Atalhos com escopo (desativa `Espaço` quando o mestre está digitando). |
| **PWA** | **Vite PWA Plugin (Workbox)** | Cache do bundle JS/CSS e fontes, para a interface abrir mesmo sem conexão. |
| **Backend** | **Node.js 20 + Express** | Ecossistema simples, suportado nativamente pelo Render. |
| **ORM / Migrations** | **Prisma** | Migrations versionadas e seeds reprodutíveis no Neon. |
| **Validação** | **Zod** | Validação de entrada com mensagens claras e tipos derivados. |
| **Autenticação** | **Nenhuma no protótipo** | Ver ADR-007. |
| **Banco de Dados** | **PostgreSQL (Neon)** | Banco relacional gerenciado, plano gratuito, exigido pela disciplina. |
| **Hospedagem** | **Vercel** (frontend), **Render** (API) | Exigidas pela disciplina; deploy contínuo a partir do GitHub. |
| **Documentação da API** | **OpenAPI** | Contrato da API versionado em `/docs`. |
| **Testes** | **Vitest + Testing Library** (front), **Vitest + Supertest** (back) | Testes unitários do motor de dados/busca e testes dos endpoints. |

---

## 4. Mapeamento Arquitetural aos Requisitos Críticos

* **Isolamento de Campanhas (HU01):** As tabelas `session_notes`, `monsters` e `encounters` possuem chave estrangeira `campaign_id` indexada, e `combatants` pertence a um encontro (`encounter_id`). Todas são removidas em cascata com a campanha. O backend filtra toda consulta pela campanha selecionada (ADR-007). Detalhes em [modelagem_banco_de_dados.md](./modelagem_banco_de_dados.md).
* **Carregamento em menos de 1,5 s (Matriz de Validação):** Medido com o backend ativo (fora da hibernação do Render): a API retorna a campanha completa em uma única requisição agregada.
* **Combate em Tela Única (RF04 / RNF01):** Layout em grid fixo de 3 colunas (Lista de PJs à esquerda, Rastreador de Iniciativa ao centro, Bloco de Estatísticas do turno atual + Rolador à direita), com o Compêndio SRD em um *Slide-over Drawer* que não desmonta o estado do combate (HU06).
* **Conexão instável durante a sessão (RNF02):** A interface é carregada do cache do Service Worker. O combate em andamento permanece na store em memória; se uma gravação falhar, a interface mostra o erro e permite reenviar (ADR-002, ADR-004).
* **Rolagem Integrada e Segura (RF05 / HU05):** O `DiceParser` no domínio do frontend processa expressões `XdY+Z` vindas dos botões de ação do bloco de estatísticas e do input manual, registrando o histórico na *store* da sessão.
