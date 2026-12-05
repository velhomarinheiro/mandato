import test from 'node:test';
import assert from 'node:assert/strict';
import { julgamentoCoerente } from '../../src/engine/apuracao.js';
import { partidaEm, resolver, comAjuste } from '../helpers/fixtures.js';

/** Partida na F5/resposta do ano 1; resolver esta etapa dispara a apuração (entrada na F6). */
// Fiscal alto para que uma crise fiscal no ano 1 não encerre a partida antes do ponto testado.
const folga = { ajuste: (x) => { x.trilhas.fiscal = 9; } };
const antesDaApuracao = (ajuste) => comAjuste(partidaEm('F5', 'resposta', folga), ajuste ?? (() => {}));

// ---------- R-9.1 ----------

test('R-9.1 os efeitos de valor que vencem no ano entram no valor real na apuração', () => {
  const e = resolver(antesDaApuracao((x) => {
    x.oculto.efeitosPendentes = [
      { anoAplicacao: 1, area: 'mobilidade', delta: 2, origem: 'teste' },
      { anoAplicacao: 2, area: 'saude', delta: 3, origem: 'futuro' },
    ];
  }));
  assert.equal(e.fase, 'F6');
  assert.equal(e.trilhas.valor.mobilidade, 5);
  assert.equal(e.trilhas.valor.saude, 4);
  assert.deepEqual(e.oculto.efeitosPendentes.map((x) => x.origem), ['futuro']);
});

test('R-9.1 os indicadores são recalculados com a margem do ano', () => {
  for (let i = 0; i < 40; i++) {
    const e = resolver(comAjuste(partidaEm('F5', 'resposta', { ...folga, semente: `ind-${i}` }), (x) => { x.anoCorrente.margem = 1; }));
    for (const area of ['saude', 'educacao', 'mobilidade']) {
      assert.ok(Math.abs(e.indicadores[area] - e.trilhas.valor[area]) <= 1);
    }
  }
});

test('R-3.4 e R-9.1 gaming não detectado infla o indicador sem mudar o valor real', () => {
  const e = resolver(antesDaApuracao((x) => {
    x.anoCorrente.margem = 1;
    x.oculto.perfis.saude = 'maniaco_racional';
    x.metas.saude = 'ranking_publico';
    x.oculto.riscos.push({ id: 'gam-saude-a1', tipo: 'gaming', area: 'saude', ano: 1, detectado: false });
  }));
  assert.ok(e.indicadores.saude >= e.trilhas.valor.saude + 1, `${e.indicadores.saude} vs ${e.trilhas.valor.saude}`);
});

test('R-3.4 gaming detectado não infla o indicador', () => {
  for (let i = 0; i < 20; i++) {
    const e = resolver(comAjuste(partidaEm('F5', 'resposta', { ...folga, semente: `gd-${i}` }), (x) => {
      x.anoCorrente.margem = 1;
      x.oculto.perfis.saude = 'maniaco_racional';
      x.metas.saude = 'ranking_publico';
      x.oculto.riscos.push({ id: 'gam-saude-a1', tipo: 'gaming', area: 'saude', ano: 1, detectado: true });
    }));
    assert.ok(e.indicadores.saude <= e.trilhas.valor.saude + 1);
  }
});

test('R-9.1 o Relatório Anual respeita a neblina: valor real só para o árbitro', () => {
  const e = resolver(antesDaApuracao());
  const publico = e.log.find((x) => x.tipo === 'relatorio_anual');
  assert.deepEqual(publico.visivel, ['todos']);
  assert.equal(publico.dados.trilhas.risco_integridade, undefined);
  assert.equal(publico.dados.valor, undefined);
  assert.deepEqual(e.log.find((x) => x.tipo === 'relatorio_anual_controle').visivel, ['CTL']);
  assert.deepEqual(e.log.find((x) => x.tipo === 'relatorio_anual_arbitro').visivel, ['ARB']);
});

