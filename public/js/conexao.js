// Comunicação com o servidor: API HTTP, Socket.IO e credenciais guardadas no navegador.
const CHAVE_SESSOES = 'mandato:sessoes';

export async function api(metodo, caminho, corpo, token) {
  const r = await fetch(caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.erro ?? `erro ${r.status}`);
  return json;
}

let catalogo = null;
export async function obterCatalogo() {
  catalogo ??= await api('GET', '/api/catalogo');
  return catalogo;
}

/** Sessões guardadas: { codigo, papel, token }, papel 'professor' para o painel. */
export function sessoes() {
  try { return JSON.parse(localStorage.getItem(CHAVE_SESSOES)) ?? []; } catch { return []; }
}
export function guardarSessao(s) {
  const lista = sessoes().filter((x) => !(x.codigo === s.codigo && x.papel === s.papel));
  localStorage.setItem(CHAVE_SESSOES, JSON.stringify([s, ...lista].slice(0, 20)));
}
export function esquecerSessao(codigo, papel) {
  localStorage.setItem(CHAVE_SESSOES, JSON.stringify(sessoes().filter((x) => !(x.codigo === codigo && x.papel === papel))));
}
export function tokenDe(codigo, papel) {
  return sessoes().find((x) => x.codigo === codigo && x.papel === papel)?.token ?? null;
}

/**
 * Conecta à sala; `aoReceber(pacote)` a cada visão nova e `aoPresenca(conectados)` quando alguém
 * entra ou sai. Devolve { decidir, avancar, ajustarPrazo, fechar }.
 */
export function conectarSala({ codigo, token }, { aoReceber, aoErro, aoEstado, aoPresenca }) {
  // eslint-disable-next-line no-undef
  const socket = io({ auth: { codigo, token } });
  socket.on('visao', aoReceber);
  socket.on('presenca', (p) => aoPresenca?.(p.conectados));
  socket.on('connect_error', (e) => aoErro?.(e.message));
  socket.on('erro', (e) => aoErro?.(e.erro));
  socket.on('connect', () => aoEstado?.('conectado'));
  socket.on('disconnect', () => aoEstado?.('desconectado'));
  const comAck = async (evento, payload) => {
    const r = payload === undefined ? await socket.emitWithAck(evento) : await socket.emitWithAck(evento, payload);
    if (!r.ok) throw new Error(r.erro);
    return r;
  };
  return {
    decidir: (decisao) => comAck('decidir', { decisao }),
    avancar: () => comAck('avancar'),
    ajustarPrazo: (ajuste) => comAck('prazo', ajuste),
    fechar: () => socket.close(),
  };
}
