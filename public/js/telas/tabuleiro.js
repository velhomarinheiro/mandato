// Componentes do tabuleiro: trilhas, áreas, recursos, programas, conjuntura e diário.
import { h, icone, iconeDaArea } from '../dom.js';
import { TRILHAS, AJUDA_TRILHAS, AREAS, REGIMES, RECURSOS, PUBLICACOES, FASES, PAPEIS_CURTOS, descreverFoco } from '../textos.js';
import { frasesDoEvento } from '../diario.js';
import { botaoLeituras } from './botaoLeituras.js';

const LIMIAR = 3;

/** Medidor 0–10 com o valor escrito e marca do limiar 3 (R-9.5). Cor nunca é a única pista. */
export function medidorTrilha(id, valor) {
  const baixa = valor < LIMIAR;
  const idRotulo = `trilha-${id}`;
  return h('li', {},
    h('div', { class: 'trilha-rotulo' },
      h('span', { id: idRotulo, title: AJUDA_TRILHAS[id] ?? '' }, TRILHAS[id] ?? id),
      h('span', { class: 'trilha-valor' }, `${valor} de 10`, baixa ? h('span', { class: 'etiqueta alerta', style: 'margin-left:.4rem' }, '⚠ abaixo de 3') : null)),
    h('div', { class: `trilha-barra${baixa ? ' baixa' : ''}`, role: 'meter', 'aria-labelledby': idRotulo, 'aria-valuemin': '0', 'aria-valuemax': '10', 'aria-valuenow': String(valor), 'aria-valuetext': `${valor} de 10${baixa ? ', abaixo do mínimo para vitória' : ''}` },
      h('div', { class: 'trilha-cheio', style: `width:${Math.max(0, Math.min(10, valor)) * 10}%` }),
      h('div', { class: 'trilha-limiar', title: 'Mínimo para vitória coletiva: 3' })));
}

export function painelTrilhas(trilhas, catalogo = null) {
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-trilhas' },
    h('h2', { id: 'tit-trilhas' }, icone('porto'), 'Trilhas do município', botaoLeituras({ regras: ['R-3.1', 'R-9.5', 'R-9.3'], tema: 'trilhas do município' }, catalogo)),
    h('ul', { class: 'trilhas' }, Object.entries(trilhas).map(([id, v]) => medidorTrilha(id, v))),
    h('p', { class: 'ajuda', style: 'margin-top:.5rem' }, 'A linha vertical marca 3: abaixo disso, ninguém vence. Legitimidade ou Saúde fiscal em 0 encerra a partida para todos.'));
}

export function painelAreas(visao, catalogo) {
  const margem = visao.anoCorrente?.margem;
  const doAno = visao.programas.filter((p) => p.ano === visao.ano);
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-areas' },
    h('h2', { id: 'tit-areas' }, icone('estrela'), 'Áreas de política pública', botaoLeituras({ regras: ['R-3.3', 'R-3.4', 'R-3.5', 'R-6.4'], tema: 'indicadores e metas das áreas' }, catalogo)),
    h('div', { class: 'areas' }, Object.keys(AREAS).map((a) => h('div', { class: 'area', 'data-area': a },
      h('h3', {}, icone(iconeDaArea(a)), AREAS[a]),
      h('div', {}, h('span', { class: 'indicador' }, visao.indicadores?.[a] ?? '—'), h('span', { class: 'ajuda' }, ' indicador observado')),
      h('div', { class: 'ajuda' }, `Metas: ${REGIMES[visao.metas?.[a]] ?? '—'}`),
      doAno.filter((p) => p.area === a).length
        ? h('ul', { class: 'ajuda', style: 'padding-left:1rem;margin:.25rem 0 0' }, doAno.filter((p) => p.area === a).map((p) => h('li', {}, nomeCarta(catalogo, p.carta))))
        : null))),
    margem !== undefined ? h('p', { class: 'ajuda', style: 'margin-top:.5rem' }, `O indicador observado tem margem de erro de ±${margem} em relação ao valor real, que ninguém vê durante o jogo.`) : null);
}

export const nomeCarta = (catalogo, id) => catalogo.cartas.find((c) => c.id === id)?.nome ?? id;
export const nomeCrise = (catalogo, id) => catalogo.crises.find((c) => c.id === id)?.nome ?? id;

