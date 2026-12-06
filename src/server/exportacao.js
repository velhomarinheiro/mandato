// Exportação e importação do log de eventos das salas. Serve para trocar de banco
// (o Postgres gratuito do Render expira em 30 dias) e para guardar as partidas do semestre.
// O arquivo leva os eventos como estão: identificadores anônimos e hashes dos tokens, nunca tokens.

export const VERSAO_EXPORTACAO = 1;

/** Lê todas as salas do repositório. `agora` vem de fora (sem relógio aqui). */
export async function exportarSalas(repositorio, { agora } = {}) {
  const salas = [];
  for (const codigo of await repositorio.listarSalas()) {
    salas.push({ codigo, eventos: await repositorio.carregar(codigo) });
  }
  return { formato: 'mandato-log', versao: VERSAO_EXPORTACAO, exportadoEm: agora ?? null, salas };
}

/**
 * Grava num repositório as salas exportadas. Salas que já existem no destino são puladas
 * (o código é único); devolve quantas foram importadas e quais foram puladas.
 */
export async function importarSalas(repositorio, exportacao) {
  if (exportacao?.formato !== 'mandato-log') throw new Error('arquivo não é uma exportação do MANDATO');
  if (exportacao.versao !== VERSAO_EXPORTACAO) throw new Error(`versão de exportação não suportada: ${exportacao.versao}`);
  const resultado = { importadas: 0, puladas: [] };
  for (const { codigo, eventos } of exportacao.salas) {
    if (!eventos?.length) continue;
    const [primeiro, ...resto] = eventos;
    if (!(await repositorio.criarSala(codigo, primeiro))) { resultado.puladas.push(codigo); continue; }
    if (resto.length) await repositorio.anexar(codigo, 1, resto);
    resultado.importadas += 1;
  }
  return resultado;
}
