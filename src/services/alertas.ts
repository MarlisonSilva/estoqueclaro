// Alertas de estoque (semáforo e validade) e dados do painel, montados com as regras puras.
import { prisma } from "@/lib/db";
import { analisarInsumo, JANELA_CONSUMO_DIAS, ordenarPorUrgencia } from "@/lib/regras/alertas";
import type { TipoMovimentacao } from "@/lib/regras/estoque";
import { analisarPrevisao } from "@/lib/regras/previsao";
import { lotesEmEstoque, type Lote } from "@/lib/regras/validade";
import { desempenhoProdutos } from "./financeiro";
import { serieVazia, seriesDeConsumo } from "./previsao";

const TIPOS_CONSUMO = ["SAIDA_PRODUCAO", "PERDA", "ESTORNO"];

async function movimentosDaJanela(hoje: Date) {
  const inicio = new Date(hoje.getTime() - JANELA_CONSUMO_DIAS * 86400000);
  const movs = await prisma.movimentacao.findMany({
    where: { data: { gte: inicio, lte: hoje }, tipo: { in: TIPOS_CONSUMO } },
    select: { insumoId: true, tipo: true, quantidade: true, data: true, custoTotal: true },
  });
  const porInsumo = new Map<number, typeof movs>();
  for (const m of movs) porInsumo.set(m.insumoId, [...(porInsumo.get(m.insumoId) ?? []), m]);
  return porInsumo;
}

/** Compras (lotes) de cada insumo, para saber o que está em estoque e quando vence. */
async function entradasPorInsumo(insumoId?: number) {
  const entradas = await prisma.movimentacao.findMany({
    where: { tipo: "ENTRADA", insumoId },
    select: { insumoId: true, quantidade: true, data: true, validade: true },
  });
  const porInsumo = new Map<number, Lote[]>();
  for (const e of entradas) porInsumo.set(e.insumoId, [...(porInsumo.get(e.insumoId) ?? []), e]);
  return porInsumo;
}

/**
 * Insumos ativos (ou só `insumoId`) com previsão, semáforo e risco de validade, ordenados por urgência.
 * O consumo vem do melhor método de previsão; sem histórico para prever, da média dos últimos 30 dias.
 */
export async function analisarEstoque(hoje = new Date(), insumoId?: number) {
  const [insumos, porInsumo, entradas, series] = await Promise.all([
    prisma.insumo.findMany({ where: insumoId ? { id: insumoId } : { ativo: true } }),
    movimentosDaJanela(hoje),
    entradasPorInsumo(insumoId),
    seriesDeConsumo(hoje, insumoId),
  ]);
  return ordenarPorUrgencia(
    insumos.map((i) => {
      const previsao = analisarPrevisao(series.get(i.id) ?? serieVazia(hoje), hoje);
      const alerta = analisarInsumo(
        i,
        (porInsumo.get(i.id) ?? []).map((m) => ({ ...m, tipo: m.tipo as TipoMovimentacao })),
        hoje,
        lotesEmEstoque(entradas.get(i.id) ?? [], i.quantidadeEstoque),
        previsao.melhor && { mensal: previsao.previsoes[0].valor, metodo: previsao.melhor.nome },
      );
      return { ...alerta, previsao };
    }),
  );
}

export async function dadosDashboard(hoje = new Date()) {
  const [alertas, produtos, statusPedidos] = await Promise.all([
    analisarEstoque(hoje),
    desempenhoProdutos(hoje),
    prisma.pedido.groupBy({ by: ["status"], _count: true }),
  ]);
  const contagem = (s: string) => statusPedidos.find((x) => x.status === s)?._count ?? 0;

  return {
    alertas,
    cards: {
      valorEstoque: Math.round(alertas.reduce((s, a) => s + a.quantidadeEstoque * a.custoUnitario, 0) * 100) / 100,
      totalInsumos: alertas.length,
      emProducao: contagem("EM_PRODUCAO"),
      aguardandoArte: contagem("AGUARDANDO_ARTE"),
    },
    produtos: [...produtos].sort((a, b) => (b.margemReal ?? -1) - (a.margemReal ?? -1)),
  };
}