export function painelRecursos(visao) {
  const meus = visao.recursos?.[visao.papel] ?? {};
  const acoes = visao.anoCorrente?.acoes?.[visao.papel]?.[visao.fase];
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-recursos' },
    h('h2', { id: 'tit-recursos' }, icone('f2'), 'Seus recursos'),
    h('table', {}, h('tbody', {},
      Object.entries(meus).map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, RECURSOS[k] ?? k), h('td', { class: 'num' }, v))),
      acoes !== undefined ? h('tr', {}, h('th', { scope: 'row' }, `Ações usadas nesta fase (${FASES[visao.fase]})`), h('td', { class: 'num' }, `${acoes} de 3`)) : null)));
}

export function painelConjuntura(visao, catalogo) {
  const ac = visao.anoCorrente ?? {};
  const itens = [];
  if (ac.boletim?.alerta) itens.push(h('li', {}, `Boletim Municipal: sinal de alerta para "${nomeCrise(catalogo, ac.boletim.alerta)}". Pode ser falso alarme.`));
  if (ac.boletim?.temaEmEvidencia) {
    const t = ac.boletim.temaEmEvidencia;
    itens.push(h('li', {}, h('strong', {}, 'Tema em evidência: '), `depois de "${nomeCrise(catalogo, t.crise)}", a população espera que o governo ${descreverFoco(t.foco, catalogo)} neste ano. A apuração vai cobrar (R-8.6).`));
  }
  if (ac.crise?.id) {
    const crise = catalogo.crises.find((c) => c.id === ac.crise.id);
    itens.push(h('li', {}, h('strong', {}, `Crise do ano: ${nomeCrise(catalogo, ac.crise.id)}`), ' ',
      botaoLeituras({ obras: crise?.referencias ?? [], origem: 'esta crise', regras: ['R-8.6'], tema: `crise ${nomeCrise(catalogo, ac.crise.id)}` }, catalogo)));
  }
  if (ac.pressaoControle) itens.push(h('li', {}, 'Pressão de controle ativa: cada programa custa 1 a mais neste ano.'));
  if (ac.forcaRanking) itens.push(h('li', {}, 'O financiador exige ranking público em pelo menos uma área neste ano.'));
  if (visao.passivosRevelados?.length) itens.push(h('li', {}, `Passivos ocultos já revelados: ${visao.passivosRevelados.length}.`));
  if (!itens.length) return null;
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-conjuntura' }, h('h2', { id: 'tit-conjuntura' }, icone('f1'), 'Conjuntura'), h('ul', {}, itens));
}

export function painelProgramas(visao, catalogo) {
  if (!visao.programas.length) return null;
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-programas' },
    h('h2', { id: 'tit-programas' }, icone('f3'), 'Programas do mandato'),
    h('div', { style: 'overflow-x:auto' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Ano', 'Programa', 'Publicação', 'Entregas previstas', 'Declaradas', 'Realizadas'].map((t, i) => h('th', { scope: 'col', class: i >= 3 ? 'num' : null }, t)))),
      h('tbody', {}, [...visao.programas].reverse().map((p) => h('tr', {},
        h('td', {}, p.ano),
        h('td', {}, nomeCarta(catalogo, p.carta), p.emergencial ? h('span', { class: 'etiqueta atencao', style: 'margin-left:.3rem' }, 'emergencial') : null, p.sancionado ? h('span', { class: 'etiqueta alerta', style: 'margin-left:.3rem' }, 'sancionado') : null),
        h('td', {}, PUBLICACOES[p.publicacao]?.replace(/ \(.*\)/, '') ?? p.publicacao),
        h('td', { class: 'num' }, p.entregasPrevistas ?? '—'),
        h('td', { class: 'num' }, p.entregasDeclaradas ?? '—'),
        h('td', { class: 'num' }, p.detalhe ? p.detalhe.entregasRealizadas : h('span', { title: 'Você não vê o detalhe deste programa' }, 'oculto'))))))));
}

export function painelDiario(visao, catalogo) {
  const frases = (visao.log ?? []).map((ev) => ({ ev, texto: frasesDoEvento(ev, catalogo) })).filter((x) => x.texto).slice(-40).reverse();
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-diario' },
    h('h2', { id: 'tit-diario' }, icone('livro'), 'Diário da partida'),
    h('ol', { class: 'diario', reversed: true, tabindex: '0', 'aria-label': 'Eventos recentes, do mais novo para o mais antigo' },
      frases.map(({ ev, texto }) => h('li', { class: ev.tipo === 'explicacao_bot' ? 'bot' : null }, texto))));
}

export function rotuloPapel(p) {
  return PAPEIS_CURTOS[p] ?? p;
}
