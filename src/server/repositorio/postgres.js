// Repositório de eventos no Postgres (Render). Uma linha por evento de sala;
// a chave (codigo, seq) garante a ordem e barra escritas concorrentes.
import pg from 'pg';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS sala_eventos (
  codigo    text        NOT NULL,
  seq       integer     NOT NULL,
  tipo      text        NOT NULL,
  dados     jsonb       NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (codigo, seq)
);`;

export function criarRepositorioPostgres({ connectionString, ssl } = {}) {
  const pool = new pg.Pool({ connectionString, ssl });
  return {
    tipo: 'postgres',
    async inicializar() {
      await pool.query(ESQUEMA);
    },
    async criarSala(codigo, evento) {
      const r = await pool.query(
        'INSERT INTO sala_eventos (codigo, seq, tipo, dados) VALUES ($1, 0, $2, $3) ON CONFLICT DO NOTHING',
        [codigo, evento.tipo, evento.dados],
      );
      return r.rowCount === 1;
    },
    async anexar(codigo, seqEsperada, eventos) {
      if (!eventos.length) return;
      const cliente = await pool.connect();
      try {
        await cliente.query('BEGIN');
        let seq = seqEsperada;
        for (const ev of eventos) {
          await cliente.query('INSERT INTO sala_eventos (codigo, seq, tipo, dados) VALUES ($1, $2, $3, $4)', [codigo, seq++, ev.tipo, ev.dados]);
        }
        await cliente.query('COMMIT');
      } catch (err) {
        await cliente.query('ROLLBACK');
        if (err.code === '23505') throw new Error(`conflito de versão na sala ${codigo}`);
        throw err;
      } finally {
        cliente.release();
      }
    },
    async carregar(codigo) {
      const r = await pool.query('SELECT tipo, dados FROM sala_eventos WHERE codigo = $1 ORDER BY seq', [codigo]);
      return r.rows.length ? r.rows.map(({ tipo, dados }) => ({ tipo, dados })) : null;
    },
    async listarSalas() {
      const r = await pool.query('SELECT DISTINCT codigo FROM sala_eventos ORDER BY codigo');
      return r.rows.map((x) => x.codigo);
    },
    async encerrar() {
      await pool.end();
    },
  };
}
