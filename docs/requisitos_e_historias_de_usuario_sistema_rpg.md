# Sistema de Organização para Mestres de RPG

## 1. Elicitação de Requisitos

### Requisitos Funcionais (RF)

* **RF01 - Gestão de Campanhas e Sessões:** Criar, editar e organizar campanhas, permitindo associar notas de sessão, resumos e quadros de preparação do mestre.
* **RF02 - Gerenciamento de Fichas de PJs:** Cadastrar e visualizar as fichas dos jogadores em modo "somente leitura rápido" ou edição direta pelo mestre para acompanhamento defensivo (CA, PVs, Percepção Passiva).
* **RF03 - Bestiário e Construtor de Encontros:** Montar encontros prévios agrupando múltiplos monstros e salvar preparações de combate antes da sessão começar.
* **RF04 - Painel de Gestão de Combate (Dashboard do Mestre):** Controlar a iniciativa, PVs dos monstros em lote, aplicação de condições e histórico de ações durante a sessão em uma única tela unificada.
* **RF05 - Centro de Rolagem Integrado:** Rolador de dados no painel com botões de atalho vinculados diretamente às habilidades do bestiário/fichas e rolagem manual em sintaxe padrão (`XdY+Z`).
* **RF06 - Módulo de Referência Rápida (SDR/Regras):** Painel lateral para rápida consulta de regras, tabelas e descrições de magias sem trocar de aba no navegador.

### Requisitos Não-Funcionais (RNF)

* **RNF01 - Baixa Carga Cognitiva:** A interface de combate deve exigir o mínimo de cliques e comandos possíveis para não interromper o ritmo do jogo presencial ou na mesa online.
* **RNF02 - Tolerância a Falhas de Conexão:** Os dados são salvos no servidor. A interface deve abrir mesmo sem conexão (cache PWA) e, se a conexão cair durante o combate, o estado em andamento deve permanecer visível e as gravações que falharem devem poder ser reenviadas.
* **RNF03 - Atalhos de Teclado:** Ações do combate (avançar turno, rolar iniciativa, causar dano) devem possuir suporte a atalhos de teclado configuráveis.

---

## 2. Análise (Modelo Conceitual do Domínio)

Sem a camada de multiusuário, o modelo se concentra na preparação x execução do mestre:

```text
[Campanha] 1 ──── * [Nota de Sessão]
  │ 1
  ├────────────── * [Ficha PJ (Visão do Mestre)]
  │
  ├────────────── * [Biblioteca de Monstros/Ameaças]
  │                   │ 1 (molde)
  │                   └──── * [Instância no Encontro]
  │                           ├── PV Atual / Temp
  │                           └── Lista de Condições
  │
  └────────────── * [Encontro/Combate Pré-montado]
                      │
                      └──── 1 [Rastreador de Turno Ativo]
```

---

## 3. Documentação: Histórias de Usuário (HUs)

### HU01: Gestão de Campanhas e Sessões

* **História:** Como mestre, eu quero criar e alternar entre diferentes campanhas e salvar notas de sessão, para que eu possa organizar meus grupos de jogo sem misturar as informações.
* **Análise INVEST:** Independente (não depende de combate/fichas); Negociável (escopo das notas ajustável); Valioso (organização base); Estimável; Small (pequena); Testável.
* **Critérios de Aceite:**
  * Dado que estou na tela inicial, quando crio uma campanha com nome e sistema base, então o sistema deve gerar um painel isolado para ela.
  * Dado que estou em uma campanha, quando adiciono uma nota de sessão com título e texto, então ela deve ser salva com a data atual.
  * Dado que possuo múltiplas campanhas, quando seleciono outra no menu, então o sistema deve carregar os dados exclusivos daquela campanha.

### HU02: Consulta Rápida de PJs

* **História:** Como mestre, eu quero cadastrar os atributos defensivos e passivos dos PJs, para ter acesso a essas métricas sem interromper a sessão.
* **Análise INVEST:** Foco exclusivo nas métricas passivas que o mestre consulta com frequência (CA, PV, Percepção Passiva).
* **Critérios de Aceite:**
  * Dado o formulário de cadastro, quando preencho Nome, CA, PV Máximo e Percepção Passiva, então o PJ é adicionado à lista fixa da campanha.
  * Dado a lista de PJs na tela principal, quando altero os PVs atuais de um PJ, então o valor deve ser atualizado e refletir visualmente se ele está com $PV \le 0$.

### HU03A: Cadastro de Monstros no Bestiário *(Faturamento da HU03 original)*

* **História:** Como mestre, eu quero cadastrar e editar blocos de estatísticas de monstros em um bestiário local, para que eu possa reutilizá-los na criação de encontros.
* **Análise INVEST:** Isola o gerenciamento do catálogo de monstros da criação de encontros.
* **Critérios de Aceite:**
  * Dado a tela do Bestiário, quando insiro Nome, PV, CA, Deslocamento e Ações de um monstro e salvo, então ele fica disponível na minha biblioteca de ameaças.
  * Dado um monstro cadastrado, quando edito suas estatísticas, então as alterações devem ser salvas sem afetar encontros que já foram finalizados no passado.

### HU03B: Montagem de Encontros Pré-Sessão *(Faturamento da HU03 original)*

