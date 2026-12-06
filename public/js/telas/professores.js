// Página para professores (#/professores): preparar a sala, conduzir a partida e fazer o debriefing.
import { h, limpar, icone } from '../dom.js';
import { PROFESSORES } from '../conteudo.js';
import { rodape } from './apresentacao.js';

const lista = (itens, classe) => h('ol', { class: classe }, itens.map((t) => h('li', {}, t)));

export async function telaProfessores(main) {
  document.title = 'Para professores · MANDATO';
  const p = PROFESSORES;
  limpar(main,
    h('article', { class: 'pagina-texto' },
      h('header', {}, icone('quadro', 'enorme'), h('h1', { id: 'tit-pagina', tabindex: '-1' }, p.titulo)),
      h('p', { class: 'secao-intro' }, p.intro),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-preparar' }, h('h2', { id: 'tit-preparar' }, icone('chave'), 'Antes da aula: criar a sala'), lista(p.preparar, 'passos')),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-conduzir' }, h('h2', { id: 'tit-conduzir' }, icone('ampulheta'), 'Durante a partida'), h('ul', {}, p.conduzir.map((t) => h('li', {}, t)))),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-debriefing' }, h('h2', { id: 'tit-debriefing' }, icone('tensao'), 'Debriefing com o Relatório de Mandato'),
        h('p', {}, 'No fim do quarto ano, todos recebem o Relatório de Mandato, que revela o que estava oculto durante o jogo. Um roteiro possível:'),
        lista(p.debriefing, 'passos')),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-dados' }, h('h2', { id: 'tit-dados' }, icone('ctl'), 'Dados dos alunos e hospedagem'),
        h('p', {}, p.dados), h('p', { class: 'destaque' }, p.hospedagem)),
      h('nav', { class: 'navegar-pagina', 'aria-label': 'Continuar' },
        h('a', { class: 'botao', href: '#/lobby' }, icone('jogar'), 'Criar uma sala'),
        h('a', { class: 'botao secundario', href: '#/' }, icone('voltar'), 'Voltar à apresentação'))),
    h('div', { class: 'apresentacao', style: 'margin-top:2rem' }, rodape()));
  main.querySelector('h1').focus();
  window.scrollTo(0, 0);
  return null;
}
