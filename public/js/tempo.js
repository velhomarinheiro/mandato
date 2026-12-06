// Contas do cronômetro e da presença (funções puras, testadas no Node).
// O prazo vem do servidor em milissegundos do relógio dele; `desvio` corrige a diferença de relógios.

/** Desvio entre o relógio do servidor e o do navegador, a partir do instante que veio no pacote. */
export const desvioDoRelogio = (agoraServidor, agoraLocal) => (Number.isFinite(agoraServidor) ? agoraServidor - agoraLocal : 0);

/** Milissegundos que faltam (nunca negativos) ou null se não há prazo. */
export function restante(prazo, desvio, agoraLocal) {
  if (!prazo) return null;
  return Math.max(0, prazo.ate - (agoraLocal + desvio));
}

/** "4:05" (minutos:segundos), arredondando para cima: 0:01 até o último segundo. */
export function formatarTempo(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Frase para leitores de tela: "4 minutos e 5 segundos". */
export function falarTempo(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  const partes = [];
  if (m) partes.push(`${m} ${m === 1 ? 'minuto' : 'minutos'}`);
  if (r || !m) partes.push(`${r} ${r === 1 ? 'segundo' : 'segundos'}`);
  return partes.join(' e ');
}

export const LIMIAR_URGENTE_MS = 60_000;

/** Situação do cronômetro: 'sem_prazo', 'normal', 'urgente' (último minuto) ou 'esgotado'. */
export function situacaoDoPrazo(ms) {
  if (ms === null) return 'sem_prazo';
  if (ms <= 0) return 'esgotado';
  return ms <= LIMIAR_URGENTE_MS ? 'urgente' : 'normal';
}

/** Situação de conexão de cada papel da sala: 'bot', 'conectado', 'desconectado' ou 'vago' (equipe ainda não entrou). */
export function situacaoDaConexao(info, papel, conectados) {
  if (info.controle === 'bot') return 'bot';
  if (!info.ocupado) return 'vago';
  return conectados.includes(papel) ? 'conectado' : 'desconectado';
}
