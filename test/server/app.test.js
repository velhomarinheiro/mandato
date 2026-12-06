import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { io as conectar } from 'socket.io-client';
import { criarApp } from '../../src/server/app.js';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { decidirBot } from '../../src/bots/index.js';
import { DADOS } from '../helpers/fixtures.js';

let servidor;
let base;

before(async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  servidor = criarApp({ servico, registrarErro: () => {} });
  await new Promise((ok) => servidor.http.listen(0, ok));
  base = `http://localhost:${servidor.http.address().port}`;
});

after(async () => {
  servidor.io.close();
  await new Promise((ok) => servidor.http.close(ok));
});

async function api(metodo, caminho, corpo, token) {
  const r = await fetch(base + caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  return { status: r.status, corpo: await r.json() };
}

function socket(codigo, token) {
  return conectar(base, { auth: { codigo, token }, transports: ['websocket'], forceNew: true });
}

const proximo = (s, evento) => new Promise((ok) => s.once(evento, ok));

/** Espera a primeira visão que satisfaz `cond` (atualizações antigas podem chegar antes). */
const esperarVisao = (s, cond) => new Promise((ok) => {
  const fn = (v) => { if (cond(v)) { s.off('visao', fn); ok(v); } };
  s.on('visao', fn);
});

test('HTTP: criar sala, consultar, entrar e decidir', async () => {
  const criada = await api('POST', '/api/salas', { papeis: { EXE: { controle: 'humano' }, LEG: { controle: 'bot', perfilBot: 'fiscalizador' } } });
  assert.equal(criada.status, 200);
  const { codigo, tokenProfessor } = criada.corpo;
  const resumo = await api('GET', `/api/salas/${codigo}`);
  assert.equal(resumo.corpo.papeis.EXE.ocupado, false);
  assert.equal(resumo.corpo.papeis.LEG.perfilBot, 'fiscalizador');
  const { corpo: { token } } = await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'EXE' });
  const visao = await api('GET', `/api/salas/${codigo}/visao`, null, token);
  assert.equal(visao.corpo.papel, 'EXE');
  assert.equal(visao.corpo.menu.etapa, 'proposta');
  const ruim = await api('POST', `/api/salas/${codigo}/decisoes`, { decisao: { proposta: { saude: 99 } } }, token);
  assert.equal(ruim.status, 400);
  assert.match(ruim.corpo.erro, /recusada pelo motor/);
  const boa = await api('POST', `/api/salas/${codigo}/decisoes`, { decisao: decidirBot(visao.corpo.visao, DADOS, 'prudente').decisao }, token);
  assert.equal(boa.status, 200);
  assert.notEqual(boa.corpo.sala.etapa, 'proposta');
  const prof = await api('GET', `/api/salas/${codigo}/visao`, null, tokenProfessor);
  assert.equal(prof.corpo.papel, 'professor');
});

test('HTTP: erros com status adequado', async () => {
  assert.equal((await api('GET', '/api/salas/ZZZZZZ')).status, 404);
  assert.equal((await api('POST', '/api/salas', { papeis: { LEG: { controle: 'bot', perfilBot: 'x' } } })).status, 400);
  const { corpo: { codigo } } = await api('POST', '/api/salas', {});
  assert.equal((await api('GET', `/api/salas/${codigo}/visao`, null, 'falso')).status, 401);
  assert.equal((await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'EXE' })).status, 400); // EXE é bot por padrão
  assert.equal((await api('GET', '/saude')).corpo.ok, true);
});

test('Socket.IO: cada papel recebe a sua visão e as atualizações da sala', async () => {
  const { corpo: { codigo, tokenProfessor } } = await api('POST', '/api/salas', { papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } } });
  const exe = (await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'EXE' })).corpo.token;
  const soc = (await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'SOC' })).corpo.token;
  const sExe = socket(codigo, exe);
  const sSoc = socket(codigo, soc);
  const sProf = socket(codigo, tokenProfessor);
  try {
    const [vExe, vSoc, vProf] = await Promise.all([proximo(sExe, 'visao'), proximo(sSoc, 'visao'), proximo(sProf, 'visao')]);
    assert.equal(vExe.papel, 'EXE');
    assert.equal(vSoc.papel, 'SOC');
    assert.equal(vProf.papel, 'professor');
    assert.equal(vSoc.visao.anoCorrente.orcamento.proposta, null); // proposta selada para a SOC (R-5.2)
    assert.doesNotMatch(JSON.stringify(vSoc), /oculto|confianca_civica/);

    // O EXE decide pelo socket; a SOC recebe a visão atualizada (aguardando só ela).
    const atualizacaoSoc = esperarVisao(sSoc, (v) => v.sala.aguardando.length === 1);
    const ack = await sExe.emitWithAck('decidir', { decisao: decidirBot(vExe.visao, DADOS, 'prudente').decisao });
    assert.equal(ack.ok, true);
    assert.deepEqual((await atualizacaoSoc).sala.aguardando, ['SOC']);

    const recusa = await sSoc.emitWithAck('decidir', { decisao: { audiencia: 'lua' } });
    assert.equal(recusa.ok, false);
    assert.match(recusa.erro, /recusada/);

    assert.equal((await sExe.emitWithAck('avancar')).ok, false); // só o professor força
    const avancou = esperarVisao(sExe, (v) => v.sala.etapa !== 'proposta');
    assert.equal((await sProf.emitWithAck('avancar')).ok, true);
    assert.notEqual((await avancou).sala.etapa, 'proposta');
  } finally {
    for (const s of [sExe, sSoc, sProf]) s.close();
  }
});

test('Socket.IO: credencial inválida é recusada na conexão', async () => {
  const { corpo: { codigo } } = await api('POST', '/api/salas', {});
  const s = socket(codigo, 'falso');
  const erro = await proximo(s, 'connect_error');
  assert.match(erro.message, /credencial inválida/);
  s.close();
});

/** Espera o primeiro aviso de presença que satisfaz `cond`. */
const esperarPresenca = (s, cond) => new Promise((ok) => {
  const fn = (p) => { if (cond(p.conectados)) { s.off('presenca', fn); ok(p.conectados); } };
  s.on('presenca', fn);
});

test('Socket.IO: presença: a sala sabe quais papéis estão conectados agora', async () => {
  const { corpo: { codigo, tokenProfessor } } = await api('POST', '/api/salas', { papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } } });
  const exe = (await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'EXE' })).corpo.token;
  const soc = (await api('POST', `/api/salas/${codigo}/entrar`, { papel: 'SOC' })).corpo.token;
  const sProf = socket(codigo, tokenProfessor);
  const soProfessor = esperarPresenca(sProf, (c) => c.includes('professor'));
  assert.deepEqual(await soProfessor, ['professor']);

  const comEquipes = esperarPresenca(sProf, (c) => c.length === 3);
  const sExe = socket(codigo, exe);
  const sSoc = socket(codigo, soc);
  // Duas abas do mesmo papel contam uma vez; fechar uma não desconecta o papel.
  const sExe2 = socket(codigo, exe);
  try {
    assert.deepEqual(await comEquipes, ['EXE', 'SOC', 'professor']);
    assert.deepEqual(servidor.conectadosDa(codigo), ['EXE', 'SOC', 'professor']);
    const semSoc = esperarPresenca(sProf, (c) => !c.includes('SOC'));
    sExe2.close();
    sSoc.close();
    assert.deepEqual(await semSoc, ['EXE', 'professor']);
  } finally {
    for (const s of [sExe, sSoc, sExe2, sProf]) s.close();
  }
});
