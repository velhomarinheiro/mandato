// Teste de ponta a ponta da interface (Marco 6) com o Chromium do ambiente.
// Fica pulado se o Playwright não estiver disponível (ele não é dependência do projeto).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { criarApp } from '../../src/server/app.js';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { DADOS, REFERENCIAS } from '../helpers/fixtures.js';

const require = createRequire(import.meta.url);
let chromium = null;
for (const caminho of ['playwright', '/opt/node22/lib/node_modules/playwright']) {
  try { ({ chromium } = require(caminho)); break; } catch { /* tenta o próximo */ }
}
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const pular = !chromium && 'Playwright indisponível neste ambiente';

let servidor;
let base;
let navegador;

before(async () => {
  if (pular) return;
  const servico = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS, referencias: REFERENCIAS });
  servidor = criarApp({ servico, registrarErro: () => {} });
  await new Promise((ok) => servidor.http.listen(0, ok));
  base = `http://localhost:${servidor.http.address().port}`;
  navegador = await chromium.launch();
});

after(async () => {
  if (pular) return;
  await navegador.close();
  servidor.io.close();
  await new Promise((ok) => servidor.http.close(ok));
});

async function novaPagina() {
  const pagina = await navegador.newPage({ viewport: { width: 1280, height: 900 } });
  const erros = [];
  pagina.on('pageerror', (e) => erros.push(e.message));
  pagina.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  return { pagina, erros };
}

/** Violações do axe (WCAG 2.1 A e AA). */
async function auditar(pagina) {
  await pagina.addScriptTag({ content: AXE });
  const r = await pagina.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }));
  return r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`);
}

async function comecarSolo(pagina, papel) {
  await pagina.goto(`${base}/#/lobby`);
  await pagina.selectOption('#titulo-solo ~ form select', papel);
  await pagina.click('#titulo-solo ~ form button');
  await pagina.waitForSelector('#tit-vez');
}

/** Envia a decisão inicial de cada formulário até o fim da partida. Devolve as etapas jogadas. */
async function jogarAteOFim(pagina) {
  const etapas = [];
  for (let i = 0; i < 150; i++) {
    await pagina.waitForFunction(() => document.querySelector('.formulario-decisao button[type=submit]') || document.getElementById('tit-relatorio'), null, { timeout: 15000 });
    if (await pagina.$('#tit-relatorio')) return etapas;
    etapas.push(await pagina.textContent('#tit-vez'));
    const antes = await pagina.textContent('.sala-topo');
    await pagina.click('.formulario-decisao button[type=submit]');
    const erro = await Promise.race([
      pagina.waitForFunction((a) => document.querySelector('.sala-topo')?.textContent !== a || document.getElementById('tit-relatorio'), antes, { timeout: 10000 }).then(() => null),
      pagina.waitForSelector('.formulario-decisao .mensagem-erro', { timeout: 10000 }).then((el) => el.textContent()),
    ]);
    assert.equal(erro, null, `decisão inicial recusada em "${etapas.at(-1)}"`);
  }
  throw new Error('a partida não terminou');
}

for (const papel of ['EXE', 'LEG', 'CTL', 'SOC']) {
  test(`Marco 6: partida solo completa pela interface como ${papel}, com Relatório de Mandato`, { skip: pular, timeout: 120000 }, async () => {
    const { pagina, erros } = await novaPagina();
    await comecarSolo(pagina, papel);
    const etapas = await jogarAteOFim(pagina);
    assert.ok(etapas.length > 0);
    assert.ok(await pagina.$('#tit-relatorio'));
    assert.match(await pagina.textContent('[aria-labelledby=tit-relatorio]'), /Pontuação por papel/);
    assert.deepEqual(erros, []);
    await pagina.close();
  });
}

test('Marco 6: mão de cartas desativa o que não cabe e envia a jogada', { skip: pular, timeout: 60000 }, async () => {
  const { pagina, erros } = await novaPagina();
  await comecarSolo(pagina, 'EXE');
  while (!(await pagina.textContent('#tit-vez')).includes('Execução')) {
    const antes = await pagina.textContent('.sala-topo');
    await pagina.click('.formulario-decisao button[type=submit]');
    await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  }
  for (let k = 0; k < 3; k++) {
    const c = await pagina.$('.mao input[name=carta]:not([disabled]):not(:checked)');
    if (c) await c.check();
  }
  assert.doesNotMatch(await pagina.textContent('.resumo-mao'), /insuficiente|limite/);
  assert.doesNotMatch(await pagina.textContent('.mao'), /null|undefined/);
  const antes = await pagina.textContent('.sala-topo');
  await pagina.click('.formulario-decisao button[type=submit]');
  await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  assert.ok(await pagina.$('#tit-programas'));
  assert.deepEqual(erros, []);
  await pagina.close();
});

