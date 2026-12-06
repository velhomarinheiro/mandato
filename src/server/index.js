// Ponto de entrada (npm start). Com DATABASE_URL usa Postgres; sem ela, memória (só desenvolvimento).
import { carregarDados, carregarReferencias } from '../dados/carregar.js';
import { criarRepositorioMemoria } from './repositorio/memoria.js';
import { criarRepositorioPostgres } from './repositorio/postgres.js';
import { criarServico } from './servico.js';
import { criarApp } from './app.js';

export async function iniciar({ porta = Number(process.env.PORT ?? 3000), databaseUrl = process.env.DATABASE_URL } = {}) {
  const dados = await carregarDados();
  const referencias = await carregarReferencias();
  const repositorio = databaseUrl
    ? criarRepositorioPostgres({ connectionString: databaseUrl, ssl: process.env.PGSSLMODE === 'disable' ? false : databaseUrl.includes('render.com') ? { rejectUnauthorized: false } : undefined })
    : criarRepositorioMemoria();
  await repositorio.inicializar();
  if (repositorio.tipo === 'memoria') console.warn('AVISO: sem DATABASE_URL, as salas ficam só em memória e somem ao reiniciar.');
  const servico = criarServico({ repositorio, dados, referencias });
  const { http, io } = criarApp({ servico });
  await new Promise((ok) => http.listen(porta, ok));
  console.log(`MANDATO no ar na porta ${http.address().port} (repositório: ${repositorio.tipo})`);

  /** Desligamento limpo (o Render manda SIGTERM a cada deploy): para os alarmes, fecha conexões e o banco. */
  let encerrando = null;
  function encerrar() {
    encerrando ??= (async () => {
      servico.encerrar();
      io.close();
      await new Promise((ok) => (http.listening ? http.close(() => ok()) : ok()));
      await repositorio.encerrar?.();
    })();
    return encerrando;
  }
  return { http, io, repositorio, servico, encerrar };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const servidor = await iniciar();
  for (const sinal of ['SIGTERM', 'SIGINT']) {
    process.once(sinal, async () => {
      console.log(`${sinal} recebido: encerrando o MANDATO.`);
      await servidor.encerrar();
      process.exit(0);
    });
  }
}
