// Relatório de Mandato (R-9.4): resultado, pontuação e o que estava oculto, para o debriefing.
import { h, icone, iconeDoPapel } from '../dom.js';
import { PAPEIS, TRILHAS, AREAS, MOTIVOS, TIPOS_RISCO, ETAPAS, PAPEIS_CURTOS, CARGOS, FORMAS_NOMEACAO } from '../textos.js';
import { nomeCarta, nomeCrise } from './tabuleiro.js';

const MOTIVOS_SEM_VITORIA = {
  trilha_baixa: (m) => `${TRILHAS[m.trilha] ?? m.trilha} terminou em ${m.valor}, abaixo de 3`,
  desequilibrio: (m) => `desequilíbrio de ${Number(m.diferenca).toFixed(1)} entre valor real médio, legitimidade e capacidade (máximo 4)`,
};
const PERFIS_UNIDADE = { santo: 'santo (nunca maquia)', honesto: 'honesto', gamer_reativo: 'gamer reativo (+1 no indicador sob pressão)', maniaco_racional: 'maníaco racional (+2 sob pressão)' };

function tabela(legenda, cabecalhos, linhas) {
  return h('div', { style: 'overflow-x:auto' }, h('table', {}, h('caption', { style: 'text-align:left;font-weight:600' }, legenda),
    h('thead', {}, h('tr', {}, cabecalhos.map((c, i) => h('th', { scope: 'col', class: i > 0 && typeof linhas[0]?.[i] === 'number' ? 'num' : null }, c)))),
    h('tbody', {}, linhas.map((l) => h('tr', {}, l.map((c, i) => (i === 0 ? h('th', { scope: 'row' }, c) : h('td', { class: typeof c === 'number' ? 'num' : null }, c))))))));
}

