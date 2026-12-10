import { describe, expect, it } from "vitest";
import { lotesEmEstoque, lotesEmRisco } from "./validade";

const d = (dia: number) => new Date(2026, 11, dia, 12);
const HOJE = d(1);

describe("lotesEmEstoque", () => {
  it("FIFO: o saldo vem das compras mais recentes, mais antigo primeiro", () => {
    const lotes = lotesEmEstoque(
      [
        { data: d(1), validade: null, quantidade: 100 },
        { data: d(3), validade: d(20), quantidade: 50 },
        { data: d(2), validade: d(15), quantidade: 40 },
      ],
      70,
    );
    expect(lotes.map((l) => l.quantidade)).toEqual([20, 50]); // 20 do lote do dia 2, 50 do dia 3
    expect(lotes[0].validade).toEqual(d(15));
  });

  it("saldo zero: nenhum lote", () => {
    expect(lotesEmEstoque([{ data: d(1), validade: d(9), quantidade: 10 }], 0)).toEqual([]);
  });
});

describe("lotesEmRisco", () => {
  it("vence 2 dias depois de acabar: ainda alerta (margem de 7 dias)", () => {
    // 10 un, 1 un/dia: acaba dia 11; vence dia 13 ≤ 11 + 7
    const r = lotesEmRisco([{ data: d(1), validade: d(13), quantidade: 10 }], 1, HOJE);
    expect(r).toHaveLength(1);
    expect(r[0].acabaEm).toEqual(d(11));
  });

  it("vence mais de 7 dias depois de acabar: sem alerta", () => {
    expect(lotesEmRisco([{ data: d(1), validade: d(19), quantidade: 10 }], 1, HOJE)).toEqual([]);
  });

  it("o segundo lote só começa depois do primeiro", () => {
    const lotes = [
      { data: d(1), validade: null, quantidade: 10 },
      { data: d(2), validade: d(22), quantidade: 10 },
    ];
    // segundo lote acaba dia 21: 22 ≤ 28 → alerta
    expect(lotesEmRisco(lotes, 1, HOJE)).toHaveLength(1);
    // com o dobro do consumo acaba dia 11: 22 > 18 → ok
    expect(lotesEmRisco(lotes, 2, HOJE)).toEqual([]);
  });

  it("sem consumo, lote com validade está em risco; vencido é marcado", () => {
    const r = lotesEmRisco([{ data: d(1), validade: new Date(2026, 10, 20), quantidade: 5 }], 0, HOJE);
    expect(r[0].acabaEm).toBeNull();
    expect(r[0].vencido).toBe(true);
  });
});
