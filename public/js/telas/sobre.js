// Página sobre o projeto (#/sobre): autoria, disciplinas, propósito e como o jogo foi construído.
import { h, limpar, icone } from '../dom.js';
import { SOBRE } from '../conteudo.js';
import { rodape } from './apresentacao.js';

export async function telaSobre(main) {
  document.title = 'Autoria e contexto acadêmico · MANDATO';
  const s = SOBRE;
  limpar(main,
    h('article', { class: 'pagina-texto' },
      h('header', {}, icone('livro', 'enorme'), h('h1', { id: 'tit-pagina', tabindex: '-1' }, s.titulo)),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-autoria' }, h('h2', { id: 'tit-autoria' }, 'Autoria'),
        h('p', {}, s.autoria),
        h('p', {}, 'Disciplinas atendidas:'), h('ul', {}, s.disciplinas.map((d) => h('li', {}, d)))),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-proposito' }, h('h2', { id: 'tit-proposito' }, 'Propósito pedagógico'),
        h('p', {}, s.proposito)),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-como' }, h('h2', { id: 'tit-como' }, 'Como o jogo foi construído'),
        h('ul', {}, s.como.map((t) => h('li', {}, t)))),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-versao' }, h('h2', { id: 'tit-versao' }, s.versao),
        h('p', {}, 'Código-fonte e livro de regras: ', h('a', { href: s.codigo }, 'repositório no GitHub'), '.')),
      h('nav', { class: 'navegar-pagina', 'aria-label': 'Continuar' },
        h('a', { class: 'botao', href: '#/lobby' }, icone('jogar'), 'Jogar'),
        h('a', { class: 'botao secundario', href: '#/' }, icone('voltar'), 'Voltar à apresentação'))),
    h('div', { class: 'apresentacao', style: 'margin-top:2rem' }, rodape()));
  main.querySelector('h1').focus();
  window.scrollTo(0, 0);
  return null;
}
