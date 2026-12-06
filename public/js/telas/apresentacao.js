// Página de apresentação (#/): o jogo, o cenário, os objetivos, os papéis, as fases e as três tensões.
import { h, limpar, icone, iconeDoPapel } from '../dom.js';
import { obterCatalogo } from '../conexao.js';
import { medidorTrilha } from './tabuleiro.js';
import { botaoLeituras } from './botaoLeituras.js';
import { codigosDeRegra } from '../leituras.js';
import {
  SLOGAN, CHAMADA, CENARIO, OBJETIVOS, PAPEIS_APRESENTACAO, ARBITRO, FASES_APRESENTACAO, DECISOES_SELADAS, TENSOES, OUTRAS_BASES,
} from '../conteudo.js';

function titulo(id, numero, texto) {
  return h('h2', { id, class: 'secao-titulo', tabindex: '-1' }, h('span', { class: 'numero', 'aria-hidden': 'true' }, numero), texto);
}

function secao(id, numero, texto, intro, corpo, alternada = false) {
  return h('section', { class: alternada ? 'secao-alternada' : null, 'aria-labelledby': id },
    h('div', { class: 'conteudo' }, titulo(id, numero, texto), intro ? h('p', { class: 'secao-intro' }, intro) : null, corpo));
}

function heroi() {
  return h('section', { class: 'heroi', 'aria-labelledby': 'tit-apresentacao' },
    h('div', { class: 'heroi-texto' },
      h('p', { class: 'heroi-sobretitulo' }, icone('porto'), 'Um jogo sobre governança pública'),
      h('h1', { id: 'tit-apresentacao', tabindex: '-1' }, 'MANDATO'),
      h('p', { class: 'slogan' }, SLOGAN),
      h('p', { class: 'chamada' }, CHAMADA),
      h('div', { class: 'heroi-acoes' },
        h('a', { class: 'botao grande', href: '#/lobby' }, icone('jogar'), 'Jogar agora'),
        h('a', { class: 'botao secundario grande', href: '#/como-jogar' }, icone('livro'), 'Como se joga'))),
    h('img', { class: 'heroi-ilustracao', src: '/img/porto-esperanca.svg', alt: '', width: '1200', height: '440' }));
}

function cenario(catalogo) {
  const trilhas = catalogo?.cenario?.trilhas_iniciais;
  return secao('tit-cenario', '1', `O cenário: ${CENARIO.titulo}`, null,
    h('div', { class: 'cenario' },
      h('div', {}, CENARIO.paragrafos.map((p) => h('p', {}, p)),
        h('ul', { class: 'fatos' }, CENARIO.fatos.map((f) => h('li', {}, h('strong', {}, f.valor), f.rotulo)))),
      trilhas ? h('div', { class: 'painel' },
        h('h3', {}, 'Como a cidade começa'),
        h('ul', { class: 'trilhas' }, Object.entries(trilhas).map(([id, v]) => medidorTrilha(id, v))),
        h('p', { class: 'ajuda', style: 'margin-top:.6rem' }, 'Trilhas de 0 a 10, que todas as equipes veem. A linha marca 3: abaixo disso, ninguém vence.')) : null));
}

function objetivos() {
  return secao('tit-objetivos', '2', 'O objetivo', 'Quatro anos, uma rodada por ano. Ao fim do quarto ano, eleição e Relatório de Mandato.',
    h('ul', { class: 'objetivos' }, OBJETIVOS.map((o) => h('li', { class: o.classe }, h('h3', {}, icone(o.icone), o.titulo), h('p', {}, o.texto)))),
    true);
}

function papeis() {
  return secao('tit-papeis', '3', 'As equipes', 'Cada equipe tem recursos, informações e formas de pontuar diferentes. Ninguém vê tudo.',
    [h('ul', { class: 'fichas-papeis' }, PAPEIS_APRESENTACAO.map((p) => h('li', { class: 'ficha-papel', 'data-papel': p.papel },
      h('div', { class: 'ficha-papel-topo' }, icone(iconeDoPapel(p.papel)), h('h3', {}, p.nome, h('small', {}, p.subtitulo))),
      h('p', {}, p.missao),
      h('dl', {}, h('dt', {}, 'Recursos'), h('dd', {}, p.recursos), h('dt', {}, 'Pontua com'), h('dd', {}, p.pontua))))),
    h('p', { class: 'nota-arbitro' }, icone('arb', 'grande'), h('span', {}, h('strong', {}, 'E quem apita? '), ARBITRO))]);
}

