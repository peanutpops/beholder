# 👁️ Beholder — Gestor de Campanhas de RPG

**Beholder** é uma aplicação web feita sob medida para Mestres de RPG de Mesa (*Tabletop RPGs*). O sistema centraliza a preparação de sessões e a condução de combates em um único painel, eliminando a bagunça de abas abertas e anotações em papel para manter o ritmo da aventura sempre fluido.

---

## O que o Beholder faz?

O Beholder foi projetado para resolver os maiores gargalos de uma sessão de RPG, separando o trabalho em dois momentos: **Preparação** e **Execução**.

### 1. Painel de Combate
- **Rastreador de Iniciativa:** Controla a ordem de turnos, contagem de rodadas e avanço rápido.
- **Gestão de Danos em Lote:** Altere os pontos de vida (PV) de múltiplos monstros ao mesmo tempo e aplique condições/status diretamente no combate.
- **Modo "Zero Interrupção":** Interface focada em baixo número de cliques para não travar o ritmo das batalhas.

### 2. Gestão de Campanhas e Sessões
- **Painéis Isolados:** Mantenha suas campanhas organizadas de forma independente.
- **Bloco de Notas de Sessão:** Registre resumos, ganchos de trama e anotações importantes vinculadas à data de cada jogo.

### 3. Fichas de Jogadores (Visão Rápida)
- **Acompanhamento Defensivo:** Painel de consulta rápida das estatísticas passivas dos PJs (Classe de Armadura, PVs Atuais/Máximos e Percepção Passiva).
- **Feedback Visual:** Alertas instantâneos na tela quando um jogador cai a 0 PV.

### 4. Bestiário & Construtor de Encontros
- **Biblioteca de Ameaças:** Cadastre e edite blocos de estatísticas completos de monstros e NPCs.
- **Encontros Pré-Montados:** Agrupe monstros antes da sessão (ex: *"Emboscada de 4 Goblins"*) e envie todos para a iniciativa com apenas um clique.

### 5. Rolador de Dados Integrado
- **Rolagem por Clique:** Clique diretamente no ataque da ficha do monstro (ex: *Espada +4 (1d6+2)*) para calcular o ataque e o dano automaticamente no log.
- **Entrada Manual:** Suporte a rolagem por texto com notação padrão (`XdY+Z`).

### 6. Compêndio de Consulta Rápida
- **Busca Global Instantânea:** Pesquise regras, magias e condições sem fechar o painel de combate ou trocar de aba.
- **Painel Lateral:** A descrição expande ao lado sem esconder o estado da batalha atual.

---

## Protótipo publicado

- Frontend (Vercel): https://beholder-kappa.vercel.app
- Backend (Render): https://beholder.onrender.com/health

> O backend usa o plano gratuito do Render, que hiberna após cerca de 15 minutos sem acesso.
> O primeiro acesso depois disso pode levar cerca de 1 minuto.
