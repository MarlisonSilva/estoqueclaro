import { describe, expect, it } from "vitest";
import {
  agruparPorMes,
  ajustado,
  analisarPrevisao,
  dataQueAcaba,
  erros,
  holt,
  mediaMovel,
  melhorK,
  preverProximos,
  quantidadeCompra,
  suavizacaoExponencial,
} from "./previsao";

// Série de 8 meses feita para conferir à mão. Avaliação: meses 5 a 8 (Y = 40, 50, 30, 60).
const Y = [10, 20, 30, 20, 40, 50, 30, 60];
const HOJE = new Date(2026, 10, 22); // 22/nov/2026 → mês seguinte à série: nov/2026

describe("agruparPorMes", () => {
  it("soma saída + perda − estorno, ignora entrada/ajuste/mês atual e preenche 0", () => {
    const m = (tipo: string, quantidade: number, mes: number, dia = 10) => ({ tipo: tipo as never, quantidade, data: new Date(2026, mes, dia, 12) });
    const serie = agruparPorMes(
      [
        m("SAIDA_PRODUCAO", 10, 7), m("PERDA", 5, 7), m("ESTORNO", 3, 7), // ago = 12
        m("ENTRADA", 99, 8), m("AJUSTE", -50, 8), // set = 0
        m("SAIDA_PRODUCAO", 7, 9, 31), // out = 7
        m("SAIDA_PRODUCAO", 400, 10, 1), // nov (mês atual) fica de fora
      ],
      HOJE,
      3,
    );
    expect(serie.map((p) => p.rotulo)).toEqual(["ago/2026", "set/2026", "out/2026"]);
    expect(serie.map((p) => p.valor)).toEqual([12, 0, 7]);
  });

  it("estorno maior que o consumo do mês não gera valor negativo", () => {
    const serie = agruparPorMes([{ tipo: "ESTORNO", quantidade: 5, data: new Date(2026, 9, 3) }], HOJE, 1);
    expect(serie[0].valor).toBe(0);
  });
});

describe("mediaMovel", () => {
  it("k = 2 e k = 3 sobre os últimos meses", () => {
    expect(mediaMovel(Y, 2)).toBe(45); // (60 + 30) / 2
    expect(mediaMovel(Y, 3)).toBeCloseTo(140 / 3, 10); // (60 + 30 + 50) / 3
  });

  it("série menor que k não tem previsão", () => {
    expect(mediaMovel([5], 2)).toBeNull();
    expect(mediaMovel([], 3)).toBeNull();
  });

  it("valor ajustado começa no mês k + 1", () => {
    expect(ajustado(Y, 2)).toEqual([null, null, 15, 25, 25, 30, 45, 40]);
  });
});

describe("erros", () => {
  it("k = 2: EQM, RQEM, EAM e EPAM", () => {
    // erros: +15, +20, −15, +20
    const e = erros(Y, 2)!;
    expect(e.n).toBe(4);
    expect(e.eqm).toBe(312.5);
    expect(e.rqem).toBeCloseTo(Math.sqrt(312.5), 10);
    expect(e.eam).toBe(17.5);
    expect(e.epam).toBeCloseTo((15 / 40 + 20 / 50 + 15 / 30 + 20 / 60) / 4, 10); // ≈ 40,2%
  });

  it("k = 3: EQM = 2525/9 e EAM ≈ 15,83", () => {
    // erros: +50/3, +20, −20/3, +20
    const e = erros(Y, 3)!;
    expect(e.eqm).toBeCloseTo(2525 / 9, 10);
    expect(e.eam).toBeCloseTo(190 / 12, 10);
  });

  it("k = 4: EQM = 389,0625", () => {
    // erros: +20, +22,5, −5, +25
    expect(erros(Y, 4)!.eqm).toBe(389.0625);
  });

  it("EPAM ignora meses com Y = 0, mas EQM e EAM não", () => {
    // meses 5 e 6: Y = 0 (F = 4, erro −4) e Y = 4 (F = 2, erro +2)
    const e = erros([4, 4, 4, 4, 0, 4], 2)!;
    expect(e.n).toBe(2);
    expect(e.eqm).toBe(10);
    expect(e.eam).toBe(3);
    expect(e.epam).toBe(0.5); // só o mês com Y = 4: 2 / 4
  });

  it("EPAM é null se todos os meses avaliados são 0", () => {
    expect(erros([0, 0, 0, 0, 0, 0], 2)!.epam).toBeNull();
  });

  it("menos de 5 meses não tem como medir erro", () => {
    expect(erros([1, 2, 3, 4], 2)).toBeNull();
  });
});

