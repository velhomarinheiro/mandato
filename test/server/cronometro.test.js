// Cronômetro por etapa e prazo da resposta à crise (R-8.4), com relógio falso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { normalizarCronometro, ErroDeSala } from '../../src/server/sala.js';
import { decidirBot } from '../../src/bots/index.js';
import { PARAMETROS } from '../../src/engine/parametros.js';
import { DADOS } from '../helpers/fixtures.js';

const MINUTO = 60_000;

/** Relógio controlado pelo teste: `avancar(ms)` dispara (e espera) os alarmes vencidos. */
function relogioFalso(inicio = 1_700_000_000_000) {
  let t = inicio;
  const alarmes = [];
  return {
    agora: () => t,
    agendar(fn, ms) {
      const a = { fn, quando: t + ms, ativo: true };
      alarmes.push(a);
      return a;
    },
    cancelar(a) { a.ativo = false; },
    ativos: () => alarmes.filter((a) => a.ativo).length,
    async avancar(ms) {
      t += ms;
      for (const a of alarmes.filter((x) => x.ativo && x.quando <= t)) {
        a.ativo = false;
        await a.fn();
      }
    },
  };
}

function montar(relogio, repositorio = criarRepositorioMemoria()) {
  return criarServico({ repositorio, dados: DADOS, relogio, registrarErro: (e) => { throw e; } });
}

/** Joga como humano (lógica do bot) até chegar à etapa pedida, sem decidi-la. */
async function jogarAte(servico, codigo, token, etapa, perfil = 'prudente') {
  for (let n = 0; n < 200; n++) {
    const p = await servico.pacote(codigo, token);
    if (p.sala.status !== 'em_andamento') throw new Error(`a partida acabou antes de ${etapa}`);
    if (p.sala.etapa === etapa && p.menu) return p;
    await servico.decidir(codigo, token, decidirBot(p.visao, DADOS, perfil).decisao);
  }
  throw new Error(`não chegou a ${etapa}`);
}

test('cronômetro: configuração padrão, sem prazo nas etapas e 5 minutos na resposta à crise (R-8.4)', () => {
  assert.deepEqual(normalizarCronometro(), { etapaMinutos: null, respostaCriseMinutos: PARAMETROS.PRAZO_RESPOSTA_CRISE_MINUTOS });
  assert.deepEqual(normalizarCronometro({ etapaMinutos: 3, respostaCriseMinutos: null }), { etapaMinutos: 3, respostaCriseMinutos: null });
  assert.throws(() => normalizarCronometro({ etapaMinutos: 0.5 }), ErroDeSala);
  assert.throws(() => normalizarCronometro({ etapaMinutos: 61 }), ErroDeSala);
});

test('cronômetro: o prazo da etapa aparece para todos e, esgotado, a etapa avança com o que houver', async () => {
  const relogio = relogioFalso();
  const repositorio = criarRepositorioMemoria();
  const servico = montar(relogio, repositorio);
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } }, semente: 'prazo', cronometro: { etapaMinutos: 3 } });
  const exe = await servico.entrar(codigo, 'EXE');
  const soc = await servico.entrar(codigo, 'SOC');
  const p = await servico.pacote(codigo, exe.token);
  assert.equal(p.sala.etapa, 'proposta');
  assert.deepEqual(p.sala.prazo, { ate: relogio.agora() + 3 * MINUTO, totalSegundos: 180 });
  assert.equal(p.agora, relogio.agora());
  assert.deepEqual((await servico.pacote(codigo, tokenProfessor)).sala.prazo, p.sala.prazo);

  // O EXE decide; a SOC não. Antes do prazo, nada acontece.
  await servico.decidir(codigo, exe.token, decidirBot(p.visao, DADOS, 'prudente').decisao);
  await relogio.avancar(3 * MINUTO - 1000);
  assert.equal((await servico.pacote(codigo, soc.token)).sala.etapa, 'proposta');
  // Esgotado: a etapa se resolve; a decisão do EXE vale e a SOC fica com o padrão.
  await relogio.avancar(1000);
  const depois = await servico.pacote(codigo, soc.token);
  assert.notEqual(depois.sala.etapa, 'proposta');
  const resolvida = (await repositorio.carregar(codigo)).find((e) => e.tipo === 'etapa_resolvida' && e.dados.motivo === 'prazo');
  assert.ok(resolvida.dados.forcada);
  assert.ok(resolvida.dados.decisoes.EXE, 'a decisão do EXE foi mantida');
  assert.equal(resolvida.dados.decisoes.SOC, undefined, 'a SOC ficou com o padrão do motor');
  // A etapa nova tem prazo próprio, contado de quando começou.
  assert.equal(depois.sala.prazo.ate, relogio.agora() + 3 * MINUTO);
});

