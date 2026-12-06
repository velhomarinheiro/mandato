// Entrada do cliente: preferências de acessibilidade e rotas por hash.
// #/  apresentação | #/como-jogar  apresentação, na seção "Como se joga" | #/lobby  entrar, criar ou jogar solo
// #/professores, #/sobre e #/leituras[/OBRA]  páginas de texto | #/jogo/CODIGO/PAPEL  tela do jogador | #/professor/CODIGO  painel do professor
import { h, limpar } from './dom.js';
import { OPCOES, lerPreferencias, definirPreferencia, aplicarPreferencias } from './preferencias.js';
import { telaInicio } from './telas/inicio.js';
import { telaApresentacao } from './telas/apresentacao.js';
import { telaProfessores } from './telas/professores.js';
import { telaSobre } from './telas/sobre.js';
import { telaLeituras } from './telas/leituras.js';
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

/** Marca o link da página atual na navegação principal (aria-current, não só cor). */
function marcarNavegacao(rota) {
  const atual = ['jogo', 'professor'].includes(rota) ? 'lobby' : rota;
  for (const a of document.querySelectorAll('.navegacao a[data-rota]')) {
    if (a.dataset.rota === atual) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}

async function rotear() {
  desmontar?.();
  desmontar = null;
  const partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  limpar(main);
  marcarNavegacao(partes[0] ?? '');
  try {
    if (partes[0] === 'jogo' && partes[1] && partes[2]) desmontar = await telaJogo(main, partes[1].toUpperCase(), partes[2].toUpperCase());
    else if (partes[0] === 'professor' && partes[1]) desmontar = await telaProfessor(main, partes[1].toUpperCase());
    else if (partes[0] === 'lobby') desmontar = await telaInicio(main);
    else if (partes[0] === 'professores') desmontar = await telaProfessores(main);
    else if (partes[0] === 'sobre') desmontar = await telaSobre(main);
    else if (partes[0] === 'leituras') desmontar = await telaLeituras(main, { obra: partes[1] });
    else if (partes[0] === 'como-jogar') desmontar = await telaApresentacao(main, { secao: 'como-jogar' });
    else desmontar = await telaApresentacao(main);
  } catch (err) {
    limpar(main, h('div', { class: 'painel', role: 'alert' },
      h('h1', {}, 'Algo deu errado'), h('p', {}, err.message), h('a', { href: '#/lobby' }, 'Voltar ao lobby')));
  }
}

montarPreferencias();
window.addEventListener('hashchange', rotear);
rotear();
