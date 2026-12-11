// Previsões mensais: consumo de insumos e demanda de produtos. O banco agrega por mês; as regras puras preveem.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { FUSO, inicioDoMes } from "@/lib/fuso";
import { agruparPorMes, analisarPrevisao, MESES_HISTORICO, type PontoSerie } from "@/lib/regras/previsao";

type LinhaMes = { id: number; mes: string; total: number };

/** "AAAA-MM" → instante no meio do mês, para `agruparPorMes` cair no mês certo em qualquer fuso. */
const meioDoMes = (mes: string) => new Date(`${mes}-15T15:00:00Z`);

/** Linhas agregadas → série mensal por id (meses sem movimento = 0). */
function seriesPorId(linhas: LinhaMes[], hoje: Date, meses: number) {
  const porId = new Map<number, LinhaMes[]>();
  for (const l of linhas) porId.set(l.id, [...(porId.get(l.id) ?? []), l]);
  const series = new Map<number, PontoSerie[]>();
  for (const [id, ls] of porId) {
    series.set(id, agruparPorMes(ls.map((l) => ({ tipo: "SAIDA_PRODUCAO", quantidade: l.total, data: meioDoMes(l.mes) })), hoje, meses));
  }
  return series;
}

/**
 * Consumo mensal líquido (saída + perda − estorno) dos `meses` meses completos, por insumo.
 * Uma consulta agregada no banco: o painel não precisa trazer milhares de movimentações.
 */
export async function seriesDeConsumo(hoje = new Date(), insumoId?: number, meses = MESES_HISTORICO) {
  const linhas = await prisma.$queryRaw<LinhaMes[]>`
    SELECT "insumoId" AS id,
           to_char(("data" AT TIME ZONE 'UTC') AT TIME ZONE ${FUSO}, 'YYYY-MM') AS mes,
           SUM(CASE WHEN tipo = 'ESTORNO' THEN -quantidade ELSE quantidade END)::float AS total
    FROM "Movimentacao"
    WHERE tipo IN ('SAIDA_PRODUCAO', 'PERDA', 'ESTORNO')
      AND "data" >= ${inicioDoMes(hoje, -meses)} AND "data" < ${inicioDoMes(hoje)}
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
