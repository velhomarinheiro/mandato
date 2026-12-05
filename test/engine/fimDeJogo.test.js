import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import {
  verificarDerrotaColetiva,
  encerrarMandato,
  avaliarCondicaoColetiva,
} from '../../src/engine/fimDeJogo.js';
import { cenario, DADOS, PAPEIS_BASICOS, comAjuste, congelar } from '../helpers/fixtures.js';

const base = () => criarPartida(cenario, 'fim', PAPEIS_BASICOS);

/** Estado parado na F6 do ano 4, pronto para encerrar. */
function noFimDoAno4(ajuste = () => {}) {
  return comAjuste(base(), (e) => {
    e.ano = 4;
    e.fase = 'F6';
    e.etapa = 'julgamento';
    // Por padrão, passivos já revelados, para isolar o que cada teste examina.
    e.oculto.passivos = e.oculto.passivos.map((p) => ({ ...p, revelado: true }));
    ajuste(e);
  });
}

// ---------- R-9.3 ----------

test('R-9.3 legitimidade 0 encerra a partida com derrota coletiva', () => {
  const e = verificarDerrotaColetiva(comAjuste(base(), (x) => { x.trilhas.legitimidade = 0; }));
  assert.equal(e.status, 'derrota_coletiva');
  assert.equal(e.resultado.motivo, 'derrota_coletiva');
  assert.deepEqual(e.resultado.trilhas, ['legitimidade']);
  assert.deepEqual(e.resultado.vencedores, []);
  assert.equal(e.log.at(-1).tipo, 'derrota_coletiva');
});

test('R-9.3 Saúde Fiscal 0 encerra a partida com derrota coletiva', () => {
  const e = verificarDerrotaColetiva(comAjuste(base(), (x) => { x.trilhas.fiscal = 0; }));
  assert.equal(e.status, 'derrota_coletiva');
  assert.deepEqual(e.resultado.trilhas, ['fiscal']);
});

test('R-9.3 sem trilha zerada a partida continua', () => {
  const e = verificarDerrotaColetiva(comAjuste(base(), (x) => { x.trilhas.capacidade = 0; }));
  assert.equal(e.status, 'em_andamento');
  assert.equal(e.resultado, null);
});

test('R-9.3 a derrota coletiva é verificada ao fim de qualquer fase', () => {
  const zerado = comAjuste(base(), (x) => { x.fase = 'F3'; x.etapa = 'execucao'; x.trilhas.legitimidade = 0; });
  const { estado } = avancarFase(zerado, DADOS);
  assert.equal(estado.status, 'derrota_coletiva');
  assert.throws(() => avancarFase(estado, DADOS), /partida não está em andamento/);
});

test('R-9.3 verificar derrota não altera o estado recebido', () => {
  const e = congelar(comAjuste(base(), (x) => { x.trilhas.fiscal = 0; }));
  verificarDerrotaColetiva(e);
  assert.equal(e.status, 'em_andamento');
});

// ---------- R-9.4 ----------

test('R-9.4 cada declaração a maior não detectada tira 1 de legitimidade', () => {
  const e = encerrarMandato(noFimDoAno4((x) => {
    x.trilhas.legitimidade = 7;
    x.oculto.riscos = [
      { id: 'r1', tipo: 'declaracao_a_maior', detectado: false },
      { id: 'r2', tipo: 'declaracao_a_maior', detectado: false },
      { id: 'r3', tipo: 'declaracao_a_maior', detectado: true },
    ];
  }), cenario);
  assert.equal(e.trilhas.legitimidade, 5);
  assert.ok(e.log.some((x) => x.tipo === 'riscos_revelados' && x.visivel[0] === 'todos'));
});

test('R-9.4 cada passivo oculto não revelado tira seu valor da Saúde Fiscal', () => {
  const e = encerrarMandato(noFimDoAno4((x) => {
    x.trilhas.fiscal = 8;
    x.oculto.passivos = [
      { id: 'passivo-1', valor: 2, revelado: false },
      { id: 'passivo-2', valor: 3, revelado: true },
    ];
  }), cenario);
  assert.equal(e.trilhas.fiscal, 6);
  assert.ok(e.oculto.passivos.every((p) => p.revelado));
});