test('R-8.4 sem resposta à crise no prazo, aplica-se a opção padrão (a pior)', async () => {
  const relogio = relogioFalso();
  const servico = montar(relogio);
  // Sem prazo nas demais etapas: só a resposta à crise tem o prazo da R-8.4.
  const { codigo } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'crise-prazo' });
  const { token } = await servico.entrar(codigo, 'EXE');
  let p = await servico.pacote(codigo, token);
  assert.equal(p.sala.prazo, null);
  p = await jogarAte(servico, codigo, token, 'resposta');
  assert.equal(p.sala.prazo.totalSegundos, PARAMETROS.PRAZO_RESPOSTA_CRISE_MINUTOS * 60);
  const crise = (await servico.salaInterna(codigo)).estado.anoCorrente.crise.id;
  await relogio.avancar(PARAMETROS.PRAZO_RESPOSTA_CRISE_MINUTOS * MINUTO);
  const sala = await servico.salaInterna(codigo);
  const respondida = sala.estado.log.filter((e) => e.tipo === 'crise_respondida').at(-1);
  const padrao = DADOS.crises.find((c) => c.id === crise).resposta_padrao;
  assert.deepEqual({ crise: respondida.dados.crise, resposta: respondida.dados.resposta, padrao: respondida.dados.padrao }, { crise, resposta: padrao, padrao: true });
});

test('cronômetro: o professor acrescenta minutos ou tira o prazo da etapa; alunos não podem', async () => {
  const relogio = relogioFalso();
  const servico = montar(relogio);
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'ajuste', cronometro: { etapaMinutos: 2 } });
  const exe = await servico.entrar(codigo, 'EXE');
  await assert.rejects(servico.ajustarPrazo(codigo, exe.token, { acrescimoMinutos: 5 }), /só o professor/);
  await assert.rejects(servico.ajustarPrazo(codigo, tokenProfessor, { acrescimoMinutos: 0 }), /acréscimo inválido/);
  const antes = (await servico.pacote(codigo, exe.token)).sala.prazo;
  await servico.ajustarPrazo(codigo, tokenProfessor, { acrescimoMinutos: 2 });
  const depois = (await servico.pacote(codigo, exe.token)).sala.prazo;
  assert.equal(depois.ate - antes.ate, 2 * MINUTO);
  await relogio.avancar(3 * MINUTO);
  assert.equal((await servico.pacote(codigo, exe.token)).sala.etapa, 'proposta'); // ainda dentro do prazo estendido
  await servico.ajustarPrazo(codigo, tokenProfessor, { semPrazo: true });
  assert.equal((await servico.pacote(codigo, exe.token)).sala.prazo, null);
  await relogio.avancar(60 * MINUTO);
  assert.equal((await servico.pacote(codigo, exe.token)).sala.etapa, 'proposta');
  await assert.rejects(servico.ajustarPrazo(codigo, tokenProfessor, { acrescimoMinutos: 1 }), /não tem prazo/);
});

test('cronômetro: o prazo sobrevive ao reinício e, se venceu com o servidor fora, a etapa avança ao voltar', async () => {
  const relogio = relogioFalso();
  const repositorio = criarRepositorioMemoria();
  const a = montar(relogio, repositorio);
  const { codigo } = await a.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'reinicio-prazo', cronometro: { etapaMinutos: 5 } });
  const { token } = await a.entrar(codigo, 'EXE');
  const prazo = (await a.pacote(codigo, token)).sala.prazo;
  a.encerrar();

  // Servidor volta antes do prazo: mesmo prazo, refeito do log.
  const b = montar(relogio, repositorio);
  assert.deepEqual((await b.pacote(codigo, token)).sala.prazo, prazo);
  b.encerrar();

  // Servidor volta depois do prazo: a etapa avança logo no primeiro acesso.
  await relogio.avancar(10 * MINUTO);
  const c = montar(relogio, repositorio);
  await c.salaInterna(codigo);
  await relogio.avancar(0);
  assert.notEqual((await c.pacote(codigo, token)).sala.etapa, 'proposta');
  const eventos = await repositorio.carregar(codigo);
  assert.ok(eventos.some((e) => e.tipo === 'etapa_resolvida' && e.dados.motivo === 'prazo'));
});

test('cronômetro: o professor árbitro não tem prazo, e etapas sem alunos decidindo não armam alarme', async () => {
  const relogio = relogioFalso();
  const servico = montar(relogio);
  const { codigo, tokenProfessor } = await servico.criarSala({ semente: 'so-bots', professorArbitra: true, cronometro: { etapaMinutos: 2 } });
  const p = await servico.pacote(codigo, tokenProfessor);
  assert.equal(p.sala.etapa, 'sorteio');
  assert.deepEqual(p.sala.aguardando, ['ARB']);
  assert.equal(p.sala.prazo, null);
  assert.equal(relogio.ativos(), 0);
});
