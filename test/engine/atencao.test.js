// R-8.6 Atenção pós-crise (alteração A2 da v1.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { focoAtendido, criseAvaliavel } from '../../src/engine/atencao.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { resolverEtapa } from '../../src/engine/fases.js';
import { PARAMETROS } from '../../src/engine/parametros.js';
import { DADOS, partidaEm, resolver, irAte, comAjuste } from '../helpers/fixtures.js';

const crise = (id) => DADOS.crises.find((c) => c.id === id);

/** Força a crise `id` no ano 1 (veto do árbitro) e chega à F6/julgamento do ano 1. */
function anoComCrise(id) {
  const e = resolver(partidaEm('F5', 'sorteio', { fiscal: 8 }), { ARB: { substituta: id } });
  return irAte(e, { ano: 1, fase: 'F6', etapa: 'julgamento' });
}

/** A partir do ano 1 com a crise, joga o ano 2 com as decisões dadas até a apuração (F6) do ano 2. */
function anoSeguinte(id, decisoes) {
  const e = anoComCrise(id);
  return irAte(e, { ano: 2, fase: 'F6', etapa: 'julgamento' }, (x) => decisoes(x) ?? {});
}

const legitimidadeAntesDaApuracao = (estado) => estado.log.find((ev) => ev.tipo === 'atencao_avaliada')?.dados;

test('R-8.6 o catálogo tem foco de atenção nas crises propostas, e duas crises sem foco', () => {
  assert.deepEqual(crise('crise-fiscal').foco_atencao, [{ acao: 'reserva_fiscal' }]);
  assert.deepEqual(crise('enchente-zona-norte').foco_atencao, [{ area: 'mobilidade' }, { carta: 'transversal-plano-contingencia' }]);
  assert.equal(crise('cinismo-greve').foco_atencao, undefined);
  assert.equal(crise('financiador-condiciona-ranking').foco_atencao, undefined);
});

test('R-8.6 cada tipo de foco é atendido pela decisão do ano', () => {
  const base = comAjuste(partidaEm('F6', 'julgamento', { fiscal: 8 }), (x) => {
    x.programas = [
      { id: 'a1-p1', ano: 1, carta: 'mobilidade-corredor-onibus', area: 'mobilidade', publicacao: 'acessivel' },
      { id: 'a1-p2', ano: 1, carta: 'transversal-plano-contingencia', area: null, publicacao: 'basica' },
      { id: 'a0-p3', ano: 0, carta: 'saude-equipes-familia', area: 'saude', publicacao: 'acessivel' },
    ];
    x.anoCorrente.orcamento.aprovado = { saude: 3, educacao: 2, mobilidade: 2, transparencia: 1, medicao: 0, reserva: 1 };
    x.anoCorrente.audiencia = { area: 'saude', atendida: true };
  });
  assert.equal(focoAtendido({ area: 'mobilidade' }, base, DADOS), true);
  assert.equal(focoAtendido({ area: 'saude' }, base, DADOS), false, 'programa de outro ano não conta');
  assert.equal(focoAtendido({ carta: 'transversal-plano-contingencia' }, base, DADOS), true);
  assert.equal(focoAtendido({ carta: 'transversal-programa-integridade' }, base, DADOS), false);
  assert.equal(focoAtendido({ acao: 'reserva_fiscal' }, base, DADOS), true);
  assert.equal(focoAtendido({ acao: 'medicao' }, base, DADOS), false);
  assert.equal(focoAtendido({ acao: 'publicacao_acessivel' }, base, DADOS), false, 'só 1 publicação acessível no ano');
  assert.equal(focoAtendido({ acao: 'audiencia_acolhida' }, base, DADOS), true);
  const duas = comAjuste(base, (x) => { x.programas[1].publicacao = 'acessivel'; });
  assert.equal(focoAtendido({ acao: 'publicacao_acessivel' }, duas, DADOS), true);
  const semAudiencia = comAjuste(base, (x) => { x.anoCorrente.audiencia = null; });
  assert.equal(focoAtendido({ acao: 'audiencia_acolhida' }, semAudiencia, DADOS), false);
});

