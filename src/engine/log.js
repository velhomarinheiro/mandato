// Log de eventos (regra de ouro 7). Cada evento diz quem pode vê-lo:
// ['todos'], uma lista de papéis ou ['ARB'] (só o árbitro).

/**
 * Acrescenta um evento ao log da cópia de estado recebida e devolve o evento.
 * Uso interno: só deve receber uma cópia criada pela própria função do motor.
 */
export function registrarNaCopia(copia, tipo, dados = {}, visivel = ['todos']) {
  const evento = {
    seq: copia.log.length,
    ano: copia.ano,
    fase: copia.fase ?? null,
    tipo,
    visivel: [...visivel],
    dados: structuredClone(dados),
  };
  copia.log.push(evento);
  return evento;
}
