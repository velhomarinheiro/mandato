# MANDATO

Jogo educativo digital e multiusuário sobre governança pública. Equipes governam o município fictício de Porto Esperança durante um mandato de quatro anos e vivem as tensões entre resultado, transparência, controle e participação.

Projeto de Alberto Ferreira Filho (doutorado em Administração Pública, FGV EBAPE).

## Estado atual

Marco 1 concluído: esqueleto do motor em `src/engine/` (criação da partida, trilhas, recursos, fases F1–F6, derrota coletiva, fim do mandato e visão por papel), com testes. Os próximos marcos estão descritos no `CLAUDE.md`.

## Como começar

```
npm test
```

Requer Node.js 22 ou superior.

## Documentos

- `CLAUDE.md`: contexto e regras de trabalho para o Claude Code
- `docs/regras-v1.md`: livro de regras (fonte da verdade do motor)
- `docs/design-estado.md`: estrutura do estado da partida e decisões de design
- `docs/primeiro-prompt.md`: prompt para iniciar o Marco 1
- `data/`: cenário, cartas de programa e catálogo de crises