test('Marco 6: acessibilidade WCAG 2.1 AA (axe) na apresentação, nas páginas de texto, no lobby, no jogo e no relatório, nos quatro modos', { skip: pular, timeout: 120000 }, async () => {
  const { pagina } = await novaPagina();
  // Controle: uma página com falha conhecida precisa ser apontada (o auditor está funcionando).
  await pagina.setContent('<html lang="pt-BR"><body><main><input type="text"><p style="color:#bbb;background:#fff">baixo contraste</p></main></body></html>');
  assert.ok((await auditar(pagina)).length >= 2, 'o axe deveria apontar campo sem rótulo e contraste baixo');
  const violacoes = [];
  for (const modo of [[], ['daltonico'], ['contraste'], ['texto-maior']]) {
    await pagina.goto(`${base}/#/lobby`);
    await pagina.evaluate((m) => localStorage.setItem('mandato:preferencias', JSON.stringify(Object.fromEntries(m.map((x) => [x, true])))), modo);
    await pagina.reload();
    await pagina.waitForSelector('#titulo-solo');
    violacoes.push(...(await auditar(pagina)).map((v) => `[lobby ${modo}] ${v}`));
    for (const [rota, seletor] of [['', '#tit-apresentacao'], ['professores', '#tit-pagina'], ['sobre', '#tit-pagina'], ['leituras', '.obra']]) {
      await pagina.goto(`${base}/#/${rota}`);
      await pagina.waitForSelector(seletor);
      violacoes.push(...(await auditar(pagina)).map((v) => `[${rota || 'apresentação'} ${modo}] ${v}`));
    }
    await comecarSolo(pagina, 'EXE');
    violacoes.push(...(await auditar(pagina)).map((v) => `[jogo ${modo}] ${v}`));
  }
  await jogarAteOFim(pagina);
  violacoes.push(...(await auditar(pagina)).map((v) => `[relatório] ${v}`));
  assert.deepEqual(violacoes, []);
  await pagina.close();
});

test('Marco 6: teclado: o formulário de decisão é alcançável e enviável só com Tab e Enter', { skip: pular, timeout: 60000 }, async () => {
  const { pagina } = await novaPagina();
  await comecarSolo(pagina, 'EXE');
  // O foco vai para o título "Sua vez" quando o turno começa.
  assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'tit-vez');
  for (let i = 0; i < 40; i++) {
    await pagina.keyboard.press('Tab');
    if (await pagina.evaluate(() => document.activeElement?.matches('.formulario-decisao button[type=submit]'))) break;
  }
  assert.ok(await pagina.evaluate(() => document.activeElement?.matches('.formulario-decisao button[type=submit]')), 'Tab não chegou ao botão de envio');
  const antes = await pagina.textContent('.sala-topo');
  await pagina.keyboard.press('Enter');
  await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  await pagina.close();
});

test('Marco 6: painel do professor mostra o código e permite vetar a crise', { skip: pular, timeout: 60000 }, async () => {
  const { pagina, erros } = await novaPagina();
  await pagina.goto(`${base}/#/lobby`);
  for (const p of ['EXE', 'LEG', 'CTL', 'SOC']) await pagina.selectOption(`select[name=controle-${p}]`, { index: 1 });
  await pagina.check('input[name=arbitra]');
  await pagina.click('#titulo-criar ~ form button[type=submit]');
  await pagina.waitForSelector('.codigo-grande');
  assert.match(await pagina.textContent('.codigo-grande'), /^[A-Z]{6}$/);
  await pagina.waitForSelector('#tit-controle ~ form');
  assert.match(await pagina.textContent('.sala-topo'), /Ano 1 de 4/);
  const vetar = await pagina.$('#tit-controle ~ form input[type=radio]:not([value=""])');
  await vetar.check();
  await pagina.click('#tit-controle ~ form button[type=submit]');
  // Só há bots: depois do veto, a partida corre até o sorteio do ano seguinte (ou até o fim).
  await pagina.waitForFunction(() => !/Ano 1 de 4/.test(document.querySelector('.sala-topo').textContent));
  assert.deepEqual(erros, []);
  await pagina.close();
});

