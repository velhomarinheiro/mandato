# MANDATO

Jogo educativo digital e multiusuário sobre governança pública. Equipes governam o município fictício de Porto Esperança durante um mandato de quatro anos e vivem as tensões entre resultado, transparência, controle e participação.

Projeto de Alberto Ferreira Filho (doutorado em Administração Pública, FGV EBAPE).

## Estado atual

Marcos 1 a 4 concluídos: motor de regras completo em `src/engine/` (orçamento, execução, controle, crises, apuração, pontuação, neblina por papel e reconstrução pelo log), carregamento com validação dos dados em `src/dados/`, bots com dois perfis por papel em `src/bots/` e simulador em `src/simulacao/`, com testes. Os próximos marcos estão descritos no `CLAUDE.md`.

## Como começar

```
npm test               # todos os testes
npm run validar-dados  # valida os JSON de data/ (aponta campos faltando ou inválidos)
npm run simular -- --partidas 1000   # partidas entre bots e estatísticas de balanceamento
```

Requer Node.js 22 ou superior.

## Documentos

- `CLAUDE.md`: contexto e regras de trabalho para o Claude Code
- `docs/regras-v1.md`: livro de regras (fonte da verdade do motor)
- `docs/design-estado.md`: estrutura do estado da partida e decisões de design
- `docs/design-marco2.md`: etapas das fases, interpretações do livro e achados de balanceamento
- `docs/marco4-simulacao.md`: bots, simulador e resultados de balanceamento
- `docs/primeiro-prompt.md`: prompt para iniciar o Marco 1
- `data/`: cenário, cartas de programa e catálogo de crises
