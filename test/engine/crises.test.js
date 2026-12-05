import test from 'node:test';
import assert from 'node:assert/strict';
import { pesoDaCrise, contadoresDoTabuleiro, prevencaoAtiva } from '../../src/engine/crises.js';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { DADOS, cenario, PAPEIS_BASICOS, partidaEm, resolver, irAte, comAjuste } from '../helpers/fixtures.js';

const crise = (id) => DADOS.crises.find((c) => c.id === id);

/** Partida na F5/sorteio do ano 1, com ajuste opcional do estado nesse ponto. */
function emSorteio(ajuste) {
  const e = partidaEm('F5', 'sorteio');
  return ajuste ? comAjuste(e, ajuste) : e;
}

/** Força a crise `id` pelo veto do árbitro e chega à etapa de resposta. */
function comCrise(id, ajuste, decisoes = {}) {
  return resolver(emSorteio(ajuste), { ARB: { substituta: id }, ...decisoes });
}

// ---------- R-8.1 ----------

test('R-8.1 o catálogo é público: cada crise tem área testada, efeito e respostas possíveis', () => {
  for (const c of DADOS.crises) {
    assert.ok(c.area_testada && c.papel_atingido && c.respostas.length >= 2, c.id);
    assert.ok(c.respostas.some((r) => r.id === c.resposta_padrao), c.id);
  }
});

// ---------- R-8.2 ----------

test('R-8.2 o peso é o peso base vezes os modificadores cujas condições valem', () => {
  const base = contadoresDoTabuleiro(criarPartida(cenario, 's', PAPEIS_BASICOS));
  assert.equal(pesoDaCrise(crise('escandalo-contrato'), base), 1);
  assert.equal(pesoDaCrise(crise('escandalo-contrato'), { ...base, risco_integridade: 6 }), 2);
  assert.equal(pesoDaCrise(crise('escandalo-contrato'), { ...base, risco_integridade: 7, transp_fato: 6 }), 1);
  assert.equal(pesoDaCrise(crise('crise-fiscal'), { ...base, fiscal: 3, passivos_ocultos: 2 }), 6);
  assert.equal(pesoDaCrise(crise('tokenismo-descoberto'), { ...base, audiencias_ignoradas: 1 }), 3);
});

test('R-8.2 os contadores derivados refletem o tabuleiro', () => {
  const e = comAjuste(criarPartida(cenario, 's', PAPEIS_BASICOS), (x) => {
    x.metas = { saude: 'ranking_publico', educacao: 'metas_com_punicao', mobilidade: 'metas_internas' };
    x.oculto.passivos[0].revelado = true;
    x.mandato.audienciasIgnoradas = 2;
  });
  const c = contadoresDoTabuleiro(e);
  assert.equal(c.regime_punitivo_ou_ranking, 2);
  assert.equal(c.passivos_ocultos, 1);
  assert.equal(c.audiencias_ignoradas, 2);
});

test('R-8.2 a crise é sorteada ao entrar na F5 e nunca se repete no mandato', () => {
  for (let i = 0; i < 30; i++) {
    let e = criarPartida(cenario, `rep-${i}`, PAPEIS_BASICOS);
    while (e.status === 'em_andamento') e = avancarFase(e, DADOS).estado;
    assert.equal(new Set(e.crisesOcorridas).size, e.crisesOcorridas.length);
    assert.ok(e.crisesOcorridas.length >= 1);
  }
  const e = partidaEm('F5', 'sorteio');
  assert.ok(DADOS.crises.some((c) => c.id === e.anoCorrente.crise.id));
  assert.ok(e.log.some((x) => x.tipo === 'crise_sorteada' && x.visivel[0] === 'todos'));
});

test('R-8.2 o sorteio segue os pesos: crises de peso 2 saem cerca do dobro das de peso 1', () => {
  const contagem = {};
  const n = 1200;
  for (let i = 0; i < n; i++) {
    const e = partidaEm('F5', 'sorteio', { semente: `peso-${i}` });
    contagem[e.anoCorrente.crise.sorteada] = (contagem[e.anoCorrente.crise.sorteada] ?? 0) + 1;
  }
  const enchente = contagem['enchente-zona-norte'] ?? 0;
  const algoritmo = contagem['falha-algoritmica'] ?? 0;
  assert.ok(enchente > algoritmo * 1.5, `enchente ${enchente}, falha ${algoritmo}`);
});