export function relatorioDeMandato(r, catalogo, { papel } = {}) {
  const res = r.resultado;
  const venc = res.vencedores ?? [];
  const partes = [];
  partes.push(h('h2', { id: 'tit-relatorio', tabindex: '-1' }, 'Relatório de Mandato'));
  partes.push(h('p', {}, `${MOTIVOS[res.motivo] ?? res.motivo}${res.motivo === 'derrota_coletiva' ? ` no ano ${r.anoFinal}: ${(res.trilhas ?? []).map((t) => TRILHAS[t]).join(' e ')} chegou a 0. Todos perdem.` : `. ${res.reeleito ? 'O governo foi reeleito.' : 'O governo não se reelegeu.'}`}`));
  if (res.motivo === 'fim_do_mandato') {
    partes.push(h('p', { class: 'vencedores' }, icone('estrela'), venc.length
      ? [`${venc.length > 1 ? 'Vencem' : 'Vence'}: `,
        venc.map((p, i) => [i ? ', ' : null, h('span', { class: 'ficha', 'data-papel': p }, icone(iconeDoPapel(p)), PAPEIS[p])]),
        papel && venc.includes(papel) ? ' (sua equipe!)' : null]
      : 'Nenhuma equipe vence: a condição coletiva não foi cumprida.'));
    if (!res.vitoriaColetivaPossivel) {
      partes.push(h('ul', {}, (res.motivosSemVitoria ?? []).map((m) => h('li', {}, MOTIVOS_SEM_VITORIA[m.tipo]?.(m) ?? m.tipo))));
    }
  }
  partes.push(tabela('Pontuação por papel (0 a 100, dentro do papel)', ['Papel', 'Pontos brutos', 'Pontuação'],
    Object.entries(res.pontuacao).map(([p, v]) => [PAPEIS[p], v.bruto, v.normalizado])));

  // Indicador observado × valor real: onde o gaming e o ruído enganaram.
  if (r.evolucao.length) {
    const linhas = [];
    for (const ano of r.evolucao) {
      for (const a of Object.keys(AREAS)) {
        const obs = ano.indicadores?.[a];
        const real = ano.valorReal?.[a];
        const dif = obs - real;
        linhas.push([`Ano ${ano.ano}: ${AREAS[a]}`, obs, real, dif === 0 ? 'igual' : `${dif > 0 ? '+' : '−'}${Math.abs(dif)} ${dif > 0 ? '(parecia melhor)' : '(parecia pior)'}`]);
      }
    }
    partes.push(tabela('Indicador observado contra valor real (que ninguém via durante o jogo)', ['Ano e área', 'Indicador', 'Valor real', 'Diferença'], linhas));
  }

  partes.push(tabela('Trilhas finais', ['Trilha', 'Valor'], [
    ...Object.keys(TRILHAS).filter((t) => typeof r.trilhasFinais[t] === 'number').map((t) => [TRILHAS[t], r.trilhasFinais[t]]),
    ...Object.entries(r.trilhasFinais.valor).map(([a, v]) => [`Valor real: ${AREAS[a]}`, v]),
    ['Confiança cívica (oculta)', r.confiancaCivica],
  ]));

  partes.push(h('h3', {}, 'O que estava oculto'));
  partes.push(h('ul', {},
    Object.entries(r.perfisDasUnidades).map(([a, p]) => h('li', {}, `Unidade de ${AREAS[a]}: perfil ${PERFIS_UNIDADE[p] ?? p}.`)),
    h('li', {}, `Declarações a maior: ${r.riscos.declaracoesAMaior.length} (${r.riscos.declaracoesAMaior.filter((x) => x.detectado).length} descobertas durante o jogo).`),
    h('li', {}, `Gaming nos indicadores: ${r.riscos.gaming.length} ano(s)-área (${r.riscos.gaming.filter((x) => x.detectado).length} descobertos).`),
    h('li', {}, `Irregularidades: ${r.riscos.irregularidades.length} (${r.riscos.irregularidades.filter((x) => x.detectado).length} descobertas).`),
    r.riscos.patronagem ? h('li', {}, `Patronagem nas nomeações: ${r.riscos.patronagem.length} ano(s) (${r.riscos.patronagem.filter((x) => x.detectado).length} descobertos durante o jogo).`) : null,
    h('li', {}, `Passivos ocultos: ${r.passivos.length ? r.passivos.map((p) => `${p.valor}${p.revelado ? '' : ' (não revelado)'}`).join(', ') : 'nenhum'}.`)));

  if (r.nomeacoes?.length) {
    const cargos = Object.keys(CARGOS);
    partes.push(tabela('Nomeações por ano (R-6.10)', ['Ano', ...cargos.map((c) => CARGOS[c])], r.nomeacoes.map((n) => [
      `Ano ${n.ano}`, ...cargos.map((c) => `${FORMAS_NOMEACAO[n.cargos[c]] ?? n.cargos[c] ?? '—'}${c === 'operacional' && n.blocoCedido ? ' (cedido à Câmara)' : ''}`)])));
  }
  if (r.crises.length) {
    partes.push(tabela('Crises do mandato', ['Ano', 'Crise', 'Resposta', 'Tema no ano seguinte (R-8.6)'], r.crises.map((c) => [
      `Ano ${c.ano}`, `${nomeCrise(catalogo, c.crise)}${c.vetada ? ` (vetou "${nomeCrise(catalogo, c.vetada)}")` : ''}`,
      catalogo.crises.find((x) => x.id === c.crise)?.respostas.find((x) => x.id === c.resposta)?.texto ?? c.resposta ?? '—',
      c.atencao === true ? 'atendido' : c.atencao === false ? 'ignorado' : '—'])));
  }
  if (r.programas.length) {
    partes.push(tabela('Programas: previsto, declarado e realizado', ['Programa', 'Prev.', 'Decl.', 'Real.', 'Situação'], r.programas.map((p) => [
      `Ano ${p.ano}: ${nomeCarta(catalogo, p.carta)}`, p.entregasPrevistas, p.entregasDeclaradas ?? '—', p.entregasRealizadas,
      [p.entregasDeclaradas > p.entregasRealizadas ? 'declarou a mais' : null, p.auditado ? 'auditado' : null, p.sancionado ? 'sancionado' : null].filter(Boolean).join(', ') || '—'])));
  }
  if (r.explicacoesDosBots.length) {
    partes.push(h('details', {}, h('summary', {}, `Por que os bots decidiram assim (${r.explicacoesDosBots.length} decisões)`),
      h('ol', {}, r.explicacoesDosBots.map((e) => h('li', {}, `Ano ${e.ano}, ${ETAPAS[e.etapa] ?? e.etapa}, ${PAPEIS_CURTOS[e.papel]}: ${e.frase}`)))));
  }
  partes.push(h('p', { class: 'ajuda' }, `Para o debriefing: ${TIPOS_RISCO.gaming} infla o indicador sem melhorar o valor real; transparência só vira controle quando alguém usa a informação; controle demais encarece a gestão; cargo por patronagem compra apoio hoje e cobra em capacidade amanhã.`));
  return h('section', { class: 'painel', 'aria-labelledby': 'tit-relatorio' }, partes);
}
