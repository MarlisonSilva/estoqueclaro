// Integração: a agregação mensal no banco (SQL) respeita o fuso da loja e o sinal do estorno.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { seriesDeConsumo, seriesDeDemanda } from "./previsao";

async function limpar() {
  await prisma.movimentacao.deleteMany();
  await prisma.pedido.deleteMany();
  await prisma.fichaItem.deleteMany();
  await prisma.produto.deleteMany();
  await prisma.insumo.deleteMany();
}

beforeEach(limpar);
afterAll(async () => {
  await limpar();
  await prisma.$disconnect();
});

const HOJE = new Date("2026-12-10T15:00:00Z");

describe("seriesDeConsumo", () => {
  it("saída + perda − estorno por mês da loja; ignora entrada, ajuste e o mês atual", async () => {
    const i = await prisma.insumo.create({ data: { nome: "Papel", categoria: "Papel", unidade: "un", estoqueMinimo: 0, prazoEntregaDias: 5 } });
    const mov = (tipo: string, quantidade: number, data: string) =>
      prisma.movimentacao.create({ data: { insumoId: i.id, tipo, quantidade, custoUnitario: 1, custoTotal: quantidade, data: new Date(data) } });
    await mov("SAIDA_PRODUCAO", 10, "2026-11-10T12:00:00Z");
    await mov("PERDA", 2, "2026-11-11T12:00:00Z");
    await mov("ESTORNO", 3, "2026-11-12T12:00:00Z");
    await mov("ENTRADA", 99, "2026-11-12T12:00:00Z");
    await mov("AJUSTE", -5, "2026-11-12T12:00:00Z");
    // 01/11 01:00 UTC = 31/10 22:00 na loja: conta em outubro
    await mov("SAIDA_PRODUCAO", 7, "2026-11-01T01:00:00Z");
    await mov("SAIDA_PRODUCAO", 400, "2026-12-05T12:00:00Z"); // mês atual

    const serie = (await seriesDeConsumo(HOJE, i.id, 2)).get(i.id)!;
    expect(serie.map((p) => [p.rotulo, p.valor])).toEqual([
      ["out/2026", 7],
      ["nov/2026", 9],
    ]);
  });

  it("sem janela: histórico inteiro a partir do primeiro mês com consumo", async () => {
    const i = await prisma.insumo.create({ data: { nome: "Tinta", categoria: "Tinta", unidade: "ml", estoqueMinimo: 0, prazoEntregaDias: 5 } });
    const mov = (quantidade: number, data: string) =>
      prisma.movimentacao.create({ data: { insumoId: i.id, tipo: "SAIDA_PRODUCAO", quantidade, custoUnitario: 1, custoTotal: quantidade, data: new Date(data) } });
    await mov(4, "2025-08-10T12:00:00Z");
    await mov(6, "2026-11-10T12:00:00Z");

    const serie = (await seriesDeConsumo(HOJE, i.id)).get(i.id)!;
    expect(serie).toHaveLength(16); // ago/2025 … nov/2026
    expect(serie[0]).toMatchObject({ rotulo: "ago/2025", valor: 4 });
    expect(serie.at(-1)).toMatchObject({ rotulo: "nov/2026", valor: 6 });
  });
});

describe("seriesDeDemanda", () => {
  it("unidades pedidas por mês, sem cancelados", async () => {
    const p = await prisma.produto.create({ data: { nome: "Caneca", custoOperacional: 0, margemAlvo: 0.4 } });
    const ped = (quantidade: number, status: string, criadoEm: string) =>
      prisma.pedido.create({ data: { produtoId: p.id, quantidade, precoUnitario: 10, status, criadoEm: new Date(criadoEm) } });
    await ped(5, "CONCLUIDO", "2026-11-03T12:00:00Z");
    await ped(2, "AGUARDANDO_ARTE", "2026-11-20T12:00:00Z");
    await ped(9, "CANCELADO", "2026-11-21T12:00:00Z");

    const serie = (await seriesDeDemanda(HOJE, p.id, 1)).get(p.id)!;
    expect(serie.map((x) => x.valor)).toEqual([7]);
  });
});
