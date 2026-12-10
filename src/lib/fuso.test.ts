import { describe, expect, it } from "vitest";
import { dataHora, paraInputData } from "./formatacao";
import { dataNaLoja, inicioDoMes, instanteNaLoja, partesNaLoja } from "./fuso";
import { resumoMensal } from "./regras/financeiro";
import { agruparPorMes } from "./regras/previsao";

// 31/out às 22h30 em São Paulo; em UTC já é 1º/nov.
const noiteDoDia31 = new Date("2026-11-01T01:30:00Z");

describe("fuso da loja", () => {
  it("lê o dia e a hora de São Paulo, não os do servidor", () => {
    expect(partesNaLoja(noiteDoDia31)).toMatchObject({ ano: 2026, mes: 10, dia: 31, hora: 22, minuto: 30 });
    expect(paraInputData(noiteDoDia31)).toBe("2026-10-31");
    expect(dataHora(noiteDoDia31)).toContain("22:30");
  });

  it("converte relógio da loja em instante", () => {
    expect(instanteNaLoja(2026, 10, 31, 22, 30)).toEqual(noiteDoDia31);
    expect(dataNaLoja("2026-10-31", 12)).toEqual(new Date("2026-10-31T15:00:00Z"));
    expect(dataNaLoja("ontem").getTime()).toBeNaN();
  });

  it("vira o mês à meia-noite de São Paulo", () => {
    expect(inicioDoMes(noiteDoDia31)).toEqual(new Date("2026-10-01T03:00:00Z"));
    expect(inicioDoMes(noiteDoDia31, -10)).toEqual(new Date("2025-12-01T03:00:00Z"));
  });

  it("venda da noite do dia 31 fica no mês certo", () => {
    const r = resumoMensal([{ data: noiteDoDia31, valor: 100 }], [], noiteDoDia31, 1);
    expect(r[0]).toMatchObject({ mes: "2026-10", ganhos: 100 });
  });

  it("consumo da noite do dia 31 fica no mês certo da previsão", () => {
    const serie = agruparPorMes([{ tipo: "PERDA", quantidade: 3, data: noiteDoDia31 }], new Date("2026-11-15T12:00:00Z"), 1);
    expect(serie[0]).toMatchObject({ mes: "2026-10", valor: 3 });
  });
});
