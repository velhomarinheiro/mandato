// Experimento de calibragem fiscal (provisório até o simulador do Marco 4).
// Uso: node tools/experimento-fiscal.js [partidas] [roteiro]
// Compara Saúde Fiscal inicial (4 a 7) e variantes da recuperação fiscal (R-9.6)
// sob duas políticas: decisões padrão e o roteiro fixo dos testes (não são bots).
import { criarPartida, resolverEtapa } from '../src/engine/index.js';
import { DADOS, PAPEIS_COM_PAR } from '../test/helpers/fixtures.js';
import { decisoesRoteiro } from '../test/helpers/roteiro.js';
const N = Number(process.argv[2] ?? 1000);
const regras = {
  nenhuma: undefined,
  'reserva/2': { conta_reserva: true, conta_sobra: false, divisor: 2 },
  'sobra/2': { conta_reserva: false, conta_sobra: true, divisor: 2 },
  'ambas/2': { conta_reserva: true, conta_sobra: true, divisor: 2 },
  'ambas/3': { conta_reserva: true, conta_sobra: true, divisor: 3 },
};
const pct = (x) => `${Math.round((100 * x) / N)}%`.padStart(4);
const politicas = process.argv[3] === 'roteiro' ? [['roteiro', decisoesRoteiro]] : [['padrão', () => ({})], ['roteiro', decisoesRoteiro]];
for (const [nomePol, pol] of politicas) {
  console.log(`\n### Política: ${nomePol}\n`);
  console.log('| Fiscal inicial | Recuperação | Fim do mandato | Derrota (fiscal) | Derrota (legit.) | Derrota no ano 1 | Reeleição | Vitória coletiva possível | Fiscal final médio | Valor real médio |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const fiscal of [4, 5, 6, 7]) {
    for (const [nomeRegra, regra] of Object.entries(regras)) {
      const cenario = { ...DADOS.cenario, trilhas_iniciais: { ...DADOS.cenario.trilhas_iniciais, fiscal } };
      if (regra) cenario.recuperacao_fiscal = regra; else delete cenario.recuperacao_fiscal;
      const dados = { ...DADOS, cenario };
      const s = { fim: 0, df: 0, dl: 0, a1: 0, reel: 0, col: 0, fiscalFim: 0, valor: 0 };
      for (let i = 0; i < N; i++) {
        let e = criarPartida(cenario, `exp-${i}`, PAPEIS_COM_PAR);
        while (e.status === 'em_andamento') e = resolverEtapa(e, dados, pol(e)).estado;
        if (e.status === 'encerrada') {
          s.fim++; if (e.resultado.reeleito) s.reel++; if (e.resultado.vitoriaColetivaPossivel) s.col++;
          s.fiscalFim += e.trilhas.fiscal; s.valor += Object.values(e.trilhas.valor).reduce((a, b) => a + b, 0) / 3;
        } else {
          if (e.resultado.trilhas.includes('fiscal')) s.df++;
          if (e.resultado.trilhas.includes('legitimidade')) s.dl++;
          if (e.ano === 1) s.a1++;
        }
      }
      const med = (x) => (s.fim ? (x / s.fim).toFixed(1) : '—');
      console.log(`| ${fiscal} | ${nomeRegra} | ${pct(s.fim)} | ${pct(s.df)} | ${pct(s.dl)} | ${pct(s.a1)} | ${pct(s.reel)} | ${pct(s.col)} | ${med(s.fiscalFim)} | ${med(s.valor)} |`);
    }
  }
}
