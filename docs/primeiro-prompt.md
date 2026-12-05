# Primeiro prompt para o Claude Code

Abra a pasta do repositório no Claude Code e cole o texto abaixo.

---

Leia o `CLAUDE.md` e o `docs/regras-v1.md` inteiros antes de escrever código.

Vamos trabalhar no **Marco 1**: o esqueleto do motor de regras em `src/engine/`.

1. Proponha a estrutura do objeto de estado da partida (trilhas, recursos por papel, perfis ocultos, passivos ocultos, rng, ano, fase, log de eventos) e me mostre antes de implementar.
2. Depois da minha aprovação, implemente:
   - `criarPartida(cenario, semente, papeis)`, cobrindo R-2.1 a R-2.7;
   - o avanço de fases F1 a F6 e de anos, ainda sem as regras de cada fase (cada fase só registra um evento no log);
   - a verificação de derrota coletiva (R-9.3) e o fim do ano 4 (R-9.4, sem a pontuação);
   - `visaoDoPapel(estado, papel)`, respeitando R-3.6.
3. Escreva os testes primeiro, com o código da regra no nome de cada teste, e use o `src/engine/rng.js` que já existe.
4. Rode `npm test` e me mostre o resultado.

Se encontrar ambiguidade ou contradição no livro de regras, pare e me pergunte. Não implemente nada do Marco 2 nesta etapa.
