# Marco 6: interface

Cliente em HTML, CSS e JavaScript sem framework (`public/`), servido pelo próprio servidor.

## Telas

| Rota | Tela |
| --- | --- |
| `#/` | Início: aluno entra com o código; professor cria a sala (humano ou bot com perfil por papel, PAR opcional, opção de arbitrar crises); jogo solo contra bots; retomar salas deste navegador |
| `#/jogo/CODIGO/PAPEL` | Tabuleiro do papel (trilhas, áreas e indicadores, recursos, conjuntura, programas, diário) e painel "Sua vez" com o formulário da etapa |
| `#/professor/CODIGO` | Código grande para projetar, equipes e quem está decidindo, condução (forçar avanço, veto de crise), trilhas públicas e tabela ano a ano |

Ao fim da partida, jogadores e professor recebem o **Relatório de Mandato** (R-9.4):
- resultado e vencedores, com os motivos quando não há vitória coletiva;
- pontuação por papel;
- **indicador observado contra valor real** ano a ano, o que mostra o gaming e o ruído;
- trilhas finais e o que era oculto: perfis das unidades, declarações a maior, gaming, irregularidades, passivos e confiança cívica;
- crises e respostas, programas (previsto, declarado e realizado) e as explicações dos bots.

O relatório é gerado por `src/engine/relatorio.js` e só existe depois do encerramento.

## Formulários de decisão (`public/js/telas/decisoes.js`)

Há um formulário por etapa e papel, montado a partir do menu de ações legais do motor. Cada um começa numa decisão válida (a opção padrão), então "Enviar" sempre funciona. O jogador pode reenviar até todos decidirem.

| Etapa | Formulário |
| --- | --- |
| Proposta (EXE) | Envelopes com botões −/+ e soma ao vivo |
| Proposta (SOC) | Audiência pública |
| Audiência (EXE) | Atender (de qual envelope e quanto) ou ignorar |
| Deliberação (LEG) | Proposta selada visível ao LEG; aprovar, emendas por envelope ou rejeitar |
| Execução (EXE) | **Mão de cartas** (abaixo), regime de metas por área e favorecimentos |
| Execução (SOC, PAR) | Adesões à coprodução; propostas de preço baixo |
| Declaração (EXE) | Entregas por programa, já preenchidas com o realizado |
| Ações (CTL) | Auditorias, com o aviso do limiar de pressão |
| Ações (SOC) | Nada, pedido ou denúncia, por programa |
| Resposta a pedidos, responsabilização (todos), mobilização na crise, resposta à crise, julgamento | Opções descritas com seus efeitos |
| Sorteio (professor árbitro) | Manter a crise sorteada ou vetá-la por outra (R-8.2) |

**Mão de cartas:**
- Mostra o baralho inteiro: custo, vagas, entregas, valor real, risco, efeitos extras, exigência de coprodução e o alerta de incentivo a gaming.
- Cartas que não cabem ficam desativadas com o motivo escrito. A cada escolha, recalcula o que ainda cabe.
- Cada carta escolhida abre suas opções: publicação, envelope de pagamento (cartas transversais) e contratação emergencial.
- Um resumo fixo mostra saldo, vagas e ações.
- As contas ficam em `public/js/regrasCliente.js` (funções puras, testadas no Node). O servidor e o motor continuam sendo a palavra final.

## Acessibilidade

- **Testes automáticos:**
  - nenhuma violação WCAG 2.1 A/AA no axe-core, no início, no jogo e no relatório, nos modos padrão, daltônico, alto contraste e texto maior;
  - uma página de controle com falhas conhecidas confere que o auditor funciona.
- **Preferências** (no topo, guardadas no navegador): **modo daltônico** (paleta azul e laranja, padrão listrado nos alertas), **alto contraste** (preto e branco, bordas fortes) e **texto maior**.
- **Informação nunca só pela cor:**
  - trilhas com valor escrito ("2 de 10"), marca do limiar 3 e etiqueta "⚠ abaixo de 3";
  - medidores com `role="meter"`;
  - fase atual indicada por `aria-current`.
- **Teclado:** só controles nativos (as cartas são caixas de seleção com rótulo) e foco visível de 3 px. Quando chega a vez do jogador, o foco vai para o título "Sua vez". Há link "Pular para o conteúdo". Teste automático: Tab até o botão de envio e Enter.
- **Leitor de tela:** regiões `aria-live` anunciam "Sua vez", decisões enviadas, erros e o fim da partida. Todo campo tem rótulo, e os grupos usam `fieldset` e `legend`.
- **Movimento:** `prefers-reduced-motion` respeitado.

## Segurança e privacidade

- Todo texto entra no DOM como nó de texto (`public/js/dom.js`): sem `innerHTML` com dados.
- O navegador guarda só as credenciais das salas em que entrou.
- Nenhum nome de aluno é pedido; o identificador continua anônimo.

## Testes

- `test/e2e/interface.test.js`, com Playwright e o Chromium do ambiente; fica pulado se o Playwright não existir:
  - partida solo completa pela interface como EXE, LEG, CTL e SOC, até o relatório;
  - mão de cartas;
  - axe nos quatro modos;
  - navegação por teclado;
  - painel do professor com veto de crise.
- `test/cliente/regrasCliente.test.js`: contas da proposta e da mão de cartas.
- `test/engine/relatorio.test.js` e novos casos em `test/server/servico.test.js`: relatório, veto do árbitro, catálogo.

## Decisões tomadas neste marco (para validação do autor)

1. **Relatório revela o oculto.** Ao fim da partida, o relatório mostra a todos o que era oculto: perfis, riscos, passivos, valor real, confiança cívica e as explicações dos bots. A neblina vale durante o jogo; o debriefing precisa do que estava escondido. R-9.4 já prevê revelar riscos e passivos; estendi aos perfis, ao valor real e à confiança cívica.
2. **Veto de crise opcional.** Fica ligado só quando o professor marca "Eu arbitro as crises" ao criar a sala. Sem isso, o sorteio segue sem esperar ninguém.
3. **Sem cronômetro por etapa.** O professor usa "Forçar avanço" quando uma equipe demora.
