// Previsão de consumo mensal. Funções puras, sem banco.
// Três métodos competem: média móvel (k = 2, 3, 4), suavização exponencial simples e Holt (nível + tendência).
// Vence o de menor EQM nos mesmos meses avaliados.
// Consumo = SAIDA_PRODUCAO + PERDA − ESTORNO (mesma definição de alertas.ts).
import { inicioDoMes, partesNaLoja } from "../fuso";
import type { TipoMovimentacao } from "./estoque";

export const KS = [2, 3, 4] as const;
/** Índice (base 0) do primeiro mês avaliado: o mês 5. Com k = 4 é a primeira previsão possível. */
export const INICIO_AVALIACAO = 4;
export const MESES_HISTORICO = 12;
export const HORIZONTE_PADRAO = 3;
/** z = 1,645: nível de serviço de ~95% (unilateral). */
export const Z_PADRAO = 1.645;
const ALFAS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const BETAS = [0.1, 0.2, 0.3, 0.4, 0.5];
const DIA = 86400000;

type MovConsumo = { tipo: TipoMovimentacao; quantidade: number; data: Date };

export type PontoSerie = { mes: string; rotulo: string; valor: number };

const NOMES_MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const chave = (d: Date) => {
  const { ano, mes } = partesNaLoja(d);
  return `${ano}-${String(mes).padStart(2, "0")}`;
};
/** Ex.: "jan/2026". */
export const rotuloMes = (d: Date) => {
  const { ano, mes } = partesNaLoja(d);
  return `${NOMES_MES[mes - 1]}/${ano}`;
};
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

/**
 * Série mensal de consumo dos `meses` meses completos antes do mês de `hoje`
 * (o mês atual fica de fora: está incompleto). Mais antigo primeiro; mês sem consumo = 0.
 */
export function agruparPorMes(movs: MovConsumo[], hoje: Date, meses = MESES_HISTORICO): PontoSerie[] {
  const linhas = new Map<string, PontoSerie>();
  for (let i = meses; i >= 1; i--) {
    const d = inicioDoMes(hoje, -i);
    linhas.set(chave(d), { mes: chave(d), rotulo: rotuloMes(d), valor: 0 });
  }
  for (const m of movs) {
    const l = linhas.get(chave(m.data));
    if (!l) continue;
    if (m.tipo === "SAIDA_PRODUCAO" || m.tipo === "PERDA") l.valor += m.quantidade;
    else if (m.tipo === "ESTORNO") l.valor -= m.quantidade;
  }
  // Estorno de pedido de outro mês pode zerar o consumo líquido, nunca torná-lo negativo.
  return [...linhas.values()].map((l) => ({ ...l, valor: Math.max(0, l.valor) }));
}

// ---------------------------------------------------------------------------
// Média móvel simples
// ---------------------------------------------------------------------------

/** F(t+1) = [Y(t) + … + Y(t−k+1)] / k. Null se a série tem menos de k meses. */
export function mediaMovel(serie: number[], k: number): number | null {
  if (k < 1 || serie.length < k) return null;
  return serie.slice(-k).reduce((s, y) => s + y, 0) / k;
}

/** Valor ajustado: posição t guarda a previsão de Y(t) feita com os k meses anteriores (null antes disso). */
export function ajustado(serie: number[], k: number): (number | null)[] {
  return serie.map((_, t) => (t < k ? null : mediaMovel(serie.slice(0, t), k)));
}

/** Previsão recursiva: cada previsão entra na série para gerar a seguinte. */
export function preverProximos(serie: number[], k: number, n = HORIZONTE_PADRAO): number[] {
  const copia = [...serie];
  const saida: number[] = [];
  for (let i = 0; i < n; i++) {
    const f = mediaMovel(copia, k);
    if (f === null) break;
    saida.push(f);
    copia.push(f);
  }
  return saida;
}

// ---------------------------------------------------------------------------
// Suavização exponencial simples e Holt
// ---------------------------------------------------------------------------

/** SES: L(t) = α·Y(t) + (1−α)·L(t−1), L(0) = Y(0). Previsão de qualquer mês à frente = último nível. */
export function suavizacaoExponencial(serie: number[], alfa: number) {
  if (serie.length === 0) return { ajustado: [] as (number | null)[], previsao: null as number | null };
  const aj: (number | null)[] = [null];
  let nivel = serie[0];
  for (let t = 1; t < serie.length; t++) {
    aj.push(nivel);
    nivel = alfa * serie[t] + (1 - alfa) * nivel;
  }
  return { ajustado: aj, previsao: nivel };
}