test('R-9.4 o gaming não detectado é revelado no Relatório de Mandato', () => {
  const e = encerrarMandato(noFimDoAno4((x) => {
    x.oculto.riscos = [{ id: 'g1', tipo: 'gaming', area: 'saude', detectado: false }];
  }), cenario);
  const ev = e.log.find((x) => x.tipo === 'riscos_revelados');
  assert.deepEqual(ev.dados.gaming, [{ id: 'g1', tipo: 'gaming', area: 'saude', detectado: false }]);
  assert.equal(e.trilhas.legitimidade, 5);
});

test('R-9.4 legitimidade 5 ou mais reelege o governo', () => {
  const e = encerrarMandato(noFimDoAno4((x) => { x.trilhas.legitimidade = 5; }), cenario);
  assert.equal(e.status, 'encerrada');
  assert.equal(e.resultado.motivo, 'fim_do_mandato');
  assert.equal(e.resultado.reeleito, true);
});

test('R-9.4 legitimidade abaixo de 5 não reelege o governo', () => {
  const e = encerrarMandato(noFimDoAno4((x) => { x.trilhas.legitimidade = 4; }), cenario);
  assert.equal(e.resultado.reeleito, false);
});

test('R-9.4 a eleição acontece depois da revelação dos riscos ocultos', () => {
  const e = encerrarMandato(noFimDoAno4((x) => {
    x.trilhas.legitimidade = 5;
    x.oculto.riscos = [{ id: 'r1', tipo: 'declaracao_a_maior', detectado: false }];
  }), cenario);
  assert.equal(e.trilhas.legitimidade, 4);
  assert.equal(e.resultado.reeleito, false);
});

test('R-9.4 revelação que zera legitimidade ou fiscal vira derrota coletiva (R-9.3)', () => {
  const e = encerrarMandato(noFimDoAno4((x) => {
    x.trilhas.fiscal = 2;
    x.oculto.passivos = [{ id: 'passivo-1', valor: 3, revelado: false }];
  }), cenario);
  assert.equal(e.trilhas.fiscal, 0);
  assert.equal(e.status, 'derrota_coletiva');
  assert.equal(e.resultado.motivo, 'derrota_coletiva');
});

test('R-9.4 encerrar o mandato fora da F6 do ano 4 é recusado', () => {
  assert.throws(() => encerrarMandato(base(), cenario), /só na F6 do último ano/);
});

// ---------- R-9.5 ----------

const trilhasEquilibradas = {
  valor: { saude: 5, educacao: 5, mobilidade: 5 },
  legitimidade: 6, capacidade: 5, fiscal: 5,
  transp_direito: 5, transp_fato: 4, risco_integridade: 9,
};

test('R-9.5 com trilhas equilibradas e acima de 3, a vitória por papel é possível', () => {
  const r = avaliarCondicaoColetiva(trilhasEquilibradas);
  assert.deepEqual(r, { vitoriaPossivel: true, motivos: [] });
});

test('R-9.5 trilha visível abaixo de 3 impede qualquer vitória', () => {
  const r = avaliarCondicaoColetiva({ ...trilhasEquilibradas, transp_fato: 2 });
  assert.equal(r.vitoriaPossivel, false);
  assert.deepEqual(r.motivos, [{ tipo: 'trilha_baixa', trilha: 'transp_fato', valor: 2 }]);
});

test('R-9.5 risco de integridade e valor real não contam como trilha visível baixa', () => {
  const r = avaliarCondicaoColetiva({ ...trilhasEquilibradas, risco_integridade: 0 });
  assert.equal(r.vitoriaPossivel, true);
});

test('R-9.5 diferença maior que 4 entre valor médio, legitimidade e capacidade impede vitória', () => {
  const r = avaliarCondicaoColetiva({
    ...trilhasEquilibradas,
    valor: { saude: 2, educacao: 3, mobilidade: 1 },
    legitimidade: 9, capacidade: 5,
  });
  assert.equal(r.vitoriaPossivel, false);
  assert.deepEqual(r.motivos, [{ tipo: 'desequilibrio', diferenca: 7 }]);
});

test('R-9.5 diferença exatamente 4 ainda permite vitória', () => {
  const r = avaliarCondicaoColetiva({
    ...trilhasEquilibradas,
    valor: { saude: 3, educacao: 3, mobilidade: 3 },
    legitimidade: 7, capacidade: 5,
  });
  assert.equal(r.vitoriaPossivel, true);
});

test('R-9.5 o resultado do mandato traz a condição coletiva', () => {
  const e = encerrarMandato(noFimDoAno4(), cenario);
  assert.equal(typeof e.resultado.vitoriaColetivaPossivel, 'boolean');
  assert.ok(Array.isArray(e.resultado.motivosSemVitoria));
});
