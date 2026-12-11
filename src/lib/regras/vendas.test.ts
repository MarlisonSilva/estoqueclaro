import { describe, expect, it } from "vitest";
import { sugestaoPreco, variacaoAnual } from "./vendas";

describe("variacaoAnual", () => {
  const hoje = new Date(2026, 11, 10); // dez/2026 → últimos 3 meses completos: set–nov/2026
  const v = (ano: number, mes: number, quantidade: number) => ({ data: new Date(ano, mes, 15), quantidade });

  it("compara com os mesmos meses do ano anterior e ignora o mês atual", () => {
    const r = variacaoAnual([v(2026, 9, 30), v(2026, 10, 30), v(2026, 11, 999), v(2025, 9, 40), v(2025, 10, 40)], hoje);
    expect(r).toBeCloseTo(60 / 80 - 1, 10); // −25%
  });

  it("sem vendas na base: null", () => {
    expect(variacaoAnual([v(2026, 10, 5)], hoje)).toBeNull();
  });
});

describe("sugestaoPreco", () => {
  // custo 20, meta 50% → preço da meta 40
  const base = { custo: 20, margemAlvo: 0.5, vendasRecentes: 30 };

  it("abaixo da meta: sobe para o preço da meta", () => {
    expect(sugestaoPreco({ ...base, preco: 30, variacao: 0 })).toEqual({ tipo: "AUMENTAR", preco: 40, motivo: "Margem abaixo da meta" });
  });

  it("preço abaixo do custo: prejuízo", () => {
    expect(sugestaoPreco({ ...base, preco: 18, variacao: null }).motivo).toBe("Vende com prejuízo");
  });

  it("vendas caindo com folga: promoção que mantém a meta, no máximo 15%", () => {
    // preço 44: desconto até a meta = 1 − 40/44 = 9%
    expect(sugestaoPreco({ ...base, preco: 44, variacao: -0.2 })).toMatchObject({ tipo: "PROMOCAO", desconto: 0.09, preco: 40.04 });
    expect(sugestaoPreco({ ...base, preco: 80, variacao: -0.2 })).toMatchObject({ tipo: "PROMOCAO", desconto: 0.15, preco: 68 });
  });

  it("vendas caindo sem folga de margem: mantém (desconto tiraria da meta)", () => {
    expect(sugestaoPreco({ ...base, preco: 41, variacao: -0.3 })).toEqual({ tipo: "MANTER", motivo: "Vendas caindo, mas um desconto tiraria a margem da meta" });
  });

  it("margem baixa nunca recebe promoção, mesmo com vendas caindo", () => {
    expect(sugestaoPreco({ ...base, preco: 30, variacao: -0.5 }).tipo).toBe("AUMENTAR");
  });

  it("demanda em alta com margem abaixo da meta: aumentar, com motivo da demanda", () => {
    expect(sugestaoPreco({ ...base, preco: 30, variacao: 0.3 })).toMatchObject({ tipo: "AUMENTAR", motivo: "Demanda em alta e margem abaixo da meta" });
  });

  it("sem vendas nos últimos 3 meses: sinaliza, sem desconto", () => {
    expect(sugestaoPreco({ ...base, preco: 80, variacao: -1, vendasRecentes: 0 }).tipo).toBe("PARADO");
  });

  it("sem histórico do ano anterior: mantém", () => {
    expect(sugestaoPreco({ ...base, preco: 50, variacao: null })).toEqual({ tipo: "MANTER", motivo: "Sem histórico do ano anterior para comparar" });
  });

  it("vendas em alta: reajuste de 5%", () => {
    expect(sugestaoPreco({ ...base, preco: 50, variacao: 0.2 })).toMatchObject({ tipo: "REAJUSTE", preco: 52.5 });
  });
});
