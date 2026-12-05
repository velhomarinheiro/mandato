# MANDATO

Jogo educativo digital e multiusuário sobre governança pública. Equipes governam o município fictício de Porto Esperança durante um mandato de quatro anos e vivem as tensões entre resultado, transparência, controle e participação.

Projeto de Alberto Ferreira Filho (doutorado em Administração Pública, FGV EBAPE).

## Estado atual

Kit inicial: livro de regras da versão 1, dados de exemplo e gerador aleatório determinístico com testes. O motor, os bots, o servidor e a interface serão construídos em marcos, descritos no `CLAUDE.md`.

## Como começar

```
npm test
```

Requer Node.js 22 ou superior.

## Documentos

- `CLAUDE.md`: contexto e regras de trabalho para o Claude Code
- `docs/regras-v1.md`: livro de regras (fonte da verdade do motor)
- `docs/primeiro-prompt.md`: prompt para iniciar o Marco 1
- `data/`: cenário, cartas de programa e catálogo de crises
