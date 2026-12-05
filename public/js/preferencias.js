// Preferências de acessibilidade, guardadas no navegador: modo daltônico, alto contraste, texto maior.
const CHAVE = 'mandato:preferencias';
export const OPCOES = [
  { id: 'daltonico', rotulo: 'Modo daltônico', ajuda: 'Paleta segura para daltonismo e padrões além da cor.' },
  { id: 'contraste', rotulo: 'Alto contraste', ajuda: 'Preto e branco com bordas fortes.' },
  { id: 'texto-maior', rotulo: 'Texto maior', ajuda: 'Aumenta o tamanho de todo o texto.' },
];

export function lerPreferencias() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) ?? {}; } catch { return {}; }
}

export function aplicarPreferencias(prefs = lerPreferencias()) {
  for (const { id } of OPCOES) document.documentElement.classList.toggle(`pref-${id}`, Boolean(prefs[id]));
}

export function definirPreferencia(id, valor) {
  const prefs = { ...lerPreferencias(), [id]: valor };
  localStorage.setItem(CHAVE, JSON.stringify(prefs));
  aplicarPreferencias(prefs);
}
