import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { PARAMETROS } from '../../src/engine/parametros.js';
import { cenario, PAPEIS_BASICOS, PAPEIS_COM_PAR } from '../helpers/fixtures.js';

test('R-2.1 a partida começa no ano 1, fase F1, e dura 4 anos', () => {
  const e = criarPartida(cenario, 'semente', PAPEIS_BASICOS);
  assert.equal(e.ano, 1);
  assert.equal(e.fase, 'F1');
  assert.equal(e.status, 'em_andamento');
  assert.equal(cenario.anos, 4);
  assert.deepEqual(PARAMETROS.FASES, ['F1', 'F2', 'F3', 'F4', 'F5', 'F6']);
});

test('R-2.2 a semente fica registrada no estado e no primeiro evento do log', () => {
  const e = criarPartida(cenario, 'porto-01', PAPEIS_BASICOS);
  assert.equal(e.semente, 'porto-01');
  assert.equal(e.log[0].tipo, 'partida_criada');
  assert.equal(e.log[0].dados.semente, 'porto-01');
});

test('R-2.2 mesma semente gera a mesma partida inicial', () => {
  assert.deepEqual(
    criarPartida(cenario, 'igual', PAPEIS_BASICOS),
    criarPartida(cenario, 'igual', PAPEIS_BASICOS),
  );
});

test('R-2.2 sementes diferentes produzem sorteios diferentes', () => {
  const sorteios = new Set();
  for (let i = 0; i < 20; i++) {
    const e = criarPartida(cenario, `s-${i}`, PAPEIS_BASICOS);
    sorteios.add(JSON.stringify([e.oculto, e.indicadores]));
  }
  assert.ok(sorteios.size > 1);
});

test('R-2.3 os quatro papéis obrigatórios precisam estar presentes', () => {
  const { SOC, ...semSoc } = PAPEIS_BASICOS;
  assert.throws(() => criarPartida(cenario, 's', semSoc), /papel obrigatório ausente: SOC/);
});

test('R-2.3 PAR é opcional e só recebe recursos quando está em jogo', () => {
  const sem = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const com = criarPartida(cenario, 's', PAPEIS_COM_PAR);
  assert.equal(sem.papeis.PAR, undefined);
  assert.equal(sem.recursos.PAR, undefined);
  assert.equal(com.papeis.PAR.controle, 'bot');
  assert.deepEqual(com.recursos.PAR, { propostas: 2 });
});

test('R-2.3 papel desconhecido ou controle inválido é recusado', () => {
  assert.throws(() => criarPartida(cenario, 's', { ...PAPEIS_BASICOS, IMP: { controle: 'humano' } }), /papel desconhecido: IMP/);
  assert.throws(() => criarPartida(cenario, 's', { ...PAPEIS_BASICOS, EXE: { controle: 'ia' } }), /controle inválido/);
});

test('R-2.3 papéis podem ser dados como lista de códigos (todos humanos)', () => {
  const e = criarPartida(cenario, 's', ['EXE', 'LEG', 'CTL', 'SOC']);
  assert.deepEqual(e.papeis, PAPEIS_BASICOS);
});

test('R-2.4 as áreas são saude, educacao e mobilidade', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.deepEqual(Object.keys(e.trilhas.valor), ['saude', 'educacao', 'mobilidade']);
  assert.deepEqual(Object.keys(e.oculto.perfis), ['saude', 'educacao', 'mobilidade']);
  assert.deepEqual(Object.keys(e.indicadores), ['saude', 'educacao', 'mobilidade']);
});

test('R-2.5 as trilhas iniciais vêm do cenário', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.deepEqual(e.trilhas, cenario.trilhas_iniciais);
  assert.equal(e.cenarioId, 'porto-esperanca');
});

test('R-2.6 cada área recebe um perfil oculto válido', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  for (const perfil of Object.values(e.oculto.perfis)) {
    assert.ok(PARAMETROS.PERFIS_UNIDADE.includes(perfil), perfil);
  }
});

test('R-2.6 os perfis seguem aproximadamente as chances do cenário', () => {
  const contagem = { santo: 0, honesto: 0, gamer_reativo: 0, maniaco_racional: 0 };
  const n = 3000;
  for (let i = 0; i < n; i++) {
    const e = criarPartida(cenario, `dist-${i}`, PAPEIS_BASICOS);
    contagem[e.oculto.perfis.saude]++;
  }
  for (const [perfil, p] of Object.entries(cenario.perfis_unidade_chances)) {
    assert.ok(Math.abs(contagem[perfil] / n - p) < 0.03, `${perfil}: ${contagem[perfil] / n}`);
  }
});

test('R-2.6 o sorteio dos perfis é registrado no log só para o árbitro', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const ev = e.log.find((x) => x.tipo === 'perfis_sorteados');
  assert.deepEqual(ev.visivel, ['ARB']);
  assert.deepEqual(ev.dados, e.oculto.perfis);
});

test('R-2.7 há 2 passivos ocultos com valor inteiro entre 1 e 3', () => {
  for (let i = 0; i < 200; i++) {
    const e = criarPartida(cenario, `p-${i}`, PAPEIS_BASICOS);
    assert.equal(e.oculto.passivos.length, 2);
    for (const p of e.oculto.passivos) {
      assert.ok(Number.isInteger(p.valor) && p.valor >= 1 && p.valor <= 3);
      assert.equal(p.revelado, false);
    }
  }
});

test('R-2.7 os passivos ocultos não entram na Saúde Fiscal inicial', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.equal(e.trilhas.fiscal, cenario.trilhas_iniciais.fiscal);
});

test('R-3.2 a confiança cívica começa em 5 e fica oculta', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.equal(e.oculto.confianca_civica, 5);
});

test('R-3.3 os indicadores iniciais são o valor real com ruído de no máximo 2', () => {
  for (let i = 0; i < 200; i++) {
    const e = criarPartida(cenario, `i-${i}`, PAPEIS_BASICOS);
    for (const area of cenario.areas) {
      const obs = e.indicadores[area];
      assert.ok(Number.isInteger(obs) && obs >= 0 && obs <= 10);
      assert.ok(Math.abs(obs - e.trilhas.valor[area]) <= 2);
    }
  }
});

test('R-4 os recursos do ano 1 são calculados na criação', () => {
  const e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.deepEqual(e.recursos, {
    EXE: { orcamento: 10 + (cenario.trilhas_iniciais.fiscal - 5), limite_programas: 2, capital_politico: 3, reserva: 0 },
    LEG: { emendas: 3, cpi: 1 },
    CTL: { fichas_auditoria: 3 },
    SOC: { mobilizacao: 4 },
  });
});