* **História:** Como mestre, eu quero agrupar monstros do bestiário em um "Encontro Pré-montado", para agilizar a preparação do combate antes da sessão começar.
* **Análise INVEST:** Depende do Bestiário (HU03A), mas possui escopo e valor bem delimitados para a fase de planejamento.
* **Critérios de Aceite:**
  * Dado o construtor de encontros, quando busco por "Goblin" e solicito adicionar 3 instâncias, então o sistema deve criar "Goblin 1", "Goblin 2" e "Goblin 3" vinculados àquele encontro.
  * Dado um encontro salvo ("Emboscada"), quando aciono o comando "Carregar Encontro", então o sistema envia todas as suas instâncias para o rastreador de combate ativo.

### HU04: Execução de Turnos no Combate *(Focado na dinâmica do rastreador)*

* **História:** Como mestre, eu quero um rastreador de iniciativa que ordene os combatentes e controle a passagem de turnos, para manter o ritmo fluído da luta.
* **Análise INVEST:** Focado na mecânica do *Initiative Tracker*. Alterações de vida e condições ocorrem pelas regras da HU02/HU03A dentro do painel.
* **Critérios de Aceite:**
  * Dado que há participantes no rastreador, quando aciono "Rolar Iniciativas", então o sistema gera as iniciativas dos PNJ, permite inserção manual dos PJ e ordena a lista do maior para o menor.
  * Dado um combate ativo, quando clico em "Próximo Turno" (ou uso o atalho de teclado `Espaço`), então o indicador avança para o próximo participante e incrementa o contador de rodadas ao completar o ciclo.

### HU05: Rolador de Dados por Clique

* **História:** Como mestre, eu quero rolar testes e ataques clicando diretamente nas habilidades da ficha ou via entrada de texto, para obter resultados matemáticos imediatos.
* **Análise INVEST:** Totalmente independente da interface de combate; atua como um utilitário global no sistema.
* **Critérios de Aceite:**
  * Dado o bloco de estatísticas de um monstro visível, quando clico no botão de uma ação (ex: `Espada +4 (1d6+2)`), então o sistema calcula o $d20+4$ e o $1d6+2$ e exibe no log.
  * Dado a caixa de texto do rolador manual, quando digito $2d8+3$ e confirmo, então o sistema exibe o resultado detalhado da rolagem.

### HU06: Compêndio de Regras e Busca Rápida

* **História:** Como mestre, eu quero buscar regras e termos em um painel lateral de consulta rápida, para tirar dúvidas sem fechar o painel principal de combate.
* **Análise INVEST:** Agrega valor imediato sem engessar a forma como os dados chegam (pode ser um JSON local, SRD importada ou notas livres).
* **Critérios de Aceite:**
  * Dado a barra de busca do compêndio, quando digito um termo (ex: "Agarrado"), então o sistema deve filtrar as regras cadastradas em tempo real.
  * Dado um resultado de busca selecionado, quando clico nele, então o conteúdo descritivo expande em um painel lateral sobrepondo parcialmente a tela sem perder o estado do combate.

---

## 4. Validação (Matriz de Refinamento e Testabilidade)

| Requisito Original | Problema de Testabilidade | Requisito Refinado (Testável) | Critério de Validação |
| :--- | :--- | :--- | :--- |
| "O sistema deve rodar totalmente no computador do mestre sem travar." | Termo "sem travar" é genérico e depende do hardware do cliente. | "O sistema deve carregar uma campanha com até 50 fichas e 20 encontros salvos em menos de $1,5\text{s}$, com o backend ativo." | Teste de carga com seeds sintéticos no banco, medindo o tempo da requisição de carregamento da campanha. |
| "Deve ser fácil rolar ataques de monstros." | Subjetivo e sem escopo de como o clique aciona o dado. | "Ao clicar no botão de uma ação do monstro (ex: Mordida '+4'), o sistema deve rolar $1d20+4$ e exibir o resultado do ataque e da fórmula de dano na mesma área." | Teste de interface confirmando se o evento de clique gera a string de log esperada. |
| "O mestre deve conseguir buscar regras rápido." | "Rápido" não é mensurável. | "A busca global no compêndio de regras deve retornar resultados filtrados em menos de $150\text{ms}$ a cada caractere digitado." | Teste unitário medindo tempo de execução da função de busca/debounce. |
---

## 5. Priorização e Escopo do Protótipo

O protótipo implantado (Neon + Render + Vercel) cobre o fluxo completo **preparação → execução** do combate. As demais histórias permanecem no backlog.

| Prioridade | História | Justificativa |
| :--- | :--- | :--- |
| **Must have** | HU01 — Gestão de Campanhas e Sessões | Raiz do isolamento de dados: todas as outras histórias pertencem a uma campanha. |
| **Must have** | HU03A — Cadastro de Monstros no Bestiário | Fornece os moldes que serão instanciados nos encontros. |
| **Must have** | HU03B — Montagem de Encontros Pré-Sessão | Cria as instâncias ("Goblin 1", "Goblin 2"...) e as envia ao rastreador. |
| **Must have** | HU04 — Execução de Turnos no Combate | Valor central do sistema: iniciativa, ordem e passagem de turnos/rodadas. |
| Should have | HU02 — Consulta Rápida de PJs | Complementa o combate, mas a HU04 já permite a inserção manual da iniciativa dos PJs. |
| Could have | HU05 — Rolador de Dados por Clique | Utilitário de frontend; no escopo, o motor de dados é usado apenas para rolar a iniciativa dos PNJs (HU04). |
| Could have | HU06 — Compêndio de Regras e Busca Rápida | Funcionalidade de consulta, independente do fluxo principal. |

**Dependências do escopo:** HU01 → HU03A → HU03B → HU04.