test('R-8.2 o árbitro pode vetar a crise sorteada e escolher outra do catálogo', () => {
  const e0 = emSorteio();
  const outra = DADOS.crises.find((c) => c.id !== e0.anoCorrente.crise.id).id;
  const e = resolver(e0, { ARB: { substituta: outra } });
  assert.equal(e.anoCorrente.crise.id, outra);
  assert.equal(e.anoCorrente.crise.vetada, true);
  assert.deepEqual(e.crisesOcorridas, [outra]);
  assert.throws(() => resolver(e0, { ARB: { substituta: 'meteoro' } }), /crise desconhecida/);
  const jaOcorrida = comAjuste(e0, (x) => { x.crisesOcorridas.push(outra); });
  assert.throws(() => resolver(jaOcorrida, { ARB: { substituta: outra } }), /já ocorrida/);
});

// ---------- R-8.3 ----------

test('R-8.3 reserva fiscal de 2 ou mais reduz em 1 a perda fiscal da crise fiscal', () => {
  const ajusteBase = (x) => {
    x.trilhas.fiscal = 8;
    x.oculto.passivos = [{ id: 'passivo-1', valor: 3, revelado: false }];
  };
  const sem = comCrise('crise-fiscal', ajusteBase);
  const com = comCrise('crise-fiscal', (x) => { ajusteBase(x); x.recursos.EXE.reserva = 2; });
  assert.equal(sem.trilhas.fiscal, 5);
  assert.equal(com.trilhas.fiscal, 6);
  assert.equal(prevencaoAtiva(com, crise('crise-fiscal')), true);
});

test('R-8.3 o plano de contingência anula a perda fiscal da resposta à enchente', () => {
  const comPlano = (x) => {
    x.programas.push({ id: 'a1-transversal-plano-contingencia', ano: 1, carta: 'transversal-plano-contingencia' });
    x.recursos.EXE.reserva = 3;
  };
  const e0 = comCrise('enchente-zona-norte', comPlano);
  // Resolver a resposta também dispara a apuração; desconta-se a recuperação fiscal (R-9.6).
  const ganho = (x) => x.log.find((ev) => ev.tipo === 'recuperacao_fiscal' && ev.ano === x.ano)?.dados.ganho ?? 0;
  const e = resolver(e0, { EXE: { resposta: 'alocar-recursos' } });
  assert.equal(e.trilhas.fiscal - ganho(e), e0.trilhas.fiscal);
  const s0 = comCrise('enchente-zona-norte', (x) => { x.recursos.EXE.reserva = 3; });
  const s = resolver(s0, { EXE: { resposta: 'alocar-recursos' } });
  assert.equal(s.trilhas.fiscal - ganho(s), s0.trilhas.fiscal - 1);
});

test('R-8.3 o programa de integridade reduz a saliência do escândalo', () => {
  const forte = (x) => { x.trilhas.transp_fato = 10; x.mandato.houveSancao = true; };
  const sem = comCrise('escandalo-contrato', forte);
  const com = comCrise('escandalo-contrato', (x) => {
    forte(x);
    x.programas.push({ id: 'a1-transversal-programa-integridade', ano: 1, carta: 'transversal-programa-integridade' });
  });
  // sem prevenção: ⌊3 × 1 × 0,9 × 1⌋ = 2; com: ⌊3 × 1 × 0,6 × 1⌋ = 1
  assert.equal(sem.anoCorrente.crise.impactoRevelacao, 2);
  assert.equal(com.anoCorrente.crise.impactoRevelacao, 1);
});

// ---------- R-8.4 ----------

test('R-8.4 o papel atingido escolhe a resposta; sem resposta, aplica-se a pior opção', () => {
  const e0 = comCrise('cinismo-greve');
  assert.equal(e0.etapa, 'resposta');
  const padrao = resolver(e0);
  assert.equal(padrao.anoCorrente.crise.resposta, 'cortar-ponto');
  assert.equal(padrao.anoCorrente.crise.padrao, true);
  const negociar = resolver(e0, { EXE: { resposta: 'negociar' } });
  assert.equal(negociar.anoCorrente.crise.resposta, 'negociar');
  assert.equal(negociar.fase, 'F6');
});

