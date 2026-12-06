# Marco 5: servidor de salas

## Arquitetura

| Arquivo | Papel |
| --- | --- |
| `src/server/codigo.js` | Código de sala (6 letras, sem I e O), credenciais aleatórias e identificador anônimo de jogador |
| `src/server/sala.js` | Sala como fonte de eventos: comandos puros que devolvem eventos e `aplicarEvento`, que os reduz. Usa o motor e os bots |
| `src/server/servico.js` | Une repositório, cache e fila de comandos por sala; refaz a sala dos eventos no primeiro acesso |
| `src/server/repositorio/` | `memoria.js` (testes e desenvolvimento) e `postgres.js` (produção), com a mesma interface |
| `src/server/app.js` | Express (API HTTP) e Socket.IO (visão em tempo real) |
| `src/server/index.js` | `npm start`: Postgres se houver `DATABASE_URL`; senão, memória (com aviso) |
| `public/index.html` | Cliente provisório para testes; a interface do jogo vem no Marco 6 |

### Eventos da sala (tabela `sala_eventos`, chave `codigo, seq`)

| Evento | Dados |
| --- | --- |
| `sala_criada` | código, semente, papéis (humano ou bot e perfil), cenário, hash da credencial do professor |
| `jogador_entrou` | papel, identificador anônimo (`j-xxxxxxxx`), hash da credencial |
| `intencao_registrada` | papel e decisão de um humano (sobrevive a reinício antes de a etapa fechar) |
| `etapa_resolvida` | decisões de todos os papéis e explicações dos bots; `forcada` e `motivo` (`professor` ou `prazo`) quando a etapa avança sem todos |
| `prazo_ajustado` | professor deu mais tempo (`acrescimoSegundos`) ou tirou o prazo da etapa (`semPrazo`) |

Todo evento gravado pelo serviço leva `em`, o instante do servidor. O prazo da etapa é refeito do log: começa no `em` do evento que abriu a etapa.

O estado do motor é refeito da semente repetindo as decisões guardadas (regra de ouro 7). As decisões dos bots ficam gravadas: mudar o código dos bots depois não altera partidas antigas. O log interno do motor não é gravado à parte, porque é derivado; se a pesquisa precisar dele no banco, basta exportá-lo da sala reconstruída.

### Fluxo de uma etapa

1. Entram na conta da etapa os papéis humanos que têm menu de ações nela. O árbitro (ARB) nunca bloqueia; o veto de crise pelo professor fica para o Marco 6.
2. Cada humano envia sua intenção. O servidor simula a etapa com o motor e recusa a decisão ilegal, com a mensagem do motor (regra de ouro 4). O humano pode trocar a decisão até a etapa fechar.
3. Quando todos os humanos da etapa decidiram, os bots decidem, a etapa se resolve e as etapas seguintes que só envolvem bots se resolvem sozinhas.
4. O professor pode forçar o avanço: quem não decidiu fica com a opção padrão do motor.

### Neblina (regra de ouro 5)

- **Jogador:** recebe `visaoDoPapel` do seu papel, o menu `acoesLegais` e o resumo da sala.
- **Professor:** recebe o resumo da sala, as trilhas públicas, os indicadores e o resultado final. Nunca o estado completo.
- **Credenciais:** o servidor guarda só o hash.

## API

| Método | Caminho | Corpo / credencial | Resposta |
| --- | --- | --- | --- |
| POST | `/api/salas` | `{ papeis: { EXE: { controle: 'humano' }, LEG: { controle: 'bot', perfilBot: 'fiscalizador' } }, semente? }`; papéis omitidos viram bots e o PAR só entra se pedido | `{ codigo, tokenProfessor }` |
| GET | `/api/salas/:codigo` | | resumo público: etapa, papéis, quem falta decidir |
| POST | `/api/salas/:codigo/entrar` | `{ papel }` | `{ token, papel }` |
| GET | `/api/salas/:codigo/visao` | `Authorization: Bearer <token>` | pacote do jogador ou do professor |
| POST | `/api/salas/:codigo/decisoes` | `{ decisao }` + token | pacote atualizado |
| POST | `/api/salas/:codigo/avancar` | token do professor | pacote do professor |
| POST | `/api/salas/:codigo/prazo` | token do professor | `{ acrescimoMinutos }` ou `{ semPrazo: true }`; devolve o pacote do professor |
| GET | `/saude` | | `{ ok: true }` (verificação do Render) |

Socket.IO: conectar com `auth: { codigo, token }`. O servidor envia `visao` na conexão e a cada mudança da sala. O cliente emite `decidir` (`{ decisao }`), `avancar` e `prazo` (`{ acrescimoMinutos }` ou `{ semPrazo: true }`), com confirmação `{ ok, erro? }`. O servidor também emite `presenca` (`{ conectados: ['EXE', 'professor', ...] }`) a toda a sala quando alguém conecta ou desconecta.

`POST /api/salas` aceita `cronometro: { etapaMinutos, respostaCriseMinutos }` (minutos de 1 a 60, ou `null` para sem prazo). Sem `cronometro`, as etapas não têm prazo e a resposta à crise tem 5 minutos (R-8.4). Todo pacote traz `sala.prazo` (`{ ate, totalSegundos }` ou `null`) e `agora`, o relógio do servidor, para o navegador acertar o cronômetro.

Erros: 400 (decisão ou dado inválido), 401 (credencial), 404 (sala), 409 (fora da vez ou papel ocupado). As mensagens estão em português.

## Testes

- `test/server/sala.test.js`: código, configuração, avanço automático, validação pelo motor, reconstrução e neblina.
- `test/server/servico.test.js`:
  - partida solo completa até o fim do mandato;
  - reinício com o mesmo repositório (estado idêntico e credenciais válidas);
  - intenção que sobrevive ao reinício;
  - permissões;
  - fila de comandos concorrentes.
- `test/server/app.test.js`: HTTP e Socket.IO de ponta a ponta.
- `test/server/postgres.test.js`: reinício com Postgres real, código único e conflito de versão. Só roda com `MANDATO_PG_TESTE=postgres://...`; testado com Postgres 16.

## Pendente para os próximos marcos

- **Marco 6:**
  - interface de verdade (tabuleiro, mão de cartas, painel do professor com veto de crise e relatório);
  - nomes dos alunos só com consentimento.
- **Marco 7:** no Render, criar o Postgres e definir `DATABASE_URL`. A conexão usa SSL automaticamente com hosts `render.com`; `PGSSLMODE=disable` desliga o SSL em bancos locais.
- **Sem limpeza automática:** salas antigas não são apagadas. Basta uma rotina de exportação ou expurgo antes de o Postgres gratuito expirar.
