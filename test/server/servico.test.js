import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { decidirBot } from '../../src/bots/index.js';
import { reconstruirPartida } from '../../src/engine/reconstruir.js';
import { DADOS, REFERENCIAS } from '../helpers/fixtures.js';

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

test('R-8.2 professor árbitro: o sorteio espera o professor, que pode vetar a crise', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: {}, semente: 'veto', professorArbitra: true });
  // Todos os papéis são bots: a partida corre sozinha até o sorteio da crise do ano 1.
  const p = await servico.pacote(codigo, tokenProfessor);
  assert.equal(p.sala.etapa, 'sorteio');
  assert.deepEqual(p.sala.aguardando, ['ARB']);
  assert.ok(p.menu.substitutas.length > 0);
  const escolhida = p.menu.substitutas[0];
  await servico.decidir(codigo, tokenProfessor, { substituta: escolhida });
  const sala = await servico.salaInterna(codigo);
  assert.ok(sala.estado.log.some((e) => e.tipo === 'crise_vetada' && e.dados.escolhida === escolhida));
  assert.ok(sala.estado.crisesOcorridas.includes(escolhida));
});

test('R-8.2 sem a opção de árbitro, o professor não decide e o sorteio não espera', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: {}, semente: 'sem-veto' });
  const p = await servico.pacote(codigo, tokenProfessor);
  assert.notEqual(p.sala.status, 'em_andamento'); // só bots: a partida inteira já correu
  assert.equal(p.menu, null);
  await assert.rejects(servico.decidir(codigo, tokenProfessor, {}), /não decide/);
});

test('R-9.4 ao fim, jogadores e professor recebem o Relatório de Mandato; antes, não', async () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const { codigo, tokenProfessor } = await servico.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'relatorio' });
  const { token } = await servico.entrar(codigo, 'EXE');
  assert.equal((await servico.pacote(codigo, token)).relatorio, null);
  const final = await jogarComoHumano(servico, codigo, token);
  assert.ok(final.relatorio.perfisDasUnidades);
  const prof = await servico.pacote(codigo, tokenProfessor);
  assert.ok(prof.relatorio.evolucao.length >= 1);
  assert.ok(prof.historico.length >= 1);
});

test('catálogo público: cartas e crises sem segredos de partida', () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const c = servico.catalogo();
  assert.equal(c.cartas.length, DADOS.cartas.length);
  assert.equal(c.crises.length, DADOS.crises.length);
  assert.equal(c.cenario.anos, 4);
  assert.equal(c.crises[0].peso_base, undefined); // pesos do sorteio não interessam ao jogador
});

test('catálogo público: o cenário traz a descrição e só as trilhas iniciais que todos veem (neblina, regra de ouro 5)', () => {
  const c = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS }).catalogo().cenario;
  assert.equal(c.descricao, DADOS.cenario.descricao);
  assert.deepEqual(Object.keys(c.trilhas_iniciais), ['legitimidade', 'capacidade', 'fiscal', 'transp_direito', 'transp_fato']);
  assert.doesNotMatch(JSON.stringify(c), /confianca_civica|risco_integridade|valor|passivos|perfis/);
});

test('catálogo público traz as leituras de referência, e cartas e crises só citam obras que existem', () => {
  const c = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS, referencias: REFERENCIAS }).catalogo();
  const ids = new Set(c.referencias.obras.map((o) => o.id));
  assert.ok(ids.size > 0);
  assert.ok(Object.keys(c.referencias.regras).includes('R-3.4'));
  for (const id of [...c.cartas.flatMap((x) => x.referencias), ...c.crises.flatMap((x) => x.referencias), ...Object.values(c.referencias.regras).flat()]) assert.ok(ids.has(id), id);
  const semLeituras = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS }).catalogo().referencias;
  assert.deepEqual(semLeituras, { obras: [], regras: {} });
});

test('R-6.11 catálogo público traz o setor do Plano Diretor e o contratado de cada carta', () => {
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS });
  const os = servico.catalogo().cartas.find((c) => c.id === 'saude-contrato-gestao-os');
  assert.equal(os.setor, 'servico_nao_exclusivo');
  assert.equal(os.contratado, 'OS');
  assert.equal(servico.catalogo().cartas.find((c) => c.id === 'saude-equipes-familia').contratado, null);
});
