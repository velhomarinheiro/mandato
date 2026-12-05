// Entrada do cliente: preferências de acessibilidade e rotas por hash.
// #/  início | #/jogo/CODIGO/PAPEL  tela do jogador | #/professor/CODIGO  painel do professor
import { h, limpar } from './dom.js';
import { OPCOES, lerPreferencias, definirPreferencia, aplicarPreferencias } from './preferencias.js';
import { telaInicio } from './telas/inicio.js';
import { telaJogo } from './telas/jogo.js';
import { telaProfessor } from './telas/professor.js';

const main = document.getElementById('conteudo');
let desmontar = null;

function montarPreferencias() {
  const prefs = lerPreferencias();
  const caixa = document.getElementById('preferencias');
  for (const op of OPCOES) {
    const id = `pref-${op.id}`;
    caixa.append(h('label', { for: id, title: op.ajuda, class: 'opcao' },
      h('input', { type: 'checkbox', id, checked: Boolean(prefs[op.id]), on: { change: (e) => definirPreferencia(op.id, e.target.checked) } }),
      op.rotulo));
  }
  aplicarPreferencias(prefs);
}

async function rotear() {
  desmontar?.();
  desmontar = null;
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  limpar(main);
  try {
    if (partes[0] === 'jogo' && partes[1] && partes[2]) desmontar = await telaJogo(main, partes[1].toUpperCase(), partes[2].toUpperCase());
    else if (partes[0] === 'professor' && partes[1]) desmontar = await telaProfessor(main, partes[1].toUpperCase());
    else desmontar = await telaInicio(main);
  } catch (err) {
    limpar(main, h('div', { class: 'painel', role: 'alert' },
      h('h1', {}, 'Algo deu errado'), h('p', {}, err.message), h('a', { href: '#/' }, 'Voltar ao início')));
  }
}

montarPreferencias();
window.addEventListener('hashchange', rotear);
rotear();
