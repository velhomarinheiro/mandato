// Bot dos Parceiros (R-11). Perfis:
// - oportunista: oferece preço baixo para ganhar contratos, aceitando mais risco.
// - confiavel: mantém o preço normal e o risco menor.
import { nomeCarta, listar } from './comum.js';

export const PERFIS_PAR = ['oportunista', 'confiavel'];

/** Decide pelos Parceiros na etapa do menu. */
export function decidirPAR(visao, menu, dados, perfil = 'confiavel') {
  if (menu.etapa !== 'execucao') return { decisao: {}, explicacao: 'Sem decisão nesta etapa.' };
  if (perfil === 'confiavel' || menu.maximo < 1) {
    return { decisao: { precoBaixo: [] }, explicacao: 'Mantive o preço normal nos contratos: qualidade antes de volume.' };
  }
  // Prioriza contratos das áreas com mais orçamento visível? O PAR não vê o orçamento selado: escolhe pela ordem do catálogo.
  const precoBaixo = menu.precoBaixo.slice(0, menu.maximo);
  return {
    decisao: { precoBaixo },
    explicacao: `Ofereci preço baixo em ${listar(precoBaixo.map((id) => nomeCarta(dados, id)))} para ganhar os contratos.`,
  };
}
