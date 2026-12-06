// Página Leituras (#/leituras e #/leituras/ID-DA-OBRA): todas as obras de referência, agrupadas pelas
// três tensões do jogo, com as regras, cartas e crises em que cada uma aparece.
import { h, limpar, icone } from '../dom.js';
import { obterCatalogo } from '../conexao.js';
import { obrasPorTensao, indiceDeLeituras } from '../leituras.js';
import { rodape } from './apresentacao.js';

function noJogo(uso) {
  const partes = [];
  if (uso.regras.length) partes.push(`regras ${uso.regras.join(', ')}`);
  if (uso.cartas.length) partes.push(`cartas ${uso.cartas.map((n) => `"${n}"`).join(', ')}`);
  if (uso.crises.length) partes.push(`crises ${uso.crises.map((n) => `"${n}"`).join(', ')}`);
  return partes.join('; ');
}

function itemObra(obra, uso) {
  return h('li', { id: `obra-${obra.id}`, class: 'obra', tabindex: '-1' },
    h('p', { class: 'citacao' }, obra.citacao),
    h('p', { class: 'ajuda' }, h('strong', {}, 'No jogo: '), noJogo(uso) || 'citada no livro de regras.',
      obra.a_conferir ? h('span', { class: 'etiqueta atencao', style: 'margin-left:.4rem' }, 'citação a conferir') : null));
}

export async function telaLeituras(main, { obra: alvo } = {}) {
  document.title = 'Leituras de referência · MANDATO';
  const catalogo = await obterCatalogo();
  const indice = indiceDeLeituras(catalogo);
  const grupos = obrasPorTensao(catalogo).filter((g) => g.obras.length);
  const total = grupos.reduce((s, g) => s + g.obras.length, 0);
  const conferir = (catalogo.referencias?.obras ?? []).filter((o) => o.a_conferir).length;
  limpar(main,
    h('article', { class: 'pagina-texto pagina-leituras' },
      h('header', {}, icone('leituras', 'enorme'), h('h1', { id: 'tit-pagina', tabindex: '-1' }, 'Leituras de referência')),
      h('section', { class: 'painel', 'aria-labelledby': 'tit-uso' }, h('h2', { id: 'tit-uso' }, 'Da prática à teoria'),
        h('p', {}, 'Cada regra do MANDATO vem de uma leitura das disciplinas. Durante a partida, o ícone da estante de livros ao lado de uma decisão, carta ou crise mostra as obras daquele tópico: passe o mouse para ver os autores ou clique para ver a citação completa.'),
        h('p', {}, 'No debriefing, use esta página para voltar das jogadas aos textos: o que a turma viveu na partida é o que estes autores descrevem. As obras estão agrupadas pelas três tensões do jogo.'),
        h('p', { class: 'ajuda' }, `${total} obras. As regras citadas estão no livro de regras (docs/regras-v1.md).${conferir ? ` As citações marcadas "a conferir" (${conferir}) ainda serão revisadas pelo autor.` : ''}`)),
      grupos.map((g) => h('section', { class: 'painel', 'aria-labelledby': `tit-tensao-${g.id}`, 'data-tensao': g.id },
        h('h2', { id: `tit-tensao-${g.id}` }, g.titulo),
        h('ul', { class: 'obras' }, g.obras.map((o) => itemObra(o, indice[o.id]))))),
      h('nav', { class: 'navegar-pagina', 'aria-label': 'Continuar' },
        h('a', { class: 'botao', href: '#/lobby' }, icone('jogar'), 'Jogar'),
        h('a', { class: 'botao secundario', href: '#/' }, icone('voltar'), 'Voltar à apresentação'))),
    h('div', { class: 'apresentacao', style: 'margin-top:2rem' }, rodape()));
  const foco = (alvo && document.getElementById(`obra-${alvo}`)) || main.querySelector('h1');
  foco.focus({ preventScroll: true });
  if (foco.matches('.obra')) {
    foco.classList.add('em-destaque');
    foco.scrollIntoView({ block: 'center' });
  } else window.scrollTo(0, 0);
  return null;
}
