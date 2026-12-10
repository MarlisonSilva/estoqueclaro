// Previsão de consumo mensal de um insumo: busca o histórico no banco e usa as regras puras.
import { prisma } from "@/lib/db";
import { inicioDoMes } from "@/lib/fuso";
import type { TipoMovimentacao } from "@/lib/regras/estoque";
import { agruparPorMes, analisarPrevisao, MESES_HISTORICO, Z_PADRAO } from "@/lib/regras/previsao";

const TIPOS_CONSUMO = ["SAIDA_PRODUCAO", "PERDA", "ESTORNO"];

/** Previsão do insumo com os últimos `meses` meses completos. Null se o insumo não existe. */
export async function previsaoDoInsumo(insumoId: number, { hoje = new Date(), meses = MESES_HISTORICO, z = Z_PADRAO } = {}) {
  const inicio = inicioDoMes(hoje, -meses);
  const fim = inicioDoMes(hoje); // exclusivo: mês atual está incompleto
  const insumo = await prisma.insumo.findUnique({
    where: { id: insumoId },
    include: { movimentacoes: { where: { tipo: { in: TIPOS_CONSUMO }, data: { gte: inicio, lt: fim } }, select: { tipo: true, quantidade: true, data: true } } },
  });
  if (!insumo) return null;
  return analisarPrevisao(
    agruparPorMes(insumo.movimentacoes.map((m) => ({ ...m, tipo: m.tipo as TipoMovimentacao })), hoje, meses),
    insumo.quantidadeEstoque,
    insumo.estoqueMinimo,
    hoje,
    z,
  );
}
