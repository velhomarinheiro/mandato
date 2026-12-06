# Marco 7: publicação no Render

Critério de pronto (`CLAUDE.md`): deploy no Render a partir da branch `main`.

## O que o repositório já traz

| Arquivo | Para quê |
| --- | --- |
| `render.yaml` | Blueprint: serviço web `mandato` (Node, plano gratuito, região Virginia) e Postgres `mandato-db` na mesma região, com `DATABASE_URL` ligada ao banco |
| `.node-version` | Node 22 no Render e no GitHub Actions |
| `.github/workflows/testes.yml` | Testes a cada push, com um Postgres de teste; o Render só publica a `main` depois que eles passam (`autoDeployTrigger: checksPass`) |
| `src/server/index.js` | Lê `PORT` e `DATABASE_URL`; encerra limpo no SIGTERM que o Render manda a cada deploy |
| `GET /saude` | Verificação de saúde usada pelo Render |
| `npm run log` | Exporta e importa o log de eventos (troca de banco, arquivo do semestre) |

## Passo a passo (feito pelo autor, uma vez)

1. **Criar a branch `main`** no GitHub a partir de `claude/amazing-gates-md63qk` e torná-la a branch padrão (Settings > Branches).
2. No Render: **New > Blueprint**, conectar a conta do GitHub e escolher o repositório `mandato`. O Render lê o `render.yaml` e mostra o serviço e o banco; confirmar.
3. Esperar o primeiro deploy e abrir o endereço `https://mandato-xxxx.onrender.com`. Conferir `…/saude` (`{"ok":true}`) e criar uma sala de teste.
4. Daí em diante, todo push na `main` com os testes verdes vira deploy automático.

Se o Render recusar `autoDeployTrigger` (versões antigas do Blueprint), troque a linha por `autoDeploy: true`: o deploy passa a sair a cada push, sem esperar os testes.

## Cuidados com o plano gratuito

- **Hibernação:** o serviço dorme depois de 15 minutos sem tráfego e leva cerca de um minuto para acordar. Abra o jogo uns minutos antes da aula. As salas não se perdem, porque o estado vive no log do Postgres.
- **Cronômetro:** os alarmes ficam na memória do servidor. Se o serviço dormir ou reiniciar no meio de uma etapa, o prazo é refeito do log ao acordar, e uma etapa vencida avança no primeiro acesso.
- **Postgres gratuito expira 30 dias depois de criado.** Para o semestre, há duas saídas:
  - mudar `mandato-db` para um plano pago no painel do Render (sem perder dados);
  - ou exportar antes do prazo e importar num banco novo:

    ```
    DATABASE_URL="<External Database URL do banco antigo>" npm run log -- exportar --saida partidas.json
    DATABASE_URL="<External Database URL do banco novo>"   npm run log -- importar --entrada partidas.json
    ```

    A importação pula salas que já existem. Os alunos continuam entrando com o mesmo código e o mesmo token.
- **Dados pessoais:** o log guarda identificadores anônimos e hashes dos tokens, nunca nomes nem tokens. Mesmo assim, guarde o arquivo exportado como dado de pesquisa.

## Verificado neste ambiente

- `npm test`: todos os testes verdes, incluindo os de interface no Chromium e o de Postgres (com `MANDATO_PG_TESTE`).
- `npm start` com Postgres local: sobe, responde em `/saude`, cria sala e encerra limpo com SIGTERM.
- `npm run log -- exportar` e `importar` entre dois bancos locais, inclusive a segunda importação pulando as salas existentes.

O deploy em si não pôde ser verificado daqui: depende da conta do autor no Render.
