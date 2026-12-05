// Ponto de entrada (npm start). Com DATABASE_URL usa Postgres; sem ela, memória (só desenvolvimento).
import { carregarDados } from '../dados/carregar.js';
import { criarRepositorioMemoria } from './repositorio/memoria.js';
import { criarRepositorioPostgres } from './repositorio/postgres.js';
import { criarServico } from './servico.js';
import { criarApp } from './app.js';

export async function iniciar({ porta = Number(process.env.PORT ?? 3000), databaseUrl = process.env.DATABASE_URL } = {}) {
  const dados = await carregarDados();
  const repositorio = databaseUrl
    ? criarRepositorioPostgres({ connectionString: databaseUrl, ssl: process.env.PGSSLMODE === 'disable' ? false : databaseUrl.includes('render.com') ? { rejectUnauthorized: false } : undefined })
    : criarRepositorioMemoria();
  await repositorio.inicializar();
  if (repositorio.tipo === 'memoria') console.warn('AVISO: sem DATABASE_URL, as salas ficam só em memória e somem ao reiniciar.');
  const servico = criarServico({ repositorio, dados });
  const { http, io } = criarApp({ servico });
  await new Promise((ok) => http.listen(porta, ok));
  console.log(`MANDATO no ar na porta ${http.address().port} (repositório: ${repositorio.tipo})`);
  return { http, io, repositorio, servico };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await iniciar();
}