function comoJogar() {
  return secao('como-jogar', '4', 'Como se joga', 'Cada ano percorre as mesmas seis casas do tabuleiro.',
    [h('ol', { class: 'caminho' }, FASES_APRESENTACAO.map((f) => h('li', { class: 'casa' },
      h('h3', {}, icone(f.fase.toLowerCase()), f.nome), h('p', {}, f.texto), h('span', { class: 'quem' }, `Quem age: ${f.quem}`)))),
    h('p', { class: 'selado destaque' }, icone('chave', 'grande'), h('span', {}, DECISOES_SELADAS))],
    true);
}

function tensoes(catalogo) {
  return secao('tit-tensoes', '5', 'As três tensões', 'O jogo não premia a resposta certa: ele faz a turma viver dilemas reais da administração pública, para discuti-los no fim.',
    [h('ul', { class: 'tensoes' }, TENSOES.map((t) => h('li', { class: 'tensao' },
      h('h3', {}, t.titulo), h('p', { class: 'no-jogo' }, t.pergunta), h('p', {}, t.noJogo),
      h('p', { class: 'base leituras-ancora' }, h('strong', {}, 'Regras: '), t.regras, h('br'), h('strong', {}, 'Base teórica: '), t.base, ' ',
        botaoLeituras({ regras: codigosDeRegra(t.regras), tema: t.titulo }, catalogo))))),
    h('p', { class: 'ajuda', style: 'margin-top:1rem' }, OUTRAS_BASES)]);
}

function maisInformacoes() {
  return h('section', { class: 'secao-alternada', 'aria-labelledby': 'tit-mais' },
    h('div', { class: 'conteudo' },
      h('h2', { id: 'tit-mais', class: 'secao-titulo' }, 'Saiba mais'),
      h('ul', { class: 'cartoes-link' },
        h('li', {}, h('a', { class: 'cartao-link', href: '#/leituras' }, icone('leituras', 'grande'),
          h('div', {}, h('h3', {}, 'Leituras de referência'), h('p', { style: 'margin:0' }, 'As obras das disciplinas por trás de cada regra, carta e crise, agrupadas pelas três tensões.')))),
        h('li', {}, h('a', { class: 'cartao-link', href: '#/professores' }, icone('quadro', 'grande'),
          h('div', {}, h('h3', {}, 'Para professores'), h('p', { style: 'margin:0' }, 'Como criar a sala, conduzir a partida, usar o cronômetro e fazer o debriefing.')))),
        h('li', {}, h('a', { class: 'cartao-link', href: '#/sobre' }, icone('livro', 'grande'),
          h('div', {}, h('h3', {}, 'Autoria e contexto acadêmico'), h('p', { style: 'margin:0' }, 'O projeto de doutorado, as disciplinas e como o jogo foi construído.'))))),
      h('div', { class: 'chamada-final', style: 'margin-top:2rem' },
        h('p', { class: 'slogan', style: 'font-family:var(--fonte-titulo);font-size:1.3rem;font-weight:600' }, 'Pronto para assumir Porto Esperança?'),
        h('div', { class: 'heroi-acoes' }, h('a', { class: 'botao grande', href: '#/lobby' }, icone('jogar'), 'Jogar agora')))));
}

export function rodape() {
  return h('footer', { class: 'rodape' },
    h('div', { class: 'conteudo' },
      h('span', {}, 'MANDATO · versão 1.1 · jogo educativo de governança pública'),
      h('span', {}, h('a', { href: '#/leituras' }, 'Leituras'), ' · ', h('a', { href: '#/professores' }, 'Professores'), ' · ', h('a', { href: '#/sobre' }, 'Sobre'), ' · ',
        'Fontes livres (OFL): ', h('a', { href: '/fontes/OFL-bitter.txt' }, 'Bitter'), ' e ', h('a', { href: '/fontes/OFL-atkinson-hyperlegible.txt' }, 'Atkinson Hyperlegible'))));
}

export async function telaApresentacao(main, { secao: alvo } = {}) {
  document.title = 'MANDATO: governança pública em jogo';
  let catalogo = null;
  try { catalogo = await obterCatalogo(); } catch { /* a página funciona sem o catálogo */ }
  limpar(main, h('div', { class: 'apresentacao' }, heroi(), cenario(catalogo), objetivos(), papeis(), comoJogar(), tensoes(catalogo), maisInformacoes(), rodape()));
  const foco = alvo ? document.getElementById(alvo) : document.getElementById('tit-apresentacao');
  foco?.focus({ preventScroll: !alvo });
  if (alvo) foco?.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
  return null;
}
