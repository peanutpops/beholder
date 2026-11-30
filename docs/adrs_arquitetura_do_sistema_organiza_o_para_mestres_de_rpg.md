# Documentação Arquitetural: Sistema de Organização para Mestres de RPG

Este documento estabelece as decisões arquiteturais (ADRs), o estilo arquitetural, a estrutura de camadas e as restrições tecnológicas do **Sistema de Organização para Mestres de RPG**, fundamentado nos requisitos funcionais/não-funcionais, modelo conceitual e histórias de usuário (HUs) elicitados.

---

## 1. Architecture Decision Records (ADRs)

### ADR-001: Adoção de Arquitetura Local-First (Offline-First) Client-Side
* **Contexto:** O sistema exige funcionamento 100% offline/local (RNF02) e carregamento de campanha com até 50 fichas e 20 encontros em menos de 1,5s, sem latência de rede durante sessões presenciais ou online. Não há requisito de multiusuário em tempo real.
* **Decisão:** Construir uma **Single Page Application (SPA) / Progressive Web App (PWA)** executada inteiramente no navegador do cliente, eliminando a necessidade de um servidor de aplicação backend ou banco de dados remoto.
* **Consequências:**
  * *Positivas:* Zero custo de infraestrutura de servidor, latência de I/O próxima de zero e disponibilidade total sem internet.
  * *Negativas:* A responsabilidade de backup e portabilidade dos dados recai sobre o usuário (mitigada pela implementação de funcionalidades de Exportação/Importação em formato JSON).

### ADR-002: Persistência Estruturada via IndexedDB com Wrapper Assíncrono
* **Contexto:** O armazenamento local precisa suportar volumes expressivos de dados estruturados (bestiários, regras SRD, campanhas isoladas, logs de rolagem) mantendo performance de leitura abaixo de 1,5s e busca em menos de 150ms (RNF02 e Matriz de Validação). O `localStorage` possui limite restrito (~5MB) e é síncrono, o que bloquearia a thread principal da interface.
* **Decisão:** Utilizar **IndexedDB** como motor de persistência primário, abstraído pela biblioteca **Dexie.js**.
* **Consequências:**
  * *Positivas:* Suporte a dezenas/centenas de megabytes, operações assíncronas que não travam a renderização do painel de combate e suporte nativo a índices compostos para buscas rápidas e isolamento por campanha.
  * *Negativas:* Exige gerenciamento explícito de versionamento de schema (*migrations* locais) a cada evolução do modelo de dados.

### ADR-003: Padrão Snapshot (Cópia Profunda) para Instâncias de Encontro
* **Contexto:** Conforme as histórias HU03A e HU03B, editar um monstro na Biblioteca de Monstros (molde) não pode alterar encontros já finalizados ou em andamento. Além disso, cada instância em um combate ("Goblin 1", "Goblin 2") precisa controlar PV Atual, PV Temporário e Condições de forma independente.
* **Decisão:** Implementar o padrão **Prototype / Deep Snapshot**. Ao instanciar um monstro em um encontro, o sistema clona os atributos base do molde para uma entidade `CombatantInstance` desacoplada, mantendo apenas um `templateId` opcional para referência histórica.
* **Consequências:**
  * *Positivas:* Integridade histórica garantida e mutação de estado isolada durante a execução do combate.
  * *Negativas:* Ligeiro aumento no consumo de armazenamento local devido à duplicação controlada dos dados do bloco de estatísticas.

### ADR-004: Gerenciamento de Estado Reativo em Memória + Motor de Eventos
* **Contexto:** O Painel de Combate (RF04), o Rolador de Dados (RF05) e os Atalhos de Teclado (RNF03) exigem atualizações instantâneas de interface com o mínimo de cliques e sem perda de estado ao abrir painéis laterais (HU06).
* **Decisão:** Manter o estado da sessão e do combate ativo em uma *store* reativa em memória (**Zustand**), sincronizada de forma assíncrona (*debounced write-behind*) com o IndexedDB, acoplada a um barramento global de comandos e atalhos de teclado.
* **Consequências:**
  * *Positivas:* Atualizações de UI em sub-milissegundos, suporte trivial a *Undo/Redo* (desfazer dano acidental) e desacoplamento total entre atalhos de teclado e botões visuais.
  * *Negativas:* Necessidade de garantir persistência imediata (*flush*) em ações críticas (como avanço de turno ou encerramento de combate) para evitar perda de dados caso o navegador seja fechado abruptamente.

### ADR-005: Motor Próprio de Parsing de Dados (Dice Engine) e Busca Indexada
* **Contexto:** O sistema precisa interpretar fórmulas de dados no padrão `XdY+Z` via clique ou texto (RF05, HU05) e filtrar regras do compêndio em menos de 150ms a cada caractere digitado (RF06, Matriz de Validação).
* **Decisão:** Desenvolver um parser léxico/matemático puro em TypeScript para rolagem de dados (sem uso de `eval()`) e utilizar busca indexada em memória (**MiniSearch**) carregada sob demanda para o Compêndio SRD.
* **Consequências:**
  * *Positivas:* Segurança contra injeção de código, determinismo nos testes unitários e respostas de busca na casa de 5ms a 20ms.

---

## 2. Projeto Arquitetural: Estilo e Camadas

### Estilo Arquitetural
**Arquitetura Cliente-Gorda (*Thick Client*) Local-First em Camadas (*Layered Architecture*) com Orientação a Domínio (*DDD Light*) e Fluxo Unidirecional.**