// ---------- R-9.2 ----------

test('R-9.2 julgamento coerente: rejeitar com achado sancionado ou aprovar sem achado', () => {
  const sancionado = [{ sancionadaPor: ['CTL'] }];
  const brando = [{ sancionadaPor: [] }];
  assert.equal(julgamentoCoerente('aprovar', []), true);
  assert.equal(julgamentoCoerente('rejeitar', sancionado), true);
  assert.equal(julgamentoCoerente('rejeitar', []), false);
  assert.equal(julgamentoCoerente('rejeitar', brando), false);
  assert.equal(julgamentoCoerente('aprovar', brando), false);
  assert.equal(julgamentoCoerente('aprovar', sancionado), false);
});

test('R-9.2 rejeitar as contas tira 1 de legitimidade; o LEG pontua ou perde conforme a coerência', () => {
  const e0 = partidaEm('F6', 'julgamento', folga);
  const aprovou = resolver(e0, { LEG: { contas: 'aprovar' } });
  const rejeitou = resolver(e0, { LEG: { contas: 'rejeitar' } });
  assert.equal(rejeitou.trilhas.legitimidade, aprovou.trilhas.legitimidade - 1);
  assert.equal(aprovou.placar.LEG.julgamentos_coerentes, 1);
  assert.equal(rejeitou.placar.LEG.julgamentos_incoerentes, 1);
  assert.equal(aprovou.ano, 2);
  assert.throws(() => resolver(e0, { LEG: { contas: 'talvez' } }), /julgamento inválido/);
});

test('R-9.3 derrota coletiva é verificada ao fim de cada etapa', () => {
  const zerado = resolver(antesDaApuracao((x) => { x.trilhas.legitimidade = 0; }));
  assert.equal(zerado.status, 'derrota_coletiva');
  assert.equal(zerado.fase, 'F5');
});

// ---------- R-9.6 ----------

test('R-9.6 a poupança do ano recupera Saúde Fiscal: +1 a cada N de reserva depositada e sobras', async () => {
  const { recuperacaoFiscal } = await import('../../src/engine/apuracao.js');
  const ambas = { conta_reserva: true, conta_sobra: true, divisor: 2 };
  assert.equal(recuperacaoFiscal({ reserva: 1, sobra: 2 }, ambas), 1);
  assert.equal(recuperacaoFiscal({ reserva: 2, sobra: 2 }, ambas), 2);
  assert.equal(recuperacaoFiscal({ reserva: 1, sobra: 0 }, ambas), 0);
  assert.equal(recuperacaoFiscal({ reserva: 3, sobra: 5 }, { ...ambas, conta_sobra: false }), 1);
  assert.equal(recuperacaoFiscal({ reserva: 3, sobra: 5 }, { ...ambas, conta_reserva: false }), 2);
  assert.equal(recuperacaoFiscal({ reserva: 9, sobra: 9 }, undefined), 0);
});

test('R-9.6 a recuperação fiscal entra na apuração e é pública', () => {
  const e = resolver(antesDaApuracao((x) => {
    x.trilhas.fiscal = 5;
    x.anoCorrente.orcamento.aprovado.reserva = 2;
    x.anoCorrente.orcamento.saldo = { saude: 1, educacao: 0, mobilidade: 1, transparencia: 0, medicao: 0, reserva: 0 };
    x.anoCorrente.crise.id = 'falha-algoritmica'; // resposta sem efeito fiscal
  }));
  const ev = e.log.find((x) => x.tipo === 'recuperacao_fiscal');
  // Cenário padrão: +1 a cada 3 (reserva 2 + sobras 2 = 4 → +1)
  assert.deepEqual(ev.dados, { reserva: 2, sobra: 2, ganho: 1 });
  assert.deepEqual(ev.visivel, ['todos']);
  assert.equal(e.trilhas.fiscal, 6);
});