test('cronômetro e presença: o jogador vê o prazo e as equipes conectadas; o professor estende o prazo', { skip: pular, timeout: 60000 }, async () => {
  const { pagina: prof, erros } = await novaPagina();
  await prof.goto(`${base}/#/lobby`);
  await prof.selectOption('select[name=controle-EXE]', 'humano');
  for (const p of ['LEG', 'CTL', 'SOC']) await prof.selectOption(`select[name=controle-${p}]`, { index: 1 });
  await prof.selectOption('select[name=prazo-etapa]', '3');
  await prof.click('#titulo-criar ~ form button[type=submit]');
  await prof.waitForSelector('.codigo-grande');
  const codigo = (await prof.textContent('.codigo-grande')).trim();
  // Sem a equipe na sala, ninguém está decidindo: ainda não há prazo correndo.
  assert.match(await prof.textContent('#tit-papeis ~ table'), /ainda não entrou/);

  const { pagina: aluno } = await novaPagina();
  await aluno.goto(`${base}/#/lobby`);
  await aluno.fill('input[name=codigo]', codigo);
  await aluno.click('#titulo-entrar ~ form button[type=submit]');
  await aluno.click('text=Entrar no jogo');
  await aluno.waitForSelector('#tit-vez');
  await aluno.waitForSelector('.cronometro:not([hidden])');
  assert.match(await aluno.textContent('.cronometro'), /Tempo da etapa: [23]:\d\d/);
  await aluno.waitForFunction(() => /Executivo: ● conectada/.test(document.querySelector('.presenca')?.textContent ?? ''));
  assert.match(await aluno.textContent('.presenca'), /Legislativo: ⚙ bot/);

  // O professor vê a equipe conectada e o prazo, e dá mais 2 minutos.
  await prof.waitForFunction(() => /● conectada/.test(document.querySelector('#tit-papeis ~ table').textContent));
  await prof.waitForSelector('text=Mais 2 minutos');
  await prof.click('text=Mais 2 minutos');
  await aluno.waitForFunction(() => /Tempo da etapa: [45]:\d\d/.test(document.querySelector('.cronometro').textContent));
  // Acessibilidade com cronômetro e presença à vista, nos modos padrão, daltônico e alto contraste.
  for (const modo of [{}, { daltonico: true }, { contraste: true }]) {
    for (const pg of [aluno, prof]) {
      await pg.evaluate((m) => { localStorage.setItem('mandato:preferencias', JSON.stringify(m)); }, modo);
      await pg.reload();
      await pg.waitForSelector('.cronometro:not([hidden])');
      assert.deepEqual(await auditar(pg), [], `axe com cronômetro (${JSON.stringify(modo)})`);
    }
  }
  // Último minuto: o aviso é escrito e anunciado, não só colorido.
  await aluno.evaluate(() => { const real = Date.now; Date.now = () => real() + 4 * 60_000 + 10_000; });
  await aluno.waitForFunction(() => /Último minuto da etapa/.test(document.querySelector('.cronometro').textContent));
  await aluno.waitForFunction(() => /falta/.test(document.getElementById('anuncio-urgente').textContent));
  assert.deepEqual(await auditar(aluno), []);

  // A equipe sai: o professor vê "desconectada".
  await aluno.close();
  await prof.waitForFunction(() => /○ desconectada/.test(document.querySelector('#tit-papeis ~ table').textContent));
  assert.deepEqual(erros, []);
  await prof.close();
});

test('R-6.10 nomeações: o EXE escolhe patronagem num cargo, envia, e o diário registra (axe na execução)', { skip: pular, timeout: 60000 }, async () => {
  const { pagina, erros } = await novaPagina();
  await comecarSolo(pagina, 'EXE');
  assert.match(await pagina.textContent('.formulario-decisao'), /Oferecer o bloco de cargos operacionais/);
  while (!(await pagina.textContent('#tit-vez')).includes('Execução')) {
    const antes = await pagina.textContent('.sala-topo');
    await pagina.click('.formulario-decisao button[type=submit]');
    await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  }
  assert.match(await pagina.textContent('.formulario-decisao'), /Nomeações do ano/);
  assert.deepEqual(await auditar(pagina), []);
  await pagina.selectOption('select[name="nom-operacional"]', 'patronagem');
  const antes = await pagina.textContent('.sala-topo');
  await pagina.click('.formulario-decisao button[type=submit]');
  await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  await pagina.waitForFunction(() => /Nomeações do ano: patronagem em bloco de cargos operacionais/.test(document.body.textContent));
  assert.deepEqual(erros, []);
  await pagina.close();
});