/**
 * Holt (tendência linear): L(t) = α·Y(t) + (1−α)(L + T), T(t) = β(L(t) − L) + (1−β)T.
 * Começa com L(1) = Y(1), T(1) = Y(1) − Y(0). Previsão h meses à frente = L + h·T, nunca negativa.
 */
export function holt(serie: number[], alfa: number, beta: number) {
  if (serie.length < 2) return { ajustado: serie.map(() => null) as (number | null)[], prever: (): number[] => [] };
  const aj: (number | null)[] = [null, null];
  let nivel = serie[1];
  let tendencia = serie[1] - serie[0];
  for (let t = 2; t < serie.length; t++) {
    aj.push(nivel + tendencia);
    const novo = alfa * serie[t] + (1 - alfa) * (nivel + tendencia);
    tendencia = beta * (novo - nivel) + (1 - beta) * tendencia;
    nivel = novo;
  }
  const [L, T] = [nivel, tendencia];
  return { ajustado: aj, prever: (h: number) => Array.from({ length: h }, (_, i) => Math.max(0, L + (i + 1) * T)) };
}

// ---------------------------------------------------------------------------
// Erros e comparação
// ---------------------------------------------------------------------------

export type Erros = {
  /** Quantidade de meses avaliados. */
  n: number;
  eqm: number;
  rqem: number;
  eam: number;
  /** Fração (0,25 = 25%); ignora meses com Y = 0. Null se todos forem 0. */
  epam: number | null;
};

/** Erros de uma série ajustada, do mês 5 em diante (mesmo intervalo para todo método). Null se não há mês avaliável. */
export function errosDoAjuste(serie: number[], aj: (number | null)[]): Erros | null {
  let n = 0, soma2 = 0, somaAbs = 0, somaPerc = 0, nPerc = 0;
  for (let t = INICIO_AVALIACAO; t < serie.length; t++) {
    if (aj[t] == null) continue;
    const e = serie[t] - aj[t]!;
    n++;
    soma2 += e * e;
    somaAbs += Math.abs(e);
    if (serie[t] !== 0) {
      somaPerc += Math.abs(e) / serie[t];
      nPerc++;
    }
  }
  if (n === 0) return null;
  return { n, eqm: soma2 / n, rqem: Math.sqrt(soma2 / n), eam: somaAbs / n, epam: nPerc > 0 ? somaPerc / nPerc : null };
}

/** Erros da média móvel de ordem k. */
export function erros(serie: number[], k: number): (Erros & { k: number }) | null {
  const e = errosDoAjuste(serie, ajustado(serie, k));
  return e && { ...e, k };
}

/** k de menor EQM; empate fica com o menor k. */
export function melhorK(lista: ((Erros & { k: number }) | null)[]): number | null {
  let melhor: (Erros & { k: number }) | null = null;
  for (const e of lista) if (e && (!melhor || e.eqm < melhor.eqm)) melhor = e;
  return melhor?.k ?? null;
}

export type Modelo = {
  nome: string;
  ajustado: (number | null)[];
  erros: Erros;
  previsoes: number[];
};

/** Menor EQM de uma lista; empate fica com o primeiro (o mais simples). */
function menorEqm<T extends { erros: Erros | null }>(lista: T[]): T | null {
  let melhor: T | null = null;
  for (const m of lista) if (m.erros && (!melhor || m.erros.eqm < melhor.erros!.eqm)) melhor = m;
  return melhor;
}

