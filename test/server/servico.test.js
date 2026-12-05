import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { decidirBot } from '../../src/bots/index.js';
import { reconstruirPartida } from '../../src/engine/reconstruir.js';
import { DADOS } from '../helpers/fixtures.js';

/** Um "aluno" que joga com a lógica do bot prudente, mas pelo caminho humano (intenções). */
async function jogarComoHumano(servico, codigo, token, perfil = 'prudente') {
  for (let n = 0; n < 200; n++) {
    const pacote = await servico.pacote(codigo, token);
    if (pacote.sala.status !== 'em_andamento') return pacote;
    if (!pacote.menu) throw new Error(`humano sem menu em ${pacote.sala.fase}/${pacote.sala.etapa}`);
    const { decisao } = decidirBot(pacote.visao, DADOS, perfil);
    await servico.decidir(codigo, token, decisao);
  }
  throw new Error('partida não terminou');
}

test('Marco 5: criar sala, entrar com o código e jogar solo com bots até o fim do mandato', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'solo' });
  assert.match(codigo, /^[A-Z]{6}$/);
  assert.ok(tokenProfessor);
  const { token } = await servico.entrar(codigo.toLowerCase(), 'EXE'); // o código digitado em minúsculas também vale
  const final = await jogarComoHumano(servico, codigo, token);
  assert.notEqual(final.sala.status, 'em_andamento');
  const sala = await servico.salaInterna(codigo);
  assert.ok(sala.estado.resultado);
  // As decisões dos bots trazem explicações no log (R-11.3); o EXE humano, não.
  const explicacoes = sala.estado.log.filter((e) => e.tipo === 'explicacao_bot');
  assert.ok(explicacoes.length > 0);
  assert.ok(explicacoes.every((e) => e.dados.papel !== 'EXE'));
});

test('Marco 5: estado reconstruído do log após reinício do servidor', async () => {
  const repositorio = criarRepositorioMemoria();
  const a = criarServico({ repositorio, dados: DADOS });
  const { codigo, tokenProfessor } = await a.criarSala({ papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } }, semente: 'reinicio' });
  const exe = await a.entrar(codigo, 'EXE');
  const soc = await a.entrar(codigo, 'SOC');
  // Joga um pouco: a SOC decide quando tem menu; o EXE, idem; o professor força uma etapa.
  for (let i = 0; i < 6; i++) {
    for (const t of [exe.token, soc.token]) {
      const p = await a.pacote(codigo, t);
      if (p.menu && !p.minhaDecisao) await a.decidir(codigo, t, decidirBot(p.visao, DADOS, p.papel === 'EXE' ? 'resultadista' : 'combativa').decisao);
    }
  }
  await a.forcarAvanco(codigo, tokenProfessor);
  const antes = await a.salaInterna(codigo);

  // "Reinício": novo serviço, mesmo banco, cache vazio.
  const b = criarServico({ repositorio, dados: DADOS });
  const depois = await b.salaInterna(codigo);
  assert.deepEqual(depois, antes);
  assert.deepEqual(reconstruirPartida(DADOS, depois.estado.log), depois.estado);
  // As credenciais continuam valendo depois do reinício.
  assert.equal((await b.pacote(codigo, exe.token)).papel, 'EXE');
  assert.equal((await b.pacote(codigo, tokenProfessor)).papel, 'professor');
});

test('Marco 5: intenção registrada sobrevive ao reinício antes de a etapa se resolver', async () => {
  const repositorio = criarRepositorioMemoria();
  const a = criarServico({ repositorio, dados: DADOS });
  const { codigo } = await a.criarSala({ papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } }, semente: 'intencao' });
  const exe = await a.entrar(codigo, 'EXE');
  await a.entrar(codigo, 'SOC');
  const p = await a.pacote(codigo, exe.token);
  assert.equal(p.sala.etapa, 'proposta'); // EXE e SOC decidem juntos
  await a.decidir(codigo, exe.token, decidirBot(p.visao, DADOS, 'prudente').decisao);
  const b = criarServico({ repositorio, dados: DADOS });
  const depois = await b.pacote(codigo, exe.token);
  assert.ok(depois.minhaDecisao);
  assert.deepEqual(depois.sala.aguardando, ['SOC']);
});

test('Marco 5: credenciais e permissões', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' } } });
  await assert.rejects(servico.pacote(codigo, 'falso'), /credencial inválida/);
  await assert.rejects(servico.resumo('ZZZZZZ'), /não encontrada/);
  await assert.rejects(servico.resumo('12'), /6 letras/);
  await assert.rejects(servico.decidir(codigo, tokenProfessor, {}), /professor não decide/);
  const { token } = await servico.entrar(codigo, 'EXE');
  await assert.rejects(servico.forcarAvanco(codigo, token), /só o professor/);
  await assert.rejects(servico.entrar(codigo, 'EXE'), /ocupado/);
});

test('Marco 5: comandos simultâneos na mesma sala são processados em fila', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' }, SOC: { controle: 'humano' } } });
  const [exe, soc] = await Promise.all([servico.entrar(codigo, 'EXE'), servico.entrar(codigo, 'SOC')]);
  const [pe, ps] = await Promise.all([servico.pacote(codigo, exe.token), servico.pacote(codigo, soc.token)]);
  await Promise.all([
    servico.decidir(codigo, exe.token, decidirBot(pe.visao, DADOS, 'prudente').decisao),
    servico.decidir(codigo, soc.token, decidirBot(ps.visao, DADOS, 'colaborativa').decisao),
  ]);
  const sala = await servico.salaInterna(codigo);
  assert.notEqual(sala.estado.etapa, 'proposta');
});