test('Apresentação: seções do jogo, botão "Jogar agora" e páginas para professores e sobre, só com teclado', { skip: pular, timeout: 60000 }, async () => {
  const { pagina, erros } = await novaPagina();
  await pagina.goto(base);
  await pagina.waitForSelector('#tit-apresentacao');
  const texto = await pagina.textContent('main');
  for (const trecho of ['Porto Esperança', 'O objetivo', 'As equipes', 'Como se joga', 'As três tensões', 'Bevan e Hood', 'Para professores', 'Autoria e contexto acadêmico']) {
    assert.ok(texto.includes(trecho), `faltou "${trecho}" na apresentação`);
  }
  for (const nome of ['Executivo', 'Legislativo', 'Controle', 'Sociedade Civil', 'Parceiros']) assert.ok(await pagina.$(`.ficha-papel h3:has-text("${nome}")`), nome);
  assert.equal(await pagina.locator('.caminho .casa').count(), 6);
  assert.equal(await pagina.getAttribute('.navegacao a[data-rota=""]', 'aria-current'), 'page');
  // As trilhas iniciais vêm do catálogo, sem nada oculto.
  assert.equal(await pagina.locator('.cenario [role=meter]').count(), 5);

  // Só com teclado: foca "Jogar agora" e entra no lobby.
  await pagina.focus('.heroi .botao');
  await pagina.keyboard.press('Enter');
  await pagina.waitForSelector('#titulo-solo');
  assert.equal(await pagina.getAttribute('.navegacao a[data-rota=lobby]', 'aria-current'), 'page');

  // Navegação para as páginas de texto e volta.
  await pagina.click('.navegacao a[data-rota=professores]');
  await pagina.waitForSelector('#tit-pagina');
  assert.match(await pagina.textContent('main'), /Debriefing com o Relatório de Mandato/);
  await pagina.click('.navegacao a[data-rota=sobre]');
  await pagina.waitForFunction(() => /Autoria e contexto acadêmico/.test(document.querySelector('#tit-pagina')?.textContent ?? ''));
  assert.match(await pagina.textContent('main'), /Governança para Resultados/);
  await pagina.click('text=Voltar à apresentação');
  await pagina.waitForSelector('#tit-apresentacao');
  // "Como jogar" abre a apresentação na seção das fases, com o foco nela.
  await pagina.click('.navegacao a[data-rota=como-jogar]');
  await pagina.waitForFunction(() => document.activeElement?.id === 'como-jogar');
  assert.deepEqual(erros, []);
  await pagina.close();
});

test('Leituras de referência: o livro da carta abre pelo teclado, mostra a citação, fecha com Esc e leva à página Leituras', { skip: pular, timeout: 60000 }, async () => {
  const { pagina, erros } = await novaPagina();
  await comecarSolo(pagina, 'EXE');
  // Toda decisão tem a linha de leituras da etapa.
  assert.ok(await pagina.$('.formulario-decisao .leituras-da-etapa .botao-leituras'));
  while (!(await pagina.textContent('#tit-vez')).includes('Execução')) {
    const antes = await pagina.textContent('.sala-topo');
    await pagina.click('.formulario-decisao button[type=submit]');
    await pagina.waitForFunction((a) => document.querySelector('.sala-topo').textContent !== a, antes);
  }
  // Cada carta tem o seu botão; a do bônus por desempenho cita Bevan e Hood.
  assert.equal(await pagina.locator('.mao .carta .botao-leituras').count(), await pagina.locator('.mao .carta').count());
  const botao = pagina.locator('.mao .carta .botao-leituras[aria-label$="Bônus por desempenho das escolas"]');
  assert.match(await botao.getAttribute('title'), /Bevan e Hood \(2006\)/);
  await botao.focus();
  await pagina.keyboard.press('Enter');
  await pagina.waitForSelector('.painel-leituras');
  assert.equal(await botao.getAttribute('aria-expanded'), 'true');
  assert.match(await pagina.textContent('.painel-leituras'), /What's measured is what matters/);
  assert.match(await pagina.textContent('.painel-leituras'), /Regra R-6\.11/);
  assert.deepEqual(await auditar(pagina), [], 'axe com o painel de leituras aberto');
  await pagina.keyboard.press('Escape');
  await pagina.waitForSelector('.painel-leituras', { state: 'detached' });
  assert.equal(await botao.getAttribute('aria-expanded'), 'false');
  assert.equal(await pagina.evaluate(() => document.activeElement?.classList.contains('botao-leituras')), true);
  // Do painel para a página Leituras, com a obra em destaque.
  await botao.click();
  await pagina.click('.painel-leituras a[href="#/leituras/bevan-hood-2006"]');
  await pagina.waitForSelector('#obra-bevan-hood-2006.em-destaque');
  assert.equal(await pagina.evaluate(() => document.activeElement?.id), 'obra-bevan-hood-2006');
  assert.equal(await pagina.locator('.pagina-leituras [data-tensao]').count(), 4);
  assert.match(await pagina.textContent('#obra-bevan-hood-2006'), /No jogo: regras R-2\.6, R-3\.4/);
  assert.equal(await pagina.getAttribute('.navegacao a[data-rota=leituras]', 'aria-current'), 'page');
  assert.deepEqual(erros, []);
  await pagina.close();
});
