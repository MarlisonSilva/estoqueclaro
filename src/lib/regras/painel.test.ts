import { describe, expect, it } from "vitest";
import { analisarInsumo } from "./alertas";
import { linhasDeRisco } from "./painel";

const hoje = new Date("2026-06-30T12:00:00");
const dia = (n: number) => new Date(hoje.getTime() + n * 86400000);
const base = { unidade: "un", estoqueMinimo: 20, prazoEntregaDias: 10, custoUnitario: 2 };
const consumo2 = [{ tipo: "SAIDA_PRODUCAO" as const, quantidade: 60, data: dia(-5) }]; // 2 un/dia
const ins = (id: number, saldo: number, validade?: Date) =>
  analisarInsumo({ ...base, id, nome: String(id), quantidadeEstoque: saldo }, consumo2, hoje, validade ? [{ quantidade: saldo, data: dia(-10), validade }] : []);

describe("linhasDeRisco", () => {
  it("junta semáforo e validade num estado e ordena do mais grave", () => {
    const linhas = linhasDeRisco([ins(1, 500), ins(2, 25), ins(3, 500, dia(30)), ins(4, 0), ins(5, 500, dia(-2))], hoje);
    expect(linhas.map((l) => [l.id, l.estado])).toEqual([
      [5, "VENCIDO"],
      [4, "ZERADO"],
      [3, "VALIDADE"],
      [2, "AMARELO"],
      [1, "VERDE"],
    ]);
  });

  it("dá dias até acabar e até vencer na mesma escala", () => {
    const [l] = linhasDeRisco([ins(3, 500, dia(30))], hoje);
    expect(l.dias).toBe(250);
    expect(l.venceEm).toBe(30);
    expect(l.emRisco).toBeGreaterThan(0);
  });

  it("sem consumo, dias fica nulo", () => {
    const a = analisarInsumo({ ...base, id: 1, nome: "x", quantidadeEstoque: 30 }, [], hoje);
    expect(linhasDeRisco([a], hoje)[0].dias).toBeNull();
  });
});
