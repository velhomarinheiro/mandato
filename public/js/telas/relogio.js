// Cronômetro da etapa e indicador de presença das equipes.
import { h, limpar, anunciar, icone, iconeDoPapel } from '../dom.js';
import { desvioDoRelogio, restante, formatarTempo, falarTempo, situacaoDoPrazo, situacaoDaConexao } from '../tempo.js';
import { PAPEIS_CURTOS } from '../textos.js';

/**
 * Cronômetro: mostra o tempo que falta na etapa e avisa o leitor de tela no último minuto
 * e quando o prazo acaba. O elemento é um só durante toda a partida (não é refeito a cada visão).
 */
export function criarCronometro() {
  const el = h('p', { class: 'cronometro', role: 'timer', 'aria-atomic': 'true', hidden: true });
  let prazo = null;
  let desvio = 0;
  let avisos = new Set();
  let intervalo = null;

  function desenhar() {
    const ms = restante(prazo, desvio, Date.now());
    const situacao = situacaoDoPrazo(ms);
    el.hidden = situacao === 'sem_prazo';
    el.className = `cronometro ${situacao}`;
    if (situacao === 'sem_prazo') return;
    if (situacao === 'esgotado') {
      limpar(el, icone('ampulheta'), 'Prazo esgotado: a etapa vai avançar com as decisões enviadas.');
    } else {
      limpar(el, situacao === 'urgente' ? h('span', { 'aria-hidden': 'true' }, '⚠') : icone('ampulheta'),
        situacao === 'urgente' ? 'Último minuto da etapa: ' : 'Tempo da etapa: ',
        h('strong', {}, formatarTempo(ms)));
    }
    if (situacao === 'urgente' && !avisos.has('urgente')) {
      avisos.add('urgente');
      anunciar(`Atenção: falta ${falarTempo(ms)} para o fim da etapa.`, true);
    }
    if (situacao === 'esgotado' && !avisos.has('esgotado')) {
      avisos.add('esgotado');
      anunciar('Prazo da etapa esgotado.', true);
    }
  }

  return {
    el,
    /** Recebe o prazo do pacote ({ ate, totalSegundos } ou null) e o instante do servidor. */
    atualizar(novoPrazo, agoraServidor) {
      if (Number.isFinite(agoraServidor)) desvio = desvioDoRelogio(agoraServidor, Date.now());
      if (novoPrazo?.ate !== prazo?.ate) avisos = new Set();
      prazo = novoPrazo ?? null;
      if (prazo && !intervalo) intervalo = setInterval(desenhar, 1000);
      if (!prazo && intervalo) { clearInterval(intervalo); intervalo = null; }
      desenhar();
    },
    parar() { if (intervalo) clearInterval(intervalo); intervalo = null; },
  };
}

const TEXTO_CONEXAO = { conectado: 'conectada', desconectado: 'desconectada', vago: 'ainda não entrou', bot: 'bot' };
const ICONE_CONEXAO = { conectado: '●', desconectado: '○', vago: '–', bot: '⚙' };

/** Rótulo de conexão de um papel: ícone (decorativo) + texto, nunca só cor. */
export function rotuloConexao(situacao) {
  return h('span', { class: `conexao ${situacao}` }, h('span', { 'aria-hidden': 'true' }, `${ICONE_CONEXAO[situacao]} `), TEXTO_CONEXAO[situacao]);
}

/** Lista das equipes da sala com a situação de conexão de cada uma. */
export function listaPresenca(sala, conectados) {
  return h('section', { class: 'presenca', 'aria-label': 'Equipes conectadas' },
    h('h2', { class: 'visualmente-oculto' }, 'Equipes conectadas'),
    h('ul', {}, Object.entries(sala.papeis).map(([papel, info]) => h('li', { 'data-papel': papel },
      h('span', { class: 'presenca-papel' }, icone(iconeDoPapel(papel)), PAPEIS_CURTOS[papel] ?? papel), ': ',
      rotuloConexao(situacaoDaConexao(info, papel, conectados))))),
    h('p', { class: 'ajuda' }, 'Professor: ', conectados.includes('professor') ? 'conectado' : 'fora do painel'));
}
