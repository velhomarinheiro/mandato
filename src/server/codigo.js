// Códigos de sala (6 letras) e credenciais anônimas. Usa crypto do Node: fica fora do motor.
import { randomInt, randomBytes, createHash } from 'node:crypto';

/** Letras sem I e O, para não confundir com 1 e 0 ao ditar o código em sala de aula. */
export const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export const TAMANHO_CODIGO = 6;

export function gerarCodigo(sortear = randomInt) {
  let codigo = '';
  for (let i = 0; i < TAMANHO_CODIGO; i++) codigo += ALFABETO_CODIGO[sortear(ALFABETO_CODIGO.length)];
  return codigo;
}

/** Normaliza o que o aluno digitou: maiúsculas, sem espaços nem hífens. Devolve null se inválido. */
export function normalizarCodigo(texto) {
  const c = String(texto ?? '').toUpperCase().replace(/[\s-]/g, '');
  return new RegExp(`^[${ALFABETO_CODIGO}]{${TAMANHO_CODIGO}}$`).test(c) ? c : null;
}

/** Credencial secreta entregue ao navegador; o servidor guarda só o hash. */
export function gerarToken() {
  return randomBytes(24).toString('base64url');
}

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

/** Identificador anônimo de jogador (dados pessoais: nunca o nome do aluno). */
export function gerarIdAnonimo() {
  return `j-${randomBytes(4).toString('hex')}`;
}