test('R-8.4 só o papel atingido responde; respostas inválidas ou sem recursos são recusadas', () => {
  const soc = comCrise('retrocesso-lei-acesso');
  assert.throws(() => resolver(soc, { EXE: { resposta: 'aceitar' } }), /EXE não decide/);
  assert.doesNotThrow(() => resolver(soc, { SOC: { resposta: 'mobilizar-contra' } }));
  const e0 = comCrise('escandalo-contrato', (x) => { x.recursos.EXE.capital_politico = 0; });
  assert.throws(() => resolver(e0, { EXE: { resposta: 'afastar-e-apurar' } }), /recursos insuficientes/);
  assert.throws(() => resolver(e0, { EXE: { resposta: 'fugir' } }), /resposta inválida/);
});

test('R-8.4 a SOC pode mobilizar para ampliar o alcance de uma crise com revelação', () => {
  const ajuste = (x) => { x.trilhas.transp_fato = 7; x.mandato.houveSancao = true; };
  const sem = comCrise('escandalo-contrato', ajuste);
  const com = comCrise('escandalo-contrato', ajuste, { SOC: { mobilizar: true } });
  // ⌊3 × 0,7 × 0,9 × 1⌋ = 1 ; ⌊3 × 1 × 0,9 × 1⌋ = 2
  assert.equal(sem.anoCorrente.crise.impactoRevelacao, 1);
  assert.equal(com.anoCorrente.crise.impactoRevelacao, 2);
});

// ---------- R-8.5 ----------

test('R-8.5 custo em orçamento após a execução sai da reserva e, se faltar, do orçamento do ano seguinte', () => {
  let e = resolver(comCrise('enchente-zona-norte', (x) => { x.recursos.EXE.reserva = 1; }), { EXE: { resposta: 'alocar-recursos' } });
  assert.equal(e.recursos.EXE.reserva, 0);
  assert.equal(e.pendentes.dividaOrcamento, 2);
  const fiscal = e.trilhas.fiscal;
  e = irAte(e, { ano: 2, fase: 'F2', etapa: 'proposta' });
  assert.equal(e.recursos.EXE.orcamento, Math.max(4, 10 + (e.trilhas.fiscal - 5) - 2));
  assert.ok(fiscal >= 0);
  assert.equal(e.pendentes.dividaOrcamento, 0);
});

test('R-8.5 a dívida nunca leva o orçamento abaixo do mínimo de 4', () => {
  let e = resolver(comCrise('enchente-zona-norte', (x) => { x.trilhas.fiscal = 2; }), { EXE: { resposta: 'alocar-recursos' } });
  e = comAjuste(e, (x) => { x.pendentes.dividaOrcamento = 9; });
  e = irAte(e, { ano: 2, fase: 'F2', etapa: 'proposta' });
  assert.equal(e.recursos.EXE.orcamento, 4);
});

// ---------- efeitos especiais ----------

test('Crise: o financiador pode forçar ranking público em uma área no ano seguinte', () => {
  let e = resolver(comCrise('financiador-condiciona-ranking'), { EXE: { resposta: 'aceitar-ranking' } });
  e = irAte(e, { ano: 2, fase: 'F3', etapa: 'execucao' });
  assert.equal(e.anoCorrente.forcaRanking, true);
  assert.throws(() => resolver(e), /ranking público/);
  const depois = resolver(e, { EXE: { metas: { mobilidade: 'ranking_publico' } } });
  assert.equal(depois.metas.mobilidade, 'ranking_publico');
  assert.equal(depois.anoCorrente.forcaRanking, false);
});

test('Crise: gaming revelado remove o bônus de gaming do ano', () => {
  const ajuste = (x) => { x.oculto.riscos.push({ id: 'gam-saude-a1', tipo: 'gaming', area: 'saude', ano: 1, detectado: false }); };
  const e = comCrise('gaming-revelado', ajuste);
  assert.equal(e.oculto.riscos.find((r) => r.id === 'gam-saude-a1').detectado, true);
});

test('Crise: os efeitos de uma crise não aparecem com confiança cívica na visão dos papéis', () => {
  const e = resolver(comCrise('escandalo-contrato'));
  for (const papel of ['EXE', 'LEG', 'CTL', 'SOC']) {
    assert.ok(!JSON.stringify(visaoDoPapel(e, papel)).includes('confianca_civica'), papel);
  }
});
