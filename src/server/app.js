// Express + Socket.IO. O cliente só envia intenções; o serviço valida com o motor (regra de ouro 4)
// e cada socket recebe apenas a visão do seu papel (regra de ouro 5).
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { ErroDeSala } from './sala.js';

const PASTA_PUBLICA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');

const STATUS_HTTP = { invalido: 400, nao_autorizado: 401, nao_encontrado: 404, conflito: 409 };

function respostaDeErro(err) {
  if (err instanceof ErroDeSala) return { status: STATUS_HTTP[err.codigo] ?? 400, corpo: { erro: err.message, codigo: err.codigo } };
  return { status: 500, corpo: { erro: 'erro interno do servidor', codigo: 'interno' } };
}

const tokenDoCabecalho = (req) => (req.get('authorization') ?? '').replace(/^Bearer\s+/i, '') || null;

export function criarApp({ servico, registrarErro = (err) => console.error(err) }) {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const rota = (fn) => async (req, res) => {
    try {
      res.json(await fn(req));
    } catch (err) {
      const { status, corpo } = respostaDeErro(err);
      if (status === 500) registrarErro(err);
      res.status(status).json(corpo);
    }
  };

  app.get('/saude', (req, res) => res.json({ ok: true }));
  app.post('/api/salas', rota(async (req) => servico.criarSala({ papeis: req.body?.papeis, semente: req.body?.semente, professorArbitra: req.body?.professorArbitra })));
  app.get('/api/catalogo', rota(async () => servico.catalogo()));
  app.get('/api/salas/:codigo', rota((req) => servico.resumo(req.params.codigo)));
  app.post('/api/salas/:codigo/entrar', rota((req) => servico.entrar(req.params.codigo, req.body?.papel)));
  app.get('/api/salas/:codigo/visao', rota((req) => servico.pacote(req.params.codigo, tokenDoCabecalho(req))));
  app.post('/api/salas/:codigo/decisoes', rota((req) => servico.decidir(req.params.codigo, tokenDoCabecalho(req), req.body?.decisao)));
  app.post('/api/salas/:codigo/avancar', rota((req) => servico.forcarAvanco(req.params.codigo, tokenDoCabecalho(req))));
  app.use(express.static(PASTA_PUBLICA));

  const http = createServer(app);
  const io = new Server(http);

  // Conexão: auth { codigo, token }. Cada socket entra no canal da sala e guarda seu papel.
  io.use(async (socket, next) => {
    try {
      const { codigo, token } = socket.handshake.auth ?? {};
      const id = await servico.identificar(codigo, token);
      socket.data = { ...id, token };
      next();
    } catch (err) {
      next(new Error(respostaDeErro(err).corpo.erro));
    }
  });

  async function enviarVisao(socket) {
    try {
      socket.emit('visao', await servico.pacote(socket.data.codigo, socket.data.token));
    } catch (err) {
      socket.emit('erro', respostaDeErro(err).corpo);
    }
  }

  io.on('connection', (socket) => {
    socket.join(`sala:${socket.data.codigo}`);
    enviarVisao(socket);
    // O callback de confirmação é sempre o último argumento (o payload pode faltar).
    const responder = (fn) => async (...args) => {
      const cb = typeof args.at(-1) === 'function' ? args.pop() : () => {};
      const payload = args[0];
      try {
        await fn(payload);
        cb({ ok: true });
      } catch (err) {
        const { status, corpo } = respostaDeErro(err);
        if (status === 500) registrarErro(err);
        cb({ ok: false, ...corpo });
      }
    };
    socket.on('decidir', responder((payload) => servico.decidir(socket.data.codigo, socket.data.token, payload?.decisao)));
    socket.on('avancar', responder(() => servico.forcarAvanco(socket.data.codigo, socket.data.token)));
  });

  // A cada mudança, cada socket da sala recebe a visão nova do seu próprio papel.
  servico.aoMudar(async (codigo) => {
    for (const socket of await io.in(`sala:${codigo}`).fetchSockets()) enviarVisao(socket);
  });

  return { app, http, io };
}
