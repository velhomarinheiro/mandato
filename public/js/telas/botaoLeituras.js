// Botão "Leituras de referência": ícone de livro que, ao passar o mouse, mostra os créditos curtos
// e, ao clicar (ou Enter/Espaço), abre um painel com as citações completas.
// O painel entra no fluxo da página, logo depois do bloco do botão (legenda, título, topo da carta),
// para não ser cortado por cartões com overflow e funcionar no celular. Esc ou "Fechar" fecham e
// devolvem o foco ao botão (WCAG 1.4.13: dispensável, persistente, pode receber o ponteiro).
import { h, novoId, icone } from '../dom.js';
import { obrasDe, previaCurta } from '../leituras.js';

const BLOCOS = 'legend, .carta-topo, h2, h3, .leituras-ancora';
let aberto = null; // { botao, painel } do painel aberto (um por vez)

function fechar({ devolverFoco = false } = {}) {
  if (!aberto) return;
  const { botao, painel } = aberto;
  aberto = null;
  painel.remove();
  botao.setAttribute('aria-expanded', 'false');
  botao.removeAttribute('aria-controls');
  if (devolverFoco && botao.isConnected) botao.focus();
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    if (aberto && !aberto.painel.contains(e.target) && !aberto.botao.contains(e.target)) fechar();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && aberto) {
      e.preventDefault();
      fechar({ devolverFoco: true });
    }
  });
}

/** Rótulo da origem de uma obra: "Regra R-3.4" ou "esta carta". */
const rotuloOrigem = (o) => (/^R-/.test(o) ? `Regra ${o}` : o.charAt(0).toUpperCase() + o.slice(1));

/**
 * Botão de leituras para um tópico. `regras`: códigos R-x.y cujas linhas Base valem aqui;
 * `obras`: ids citados diretamente (carta, crise); `tema`: nome do tópico, lido pelo leitor de tela.
 * Devolve null se não houver nenhuma obra (o catálogo pode não ter leituras).
 */
export function botaoLeituras({ regras = [], obras = [], origem, tema }, catalogo) {
  const itens = obrasDe({ regras, obras, origem }, catalogo);
  if (!itens.length) return null;
  const id = novoId('leituras');
  const botao = h('button', {
    type: 'button', class: 'botao-leituras', 'aria-expanded': 'false',
    'aria-label': `Leituras de referência: ${tema}`, title: `Leituras: ${previaCurta(itens)}`,
  }, icone('leituras'));
  botao.addEventListener('click', (e) => {
    e.stopPropagation();
    if (aberto?.botao === botao) {
      fechar();
      return;
    }
    fechar();
    const painel = painelDe(id, tema, itens);
    const bloco = botao.closest(BLOCOS);
    if (bloco) bloco.after(painel);
    else botao.after(painel);
    botao.setAttribute('aria-expanded', 'true');
    botao.setAttribute('aria-controls', id);
    aberto = { botao, painel };
  });
  return botao;
}

function painelDe(id, tema, itens) {
  return h('div', { id, class: 'painel-leituras', role: 'region', 'aria-label': `Leituras de referência: ${tema}` },
    h('p', { class: 'painel-leituras-titulo' }, icone('leituras'), h('strong', {}, 'Leituras de referência'), h('span', { class: 'tema' }, tema)),
    h('ul', {}, itens.map(({ obra, origens }) => h('li', {},
      h('span', { class: 'citacao' }, obra.citacao),
      h('span', { class: 'origens' }, origens.map(rotuloOrigem).join(' · '),
        obra.a_conferir ? h('span', { class: 'etiqueta atencao' }, 'citação a conferir') : null),
      h('a', { href: `#/leituras/${obra.id}` }, 'Ver na página Leituras')))),
    h('p', { class: 'painel-leituras-acoes' },
      h('a', { href: '#/leituras' }, 'Todas as leituras'),
      h('button', { type: 'button', class: 'botao secundario', on: { click: () => fechar({ devolverFoco: true }) } }, 'Fechar')));
}