describe("melhorK", () => {
  it("escolhe o k de menor EQM", () => {
    expect(melhorK([2, 3, 4].map((k) => erros(Y, k)))).toBe(3); // 280,6 < 312,5 < 389,1
  });

  it("sem dados, nenhum k", () => {
    expect(melhorK([null, null, null])).toBeNull();
  });
});

describe("preverProximos", () => {
  it("é recursiva: cada previsão entra na série", () => {
    // k = 2: (60+30)/2 = 45 → (45+60)/2 = 52,5 → (52,5+45)/2 = 48,75
    expect(preverProximos(Y, 2, 3)).toEqual([45, 52.5, 48.75]);
  });

  it("série menor que k não prevê nada", () => {
    expect(preverProximos([5], 2)).toEqual([]);
  });
});

describe("suavizacaoExponencial", () => {
  it("L(t) = α·Y(t) + (1−α)·L(t−1)", () => {
    // α = 0,5: L = 10 → 15 → 22,5
    expect(suavizacaoExponencial([10, 20, 30], 0.5)).toEqual({ ajustado: [null, 10, 15], previsao: 22.5 });
  });
});

describe("holt", () => {
  it("série linear: ajuste exato e previsão segue a tendência", () => {
    const h = holt([10, 20, 30, 40], 0.5, 0.5);
    expect(h.ajustado).toEqual([null, null, 30, 40]);
    expect(h.prever(2)).toEqual([50, 60]);
  });

  it("tendência de queda nunca prevê consumo negativo", () => {
    expect(holt([30, 20, 10, 0], 0.5, 0.5).prever(2)).toEqual([0, 0]);
  });
});

describe("quantidadeCompra", () => {
  const rqem3 = Math.sqrt(2525 / 9);

  it("compra = ⌈previsão + z × RQEM + mínimo − saldo⌉", () => {
    // 46,667 + 1,645 × 16,750 + 20 − 30 = 64,22 → 65
    expect(quantidadeCompra(140 / 3, rqem3, 30, 20)).toBe(65);
  });

  it("saldo maior que a necessidade: compra = 0", () => {
    expect(quantidadeCompra(140 / 3, rqem3, 500, 20)).toBe(0);
  });

  it("z = 0 desliga a margem", () => {
    expect(quantidadeCompra(45, 17.7, 20, 10, 0)).toBe(35);
  });
});

describe("dataQueAcaba", () => {
  it("consome mês a mês a previsão", () => {
    // 30/mês = 1/dia; 45 un → 45 dias
    expect(dataQueAcaba(45, [30], HOJE)).toEqual(new Date(HOJE.getTime() + 45 * 86400000));
  });

  it("sem consumo previsto não acaba", () => {
    expect(dataQueAcaba(10, [0, 0], HOJE)).toBeNull();
  });
});

describe("analisarPrevisao", () => {
  const serie = (y: number[]) => y.map((valor, i) => ({ mes: `m${i}`, rotulo: `m${i}`, valor }));

  it("série com tendência: Holt vence e prevê 3 meses", () => {
    const a = analisarPrevisao(serie([10, 20, 30, 40, 50, 60, 70, 80]), 100, 0, HOJE);
    expect(a.melhor!.nome).toMatch(/^Holt/);
    expect(a.melhor!.erros.eqm).toBeCloseTo(0, 10);
    expect(a.previsoes.map((p) => p.rotulo)).toEqual(["nov/2026", "dez/2026", "jan/2027"]);
    expect(a.previsoes[0].valor).toBeCloseTo(90, 6);
    expect(a.grafico).toHaveLength(11);
    expect(a.grafico[7].previsao).toBe(80); // tracejado ligado ao último mês real
  });

  it("compara média móvel, suavização e Holt, do menor ao maior erro", () => {
    const a = analisarPrevisao(serie(Y), 30, 20, HOJE);
    expect(a.modelos.map((m) => m.nome.split(" (")[0])).toEqual(expect.arrayContaining(["Média móvel", "Suavização exponencial", "Holt"]));
    const eqms = a.modelos.map((m) => m.erros.eqm);
    expect(eqms).toEqual([...eqms].sort((x, y) => x - y));
  });

  it("histórico curto: sem modelo, sem previsão, sem compra", () => {
    const a = analisarPrevisao(serie(Y.slice(0, 4)), 30, 20, HOJE);
    expect(a.melhor).toBeNull();
    expect(a.previsoes).toEqual([]);
    expect(a.compra).toBeNull();
    expect(a.acabaEm).toBeNull();
  });
});
