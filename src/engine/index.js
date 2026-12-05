// API pública do motor de regras.
export { criarPartida } from './estado.js';
export { resolverEtapa, avancarFase, etapaAtual, ETAPAS } from './fases.js';
export { visaoDoPapel } from './visao.js';
export { reconstruirPartida } from './reconstruir.js';
export { verificarDerrotaColetiva, encerrarMandato, avaliarCondicaoColetiva } from './fimDeJogo.js';
export { calcularPontuacao } from './pontuacao.js';
export { PARAMETROS } from './parametros.js';
export { acoesLegais } from './acoes.js';
export { relatorioDeMandato } from './relatorio.js';