test('R-8.6 o Boletim do ano seguinte anuncia o tema em evidência, para todos os papéis', () => {
  const e = irAte(anoComCrise('crise-fiscal'), { ano: 2, fase: 'F2', etapa: 'proposta' });
  const tema = e.anoCorrente.boletim.temaEmEvidencia;
  assert.deepEqual(tema, { crise: 'crise-fiscal', foco: [{ acao: 'reserva_fiscal' }] });
  for (const papel of ['EXE', 'LEG', 'CTL', 'SOC']) {
    assert.deepEqual(visaoDoPapel(e, papel).anoCorrente.boletim.temaEmEvidencia, tema);
  }
  // O Boletim não diz a recompensa: o parâmetro de legitimidade não vai na visão.
  assert.doesNotMatch(JSON.stringify(visaoDoPapel(e, 'EXE').anoCorrente.boletim), /legitimidade/);
});

test('R-8.6 atender ao foco no ano seguinte dá +1 de legitimidade', () => {
  const e = anoSeguinte('crise-fiscal', (x) => (x.etapa === 'proposta' && x.ano === 2
    ? { EXE: { proposta: { saude: 3, educacao: 3, mobilidade: 2, transparencia: 0, medicao: 0, reserva: x.recursos.EXE.orcamento - 8 } } }
    : {}));
  const av = legitimidadeAntesDaApuracao(e);
  assert.deepEqual({ crise: av.crise, atendido: av.atendido, delta: av.delta }, { crise: 'crise-fiscal', atendido: true, delta: PARAMETROS.LEGITIMIDADE_FOCO_ATENDIDO });
  assert.equal(PARAMETROS.LEGITIMIDADE_FOCO_ATENDIDO, 1);
});

test('R-8.6 ignorar o foco tira 1 de legitimidade', () => {
  const e = anoSeguinte('crise-fiscal', () => ({})); // proposta padrão: tudo nas áreas, nada em reserva
  const av = legitimidadeAntesDaApuracao(e);
  assert.deepEqual({ atendido: av.atendido, delta: av.delta }, { atendido: false, delta: -1 });
  // O efeito vale na trilha: compara com a mesma partida sem o foco.
  const semFoco = { ...DADOS, crises: DADOS.crises.map((c) => (c.id === 'crise-fiscal' ? { ...c, foco_atencao: undefined } : c)) };
  const e0 = partidaEm('F5', 'sorteio', { fiscal: 8 });
  let x = resolverEtapa(e0, DADOS, { ARB: { substituta: 'crise-fiscal' } }).estado;
  let y = resolverEtapa(e0, semFoco, { ARB: { substituta: 'crise-fiscal' } }).estado;
  for (let n = 0; !(x.ano === 2 && x.fase === 'F6'); n++) {
    x = resolverEtapa(x, DADOS, {}).estado;
    y = resolverEtapa(y, semFoco, {}).estado;
  }
  assert.equal(x.trilhas.legitimidade, Math.max(0, y.trilhas.legitimidade - 1));
});

test('R-8.6 crise sem foco não altera a legitimidade nem anuncia tema', () => {
  const e = anoSeguinte('cinismo-greve', () => ({}));
  assert.equal(legitimidadeAntesDaApuracao(e), undefined);
  assert.equal(e.anoCorrente.boletim.temaEmEvidencia ?? null, null);
});

test('R-8.6 crise no ano 4 não gera efeito de atenção (a eleição já pesa)', () => {
  assert.equal(PARAMETROS.ATENCAO_CRISE_NO_ANO_FINAL, false);
  assert.equal(criseAvaliavel(4, DADOS.cenario), false);
  assert.equal(criseAvaliavel(3, DADOS.cenario), true);
  const e = comAjuste(partidaEm('F5', 'sorteio', { fiscal: 8 }), (x) => { x.ano = 4; });
  const final = irAte(resolver(e, { ARB: { substituta: 'crise-fiscal' } }), { ano: 4, fase: 'F6', etapa: 'julgamento' });
  assert.deepEqual(final.mandato.focosAtencao, []);
});
