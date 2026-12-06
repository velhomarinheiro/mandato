import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { resolverEtapa, etapaAtual } from '../../src/engine/fases.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { acoesLegais } from '../../src/engine/acoes.js';
import { reconstruirPartida } from '../../src/engine/reconstruir.js';
import { PERFIS, BOTS, decidirBot, decidirEtapa } from '../../src/bots/index.js';
import { combinacoesDePerfis, jogarPartida } from '../../src/simulacao/simulador.js';
import { DADOS, comAjuste } from '../helpers/fixtures.js';

const PAPEIS = ['EXE', 'LEG', 'CTL', 'SOC', 'PAR'];
const COMBOS = combinacoesDePerfis(PAPEIS);

/** Verifica que cada escolha do bot sai do menu do motor. */
function conferirEscolha(papel, menu, decisao) {
  const ids = (xs) => new Set(xs.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
  switch (`${menu.etapa}:${papel}`) {
    case 'execucao:EXE': {
      const legais = ids(menu.cartas.map((c) => c.id));
      for (const p of decisao.programas) assert.ok(legais.has(p.carta), `carta fora do menu: ${p.carta}`);
      for (const r of Object.values(decisao.metas)) assert.ok(menu.regimes.includes(r));
      break;
    }
    case 'execucao:SOC': assert.ok(decisao.adesoes.length <= menu.maximo); decisao.adesoes.forEach((id) => assert.ok(menu.adesoes.includes(id))); break;
    case 'execucao:PAR': assert.ok(decisao.precoBaixo.length <= menu.maximo); decisao.precoBaixo.forEach((id) => assert.ok(menu.precoBaixo.includes(id))); break;
    case 'deliberacao:LEG': assert.ok(menu.opcoes.includes(decisao.opcao)); break;
    case 'acoes:CTL': {
      const legais = ids(menu.alvos);
      assert.ok(decisao.auditorias.length <= menu.maximo);
      decisao.auditorias.forEach((a) => assert.ok(legais.has(JSON.stringify(a))));
      break;
    }
    case 'acoes:SOC':
      assert.ok(decisao.pedidos.length + decisao.denuncias.length <= menu.maximo);
      [...decisao.pedidos, ...decisao.denuncias].forEach((id) => assert.ok(menu.programas.includes(id)));
      break;
    case 'resposta:EXE': case 'resposta:LEG': case 'resposta:CTL': case 'resposta:SOC': case 'resposta:PAR':
      assert.ok(menu.respostas.includes(decisao.resposta)); break;
    case 'julgamento:LEG': assert.ok(menu.opcoes.includes(decisao.contas)); break;
    default: break;
  }
}

test('R-11.1 bots só escolhem ações do menu e nunca produzem decisão ilegal (todas as combinações de perfis)', () => {
  let etapas = 0;
  for (const [i, perfis] of COMBOS.entries()) {
    for (const s of [0, 1]) {
      let e = criarPartida(DADOS.cenario, `r111-${i}-${s}`, Object.fromEntries(PAPEIS.map((p) => [p, { controle: 'bot', perfilBot: perfis[p] }])));
      while (e.status === 'em_andamento') {
        for (const papel of etapaAtual(e, DADOS).papeis) {
          if (!perfis[papel]) continue;
          const visao = visaoDoPapel(e, papel, { incluirLog: false });
          const menu = acoesLegais(visao, DADOS);
          if (!menu) continue;
          conferirEscolha(papel, menu, BOTS[papel](visao, menu, DADOS, perfis[papel]).decisao);
        }
        const { decisoes, explicacoes } = decidirEtapa(e, DADOS, perfis);
        e = resolverEtapa(e, DADOS, decisoes, explicacoes).estado; // o motor lança erro em decisão ilegal
        etapas++;
      }
    }
  }
  assert.ok(etapas > 500);
});

test('R-11.2 cada papel tem dois perfis e os perfis se comportam de forma diferente', () => {
  for (const p of PAPEIS) assert.equal(PERFIS[p].length, 2, p);
  // Mesma semente, perfis trocados: as decisões registradas de cada papel diferem em algum momento.
  const [a, b] = [COMBOS[0], COMBOS[COMBOS.length - 1]];
  const decisoesDe = (estado, papel) => JSON.stringify(estado.log.filter((ev) => ev.tipo === 'etapa_resolvida').map((ev) => ev.dados.decisoes[papel] ?? null));
  for (const p of PAPEIS) {
    let difere = false;
    for (let s = 0; s < 6 && !difere; s++) {
      const ea = jogarPartida(DADOS, `r112-${s}`, a);
      const eb = jogarPartida(DADOS, `r112-${s}`, b);
      difere = decisoesDe(ea, p) !== decisoesDe(eb, p);
    }
    assert.ok(difere, `perfis de ${p} não se distinguem`);
  }
});

test('R-11.2 perfil desconhecido é recusado', () => {
  const e = criarPartida(DADOS.cenario, 'x', { EXE: { controle: 'bot' }, LEG: { controle: 'bot' }, CTL: { controle: 'bot' }, SOC: { controle: 'bot' } });
  let f = e;
  while (!etapaAtual(f, DADOS).papeis.includes('EXE')) f = resolverEtapa(f, DADOS, {}).estado;
  assert.throws(() => decidirBot(visaoDoPapel(f, 'EXE'), DADOS, 'populista'), /perfil desconhecido/);
});

test('R-11.3 toda decisão de bot gera uma frase de explicação registrada no log', () => {
  for (const perfis of [COMBOS[0], COMBOS[13], COMBOS[31]]) {
    const e = jogarPartida(DADOS, 'r113', perfis);
    const resolvidas = e.log.filter((ev) => ev.tipo === 'etapa_resolvida');
    const frases = e.log.filter((ev) => ev.tipo === 'explicacao_bot');
    let decisoesDeBot = 0;
    for (const ev of resolvidas) {
      for (const papel of Object.keys(ev.dados.decisoes)) {
        decisoesDeBot++;
        const frase = ev.dados.explicacoes[papel];
        assert.equal(typeof frase, 'string');
        assert.ok(frase.length > 10 && /[.!]$/.test(frase), `frase ruim de ${papel}: ${frase}`);
        assert.doesNotMatch(frase, /undefined|NaN|\[object/);
      }
    }
    assert.ok(decisoesDeBot > 20);
    assert.equal(frases.length, decisoesDeBot);
    // A explicação só é visível ao próprio papel.
    for (const ev of frases) assert.deepEqual(ev.visivel, [ev.dados.papel]);
  }
});

test('R-11.4 bots decidem igual quando só o estado oculto muda', () => {
  const perfis = COMBOS[22];
  let e = criarPartida(DADOS.cenario, 'r114', Object.fromEntries(PAPEIS.map((p) => [p, { controle: 'bot', perfilBot: perfis[p] }])));
  let comparadas = 0;
  while (e.status === 'em_andamento') {
    const alterado = comAjuste(e, (x) => {
      x.oculto.confianca_civica = 10 - x.oculto.confianca_civica;
      x.oculto.perfis = Object.fromEntries(Object.keys(x.oculto.perfis).map((a) => [a, 'maniaco_racional']));
      x.oculto.passivos = x.oculto.passivos.map((p) => ({ ...p, valor: p.valor + 2 }));
      x.trilhas.valor = Object.fromEntries(Object.keys(x.trilhas.valor).map((a) => [a, 1]));
    });
    assert.deepEqual(decidirEtapa(alterado, DADOS, perfis), decidirEtapa(e, DADOS, perfis));
    comparadas++;
    const { decisoes, explicacoes } = decidirEtapa(e, DADOS, perfis);
    e = resolverEtapa(e, DADOS, decisoes, explicacoes).estado;
  }
  assert.ok(comparadas > 20);
});

test('Regra de ouro 2: mesma semente e mesmos perfis reproduzem a partida de bots', () => {
  const perfis = COMBOS[7];
  assert.deepEqual(jogarPartida(DADOS, 'det', perfis), jogarPartida(DADOS, 'det', perfis));
});

test('Regra de ouro 7: partida de bots é reconstruída do log, com as explicações', () => {
  for (const perfis of [COMBOS[3], COMBOS[28]]) {
    const original = jogarPartida(DADOS, 'rec-bots', perfis);
    assert.deepEqual(reconstruirPartida(DADOS, original.log), original);
  }
});

test('Bots só controlam os papéis listados: papel humano fica sem decisão', () => {
  let e = criarPartida(DADOS.cenario, 'misto', { EXE: { controle: 'humano' }, LEG: { controle: 'bot' }, CTL: { controle: 'bot' }, SOC: { controle: 'bot' } });
  while (!etapaAtual(e, DADOS).papeis.includes('EXE')) e = resolverEtapa(e, DADOS, {}).estado;
  const { decisoes, explicacoes } = decidirEtapa(e, DADOS, { LEG: 'fiscalizador', CTL: 'orientador', SOC: 'combativa' });
  assert.equal(decisoes.EXE, undefined);
  assert.equal(explicacoes.EXE, undefined);
  assert.ok(decisoes.SOC);
});

/** Visão do EXE na etapa pedida do ano 2, com um tema em evidência no Boletim (R-8.6). */
function visaoComTema(etapa, foco) {
  let e = criarPartida(DADOS.cenario, 'tema-bot', { EXE: { controle: 'bot' }, LEG: { controle: 'bot' }, CTL: { controle: 'bot' }, SOC: { controle: 'bot' } });
  e = comAjuste(e, (x) => { x.trilhas.fiscal = 8; });
  for (let n = 0; !(e.fase === 'F2' && e.etapa === 'proposta'); n++) e = resolverEtapa(e, DADOS, {}).estado;
  e = comAjuste(e, (x) => { x.anoCorrente.boletim = { ...x.anoCorrente.boletim, temaEmEvidencia: { crise: 'crise-fiscal', foco } }; });
  if (etapa === 'execucao') e = resolverEtapa(resolverEtapa(e, DADOS, { EXE: { proposta: { saude: 3, educacao: 3, mobilidade: 3, transparencia: 2, medicao: 0, reserva: e.recursos.EXE.orcamento - 11 } } }).estado, DADOS, {}).estado;
  return visaoDoPapel(e, 'EXE', { incluirLog: false });
}

for (const perfil of PERFIS.EXE) {
  test(`R-8.6 bot do EXE (${perfil}) atende ao tema em evidência e explica por quê`, () => {
    for (const [acao, conferir] of [
      ['reserva_fiscal', (d) => d.proposta.reserva >= 1],
      ['medicao', (d) => d.proposta.medicao >= 1],
      ['publicacao_acessivel', (d) => d.proposta.transparencia >= 2],
    ]) {
      const v = visaoComTema('proposta', [{ acao }]);
      const r = decidirBot(v, DADOS, perfil);
      assert.ok(conferir(r.decisao), `${perfil} não atendeu ${acao}: ${JSON.stringify(r.decisao.proposta)}`);
      assert.match(r.explicacao, /tema em evidência/);
    }
    const v = visaoComTema('execucao', [{ area: 'mobilidade' }]);
    const r = decidirBot(v, DADOS, perfil);
    assert.ok(r.decisao.programas.some((p) => DADOS.cartas.find((c) => c.id === p.carta).area === 'mobilidade'), `${perfil}: ${JSON.stringify(r.decisao.programas)}`);
    const v2 = visaoComTema('execucao', [{ acao: 'publicacao_acessivel' }]);
    const r2 = decidirBot(v2, DADOS, perfil);
    assert.ok(r2.decisao.programas.filter((p) => p.publicacao === 'acessivel').length >= 2, `${perfil}: ${JSON.stringify(r2.decisao.programas)}`);
  });
}

/** Estado no ano 1, na etapa pedida, com ajustes (A1: nomeações e cessão do bloco, R-6.10). */
function estadoEm(fase, etapa, ajuste = () => {}) {
  let e = criarPartida(DADOS.cenario, 'nomeia-bot', { EXE: { controle: 'bot' }, LEG: { controle: 'bot' }, CTL: { controle: 'bot' }, SOC: { controle: 'bot' } });
  e = comAjuste(e, (x) => { x.trilhas.fiscal = 8; ajuste(x); });
  for (let n = 0; !(e.fase === fase && e.etapa === etapa); n++) e = resolverEtapa(e, DADOS, {}).estado;
  return e;
}

test('R-6.10 bot do EXE prudente nomeia todos os cargos por mérito e explica', () => {
  const r = decidirBot(visaoDoPapel(estadoEm('F3', 'execucao'), 'EXE', { incluirLog: false }), DADOS, 'prudente');
  assert.deepEqual(r.decisao.nomeacoes, { saude: 'merito', educacao: 'merito', mobilidade: 'merito', operacional: 'merito' });
  assert.match(r.explicacao, /mérito/);
});

test('R-6.10 bot do EXE resultadista põe aliados no bloco e nos cargos técnicos de áreas sem programa', () => {
  const v = visaoDoPapel(estadoEm('F3', 'execucao', (x) => { x.trilhas.transp_fato = 2; }), 'EXE', { incluirLog: false });
  const r = decidirBot(v, DADOS, 'resultadista');
  const comPrograma = new Set(r.decisao.programas.map((p) => DADOS.cartas.find((c) => c.id === p.carta).area).filter(Boolean));
  assert.equal(r.decisao.nomeacoes.operacional, 'patronagem');
  for (const a of ['saude', 'educacao', 'mobilidade']) {
    assert.equal(r.decisao.nomeacoes[a], comPrograma.has(a) ? 'merito' : 'patronagem', a);
  }
  assert.match(r.explicacao, /bloco operacional para aliados/);
  // Com transparência alta (R-6.10.6), os cargos técnicos voltam ao mérito.
  const v2 = visaoDoPapel(estadoEm('F3', 'execucao', (x) => { x.trilhas.transp_fato = 7; }), 'EXE', { incluirLog: false });
  const r2 = decidirBot(v2, DADOS, 'resultadista');
  assert.deepEqual(['saude', 'educacao', 'mobilidade'].map((a) => r2.decisao.nomeacoes[a]), ['merito', 'merito', 'merito']);
  assert.match(r2.explicacao, /transparência alta/);
});

test('R-6.10.5 cessão do bloco: o resultadista oferece com legitimidade baixa; o fisiológico aceita e o fiscalizador recusa', () => {
  const baixa = estadoEm('F2', 'proposta', (x) => { x.trilhas.legitimidade = 4; });
  const oferta = decidirBot(visaoDoPapel(baixa, 'EXE', { incluirLog: false }), DADOS, 'resultadista');
  assert.equal(oferta.decisao.cederBloco, true);
  assert.match(oferta.explicacao, /bloco de cargos operacionais/);
  assert.equal(decidirBot(visaoDoPapel(baixa, 'EXE', { incluirLog: false }), DADOS, 'prudente').decisao.cederBloco, undefined);
  const alta = estadoEm('F2', 'proposta', (x) => { x.trilhas.legitimidade = 7; });
  assert.equal(decidirBot(visaoDoPapel(alta, 'EXE', { incluirLog: false }), DADOS, 'resultadista').decisao.cederBloco, undefined);

  let e = resolverEtapa(baixa, DADOS, { EXE: oferta.decisao }).estado;
  for (let n = 0; e.etapa !== 'deliberacao'; n++) e = resolverEtapa(e, DADOS, {}).estado;
  const vLeg = visaoDoPapel(e, 'LEG', { incluirLog: false });
  const fis = decidirBot(vLeg, DADOS, 'fisiologico');
  assert.equal(fis.decisao.aceitarBloco, true);
  assert.match(fis.explicacao, /Aceitei o bloco/);
  const fisc = decidirBot(vLeg, DADOS, 'fiscalizador');
  assert.equal(fisc.decisao.aceitarBloco, undefined);
  assert.match(fisc.explicacao, /Recusei o bloco/);

  // Com o bloco cedido, o EXE não decide sobre ele, e a decisão é legal.
  e = resolverEtapa(e, DADOS, { LEG: fis.decisao }).estado;
  for (let n = 0; e.etapa !== 'execucao'; n++) e = resolverEtapa(e, DADOS, {}).estado;
  const r = decidirBot(visaoDoPapel(e, 'EXE', { incluirLog: false }), DADOS, 'resultadista');
  assert.equal(r.decisao.nomeacoes.operacional, undefined);
  assert.doesNotThrow(() => resolverEtapa(e, DADOS, { EXE: r.decisao }));
});

test('R-6.10.7 bot do CTL rigoroso audita as nomeações quando um indicador de área despenca', () => {
  const e = estadoEm('F4', 'acoes', (x) => { x.indicadores.mobilidade = 2; });
  const rig = decidirBot(visaoDoPapel(e, 'CTL', { incluirLog: false }), DADOS, 'rigoroso');
  assert.ok(rig.decisao.auditorias.some((a) => a.tipo === 'nomeacoes'), JSON.stringify(rig.decisao.auditorias));
  assert.match(rig.explicacao, /nomeações do ano/);
  const ori = decidirBot(visaoDoPapel(e, 'CTL', { incluirLog: false }), DADOS, 'orientador');
  assert.ok(!ori.decisao.auditorias.some((a) => a.tipo === 'nomeacoes'), 'o orientador não audita nomeações sem patronagem sabida');
});
