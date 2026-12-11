// Previsões mensais: consumo de insumos e demanda de produtos. O banco agrega por mês; as regras puras preveem.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { FUSO, inicioDoMes, partesNaLoja } from "@/lib/fuso";
import { agruparPorMes, analisarPrevisao, MESES_HISTORICO, type PontoSerie } from "@/lib/regras/previsao";

type LinhaMes = { id: number; mes: string; total: number };

/** "AAAA-MM" → instante no meio do mês, para `agruparPorMes` cair no mês certo em qualquer fuso. */
const meioDoMes = (mes: string) => new Date(`${mes}-15T15:00:00Z`);

/** Meses completos de "AAAA-MM" até o mês anterior ao de `hoje` (inclusive). */
function mesesDesde(mes: string, hoje: Date) {
  const { ano, mes: m } = partesNaLoja(hoje);
  const [a0, m0] = mes.split("-").map(Number);
  return (ano - a0) * 12 + (m - m0);
}

/**
 * Linhas agregadas → série mensal por id (meses sem movimento = 0).
 * Sem `meses`: cada série começa no primeiro mês com valor positivo do id (histórico inteiro, sem zeros à frente).
 */
function seriesPorId(linhas: LinhaMes[], hoje: Date, meses?: number) {
  const porId = new Map<number, LinhaMes[]>();
  for (const l of linhas) porId.set(l.id, [...(porId.get(l.id) ?? []), l]);
  const series = new Map<number, PontoSerie[]>();
  for (const [id, ls] of porId) {
    const positivos = ls.filter((l) => l.total > 0).map((l) => l.mes).sort();
    const n = meses ?? (positivos.length > 0 ? mesesDesde(positivos[0], hoje) : MESES_HISTORICO);
    series.set(id, agruparPorMes(ls.map((l) => ({ tipo: "SAIDA_PRODUCAO", quantidade: l.total, data: meioDoMes(l.mes) })), hoje, n));
  }
  return series;
}

/**
 * Consumo mensal líquido (saída + perda − estorno) por insumo, uma consulta agregada no banco.
 * Sem `meses`: todo o histórico desde o primeiro consumo do insumo. O consumo da loja é estável e ruidoso,
 * então série longa deixa a suavização com α baixo (média longa) vencer em vez de médias curtas que oscilam.
 */
export async function seriesDeConsumo(hoje = new Date(), insumoId?: number, meses?: number) {
  const linhas = await prisma.$queryRaw<LinhaMes[]>`
    SELECT "insumoId" AS id,
           to_char(("data" AT TIME ZONE 'UTC') AT TIME ZONE ${FUSO}, 'YYYY-MM') AS mes,
           SUM(CASE WHEN tipo = 'ESTORNO' THEN -quantidade ELSE quantidade END)::float AS total
    FROM "Movimentacao"
    WHERE tipo IN ('SAIDA_PRODUCAO', 'PERDA', 'ESTORNO')
      AND "data" < ${inicioDoMes(hoje)}
      ${meses ? Prisma.sql`AND "data" >= ${inicioDoMes(hoje, -meses)}` : Prisma.empty}
      ${insumoId ? Prisma.sql`AND "insumoId" = ${insumoId}` : Prisma.empty}
    GROUP BY 1, 2`;
  return seriesPorId(linhas, hoje, meses);
}

/** Unidades pedidas por mês (data do pedido, sem cancelados) por produto: a demanda, não o faturamento. */
export async function seriesDeDemanda(hoje = new Date(), produtoId?: number, meses = MESES_HISTORICO) {
  const linhas = await prisma.$queryRaw<LinhaMes[]>`
    SELECT "produtoId" AS id,
           to_char(("criadoEm" AT TIME ZONE 'UTC') AT TIME ZONE ${FUSO}, 'YYYY-MM') AS mes,
           SUM(quantidade)::float AS total
    FROM "Pedido"
    WHERE status <> 'CANCELADO'
      AND "criadoEm" >= ${inicioDoMes(hoje, -meses)} AND "criadoEm" < ${inicioDoMes(hoje)}
      ${produtoId ? Prisma.sql`AND "produtoId" = ${produtoId}` : Prisma.empty}
    GROUP BY 1, 2`;
  return seriesPorId(linhas, hoje, meses);
}

/** Série vazia (todos os meses 0) para quem não tem movimento. */
export const serieVazia = (hoje: Date, meses = MESES_HISTORICO) => agruparPorMes([], hoje, meses);

export async function previsaoDoInsumo(insumoId: number, hoje = new Date()) {
  const s = await seriesDeConsumo(hoje, insumoId);
  return analisarPrevisao(s.get(insumoId) ?? serieVazia(hoje), hoje);
}

export async function previsaoDoProduto(produtoId: number, hoje = new Date()) {
  const s = await seriesDeDemanda(hoje, produtoId);
  return analisarPrevisao(s.get(produtoId) ?? serieVazia(hoje), hoje);
}