O sistema isola completamente a regra de negócio do RPG (cálculo de dano, ordem de iniciativa, regras de estado) da camada de apresentação e do mecanismo de armazenamento do navegador.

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
|                 CAMADA DE INFRAESTRUTURA (Persistence & OS)           |
|  [Dexie.js / IndexedDB Repositories]   [JSON Import/Export Adapter]   |
|  [Service Worker (PWA Cache)]          [Web Crypto API (RNG)]         |
+-----------------------------------------------------------------------+
```

### Detalhamento das Camadas e Restrições

1. **Camada de Apresentação (*Presentation Layer*):**
   * **Responsabilidade:** Renderização de componentes, captura de eventos de mouse/teclado e layout responsivo com painéis sobrepostos (*Drawers* para o SRD, garantindo que o estado do combate nunca seja desmontado).
   * **Restrição:** **Zero lógica de negócio ou cálculo matemático nos componentes.** Componentes apenas disparam ações e exibem dados formatados.

2. **Camada de Aplicação (*Application & State Layer*):**
   * **Responsabilidade:** Orquestrar fluxos de usuário (ex.: clonar monstros do bestiário para criar instâncias ao carregar um encontro), gerenciar o estado volátil do combate ativo e interceptar atalhos globais de teclado.
   * **Restrição:** Não conhece detalhes de implementação do IndexedDB; comunica-se com a persistência exclusivamente por meio de interfaces de repositório.

3. **Camada de Domínio (*Domain Layer*):**
   * **Responsabilidade:** Regras puras do sistema de RPG. Contém as entidades do modelo conceitual (`Campanha`, `NotaSessao`, `FichaPJ`, `Monstro`, `Encontro`, `RastreadorTurno`), o parser de expressões `XdY+Z` e as regras de ordenação de iniciativa e verificação de inconsciência/morte ($PV \le 0$).
   * **Restrição:** **100% TypeScript puro, sem dependências de frameworks externos (React, Dexie, DOM).** Isso assegura isolamento total e alta testabilidade unitária.

4. **Camada de Infraestrutura (*Infrastructure Layer*):**
   * **Responsabilidade:** Implementação concreta dos repositórios usando IndexedDB, serialização/desserialização para backup em arquivo `.json`, cache de assets estáticos via Service Worker (PWA) e geração de números aleatórios seguros (`crypto.getRandomValues`).

---

## 3. Restrições Tecnológicas (Tech Stack Definida)

Para atender aos requisitos não-funcionais de desempenho ($< 1,5\text{s}$ de carga, $< 150\text{ms}$ de busca), baixa carga cognitiva e operação offline, o projeto restringe-se à seguinte stack tecnológica:

| Camada / Aspecto | Tecnologia Restrita | Justificativa Técnica |
| :--- | :--- | :--- |
| **Linguagem** | **TypeScript (Strict Mode)** | Tipagem estática indispensável para modelar blocos de estatísticas complexos, condições e garantir segurança no parser de dados. |
| **Framework UI** | **React 18+ (via Vite)** | Renderização eficiente de listas dinâmicas (rastreador de iniciativa) e ecossistema maduro para *Drawers* e modais não-bloqueantes. |
| **Estilização & UI** | **Tailwind CSS + Radix UI (Headless)** | Alta densidade de informação (baixa carga cognitiva), acessibilidade nativa e navegação por teclado impecável para ações rápidas. |
| **Estado Global** | **Zustand** | Baixíssimo overhead de memória, ausência de *boilerplate* e capacidade de atualizar apenas o card do combatente alterado sem re-renderizar toda a tela. |
| **Banco Local** | **IndexedDB via Dexie.js** | Armazenamento assíncrono de alta capacidade com suporte a queries indexadas por `campaignId`, isolando campanhas de forma nativa. |
| **Busca no SRD** | **MiniSearch** | Biblioteca ultra-leve ($< 10\text{KB}$) de busca *full-text* em memória com suporte a *fuzzy search* e prefixos, entregando resultados em $< 15\text{ms}$ (bem abaixo da meta de $150\text{ms}$). |
| **Atalhos de Teclado** | **react-hotkeys-hook** | Gerenciamento declarativo de atalhos com escopo (desativa automaticamente atalhos de combate como `Espaço` quando o mestre está digitando em um campo de texto ou busca). |
| **Offline / PWA** | **Vite PWA Plugin (Workbox)** | Realiza o cache do bundle JS/CSS e fontes no navegador, permitindo abrir e operar a aplicação sem conexão com a internet. |
| **Testes** | **Vitest + Testing Library** | Execução rápida de testes unitários no motor de dados/busca e testes de carga sintética no IndexedDB (via `fake-indexeddb`). |

---

## 4. Mapeamento Arquitetural aos Requisitos Críticos

* **Isolamento de Campanhas (HU01):** Todas as tabelas principais no IndexedDB (`sessions`, `pcs`, `encounters`) utilizam índice composto `[campaignId+id]`, garantindo carregamento abaixo de $1,5\text{s}$ e isolamento lógico estrito entre diferentes mesas.
* **Combate em Tela Única (RF04 / RNF01):** A interface adota um layout em grid fixo de 3 colunas (Lista de PJs à esquerda, Rastreador de Iniciativa ao centro, Bloco de Estatísticas do turno atual + Rolador à direita), mantendo o Compêndio SRD em um *Slide-over Drawer* (painel lateral deslizante) que sobrepõe parcialmente a tela sem desmontar o estado ativo do combate (HU06).
* **Rolagem Integrada e Segura (RF05 / HU05):** O `DiceParser` na camada de domínio processa expressões `XdY+Z` extraídas tanto dos botões de ação do bloco de estatísticas quanto do input manual, registrando o histórico detalhado na *store* da sessão.