/** Todos os métodos ajustados à série, cada um com seus melhores parâmetros. Lista vazia se a série é curta demais. */
export function compararModelos(serie: number[], horizonte = HORIZONTE_PADRAO): Modelo[] {
  const candidatos: { nome: string; ajustado: (number | null)[]; erros: Erros | null; previsoes: number[] }[] = [];

  for (const k of KS) {
    const aj = ajustado(serie, k);
    candidatos.push({ nome: `Média móvel (${k} meses)`, ajustado: aj, erros: errosDoAjuste(serie, aj), previsoes: preverProximos(serie, k, horizonte) });
  }

  const ses = menorEqm(
    ALFAS.map((a) => {
      const r = suavizacaoExponencial(serie, a);
      return { nome: `Suavização exponencial (α = ${fmt(a)})`, ajustado: r.ajustado, erros: errosDoAjuste(serie, r.ajustado), previsoes: r.previsao === null ? [] : Array(horizonte).fill(r.previsao) };
    }),
  );
  if (ses) candidatos.push(ses);

  const h = menorEqm(
    ALFAS.flatMap((a) =>
      BETAS.map((b) => {
        const r = holt(serie, a, b);
        return { nome: `Holt (α = ${fmt(a)}, β = ${fmt(b)})`, ajustado: r.ajustado, erros: errosDoAjuste(serie, r.ajustado), previsoes: r.prever(horizonte) };
      }),
    ),
  );
  if (h) candidatos.push(h);

  return candidatos.filter((c): c is Modelo => c.erros !== null && c.previsoes.length > 0);
}

// ---------------------------------------------------------------------------
// Decisão
// ---------------------------------------------------------------------------

/** compra = max(0, ⌈previsão + z × RQEM + estoque mínimo − saldo⌉) para o próximo mês. */
export function quantidadeCompra(previsao: number, rqem: number, saldo: number, estoqueMinimo: number, z = Z_PADRAO): number {
  // toFixed evita que ruído de ponto flutuante (ex.: 65,0000000001) suba a compra uma unidade.
  return Math.max(0, Math.ceil(Number((previsao + z * rqem + estoqueMinimo - saldo).toFixed(6))));
}

/**
 * Dia em que o saldo acaba consumindo a previsão de cada mês (30 dias por mês; depois do horizonte repete o último).
 * Null se não acaba em `mesesMax` meses.
 */
export function dataQueAcaba(saldo: number, previsoes: number[], hoje: Date, mesesMax = 12): Date | null {
  if (previsoes.length === 0) return null;
  let resta = saldo;
  for (let i = 0; i < mesesMax; i++) {
    const porDia = previsoes[Math.min(i, previsoes.length - 1)] / 30;
    if (porDia <= 0) continue;
    if (resta <= porDia * 30) return new Date(hoje.getTime() + (i * 30 + resta / porDia) * DIA);
    resta -= porDia * 30;
  }
  return null;
}

export type LinhaGrafico = { rotulo: string; real?: number; ajustado?: number; previsao?: number };

export type AnalisePrevisao = {
  serie: PontoSerie[];
  /** Ordenados do menor para o maior erro. */
  modelos: Modelo[];
  melhor: Modelo | null;
  previsoes: { rotulo: string; valor: number }[];
  compra: number | null;
  acabaEm: Date | null;
  grafico: LinhaGrafico[];
};

/** Tudo que a tela precisa para um insumo, a partir do histórico mensal já agrupado. */
export function analisarPrevisao(
  serie: PontoSerie[],
  saldo: number,
  estoqueMinimo: number,
  hoje: Date,
  z = Z_PADRAO,
  horizonte = HORIZONTE_PADRAO,
): AnalisePrevisao {
  const y = serie.map((p) => p.valor);
  // sort é estável: no empate fica o método listado antes (o mais simples).
  const modelos = compararModelos(y, horizonte).sort((a, b) => a.erros.eqm - b.erros.eqm);
  const melhor = modelos[0] ?? null;
  const previsoes = (melhor?.previsoes ?? []).map((valor, i) => ({ rotulo: rotuloMes(inicioDoMes(hoje, i)), valor }));

  const grafico: LinhaGrafico[] = serie.map((p, t) => ({
    rotulo: p.rotulo,
    real: p.valor,
    ajustado: melhor?.ajustado[t] ?? undefined,
    // A linha tracejada nasce no último mês real para ficar ligada à série.
    previsao: previsoes.length > 0 && t === serie.length - 1 ? p.valor : undefined,
  }));
  for (const p of previsoes) grafico.push({ rotulo: p.rotulo, previsao: p.valor });

  return {
    serie,
    modelos,
    melhor,
    previsoes,
    compra: melhor ? quantidadeCompra(melhor.previsoes[0], melhor.erros.rqem, saldo, estoqueMinimo, z) : null,
    acabaEm: melhor ? dataQueAcaba(saldo, melhor.previsoes, hoje) : null,
    grafico,
  };
}
