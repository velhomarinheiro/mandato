// Repositório de eventos em memória: testes e desenvolvimento local sem banco.
// Mesma interface do repositório Postgres.
export function criarRepositorioMemoria() {
  const salas = new Map();
  return {
    tipo: 'memoria',
    async inicializar() {},
    /** Cria a sala com o primeiro evento. Devolve false se o código já existe. */
    async criarSala(codigo, evento) {
      if (salas.has(codigo)) return false;
      salas.set(codigo, [structuredClone(evento)]);
      return true;
    },
    /** Anexa eventos a partir de `seqEsperada` (concorrência otimista). */
    async anexar(codigo, seqEsperada, eventos) {
      const lista = salas.get(codigo);
      if (!lista) throw new Error(`sala inexistente: ${codigo}`);
      if (lista.length !== seqEsperada) throw new Error(`conflito de versão na sala ${codigo}`);
      lista.push(...eventos.map((e) => structuredClone(e)));
    },
    /** Eventos da sala em ordem, ou null. */
    async carregar(codigo) {
      const lista = salas.get(codigo);
      return lista ? structuredClone(lista) : null;
    },
    /** Códigos de todas as salas, em ordem alfabética (exportação). */
    async listarSalas() {
      return [...salas.keys()].sort();
    },
    async encerrar() {},
  };
}
