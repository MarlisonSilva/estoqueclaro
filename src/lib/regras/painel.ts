// Linhas do gráfico de riscos do painel: um estado visual por insumo, juntando semáforo e validade.
import type { AlertaInsumo, Semaforo } from "./alertas";

const DIA = 86400000;

/** Do mais grave ao normal. VENCIDO e VALIDADE vêm dos lotes; os demais, do semáforo. */
export type EstadoRisco = "VENCIDO" | "ZERADO" | "VERMELHO" | "VALIDADE" | "AMARELO" | "VERDE";
export const ORDEM_RISCO: EstadoRisco[] = ["VENCIDO", "ZERADO", "VERMELHO", "VALIDADE", "AMARELO", "VERDE"];

export type LinhaRisco = {
  id: number;
  nome: string;
  unidade: string;
  saldo: number;
  semaforo: Semaforo;
  estado: EstadoRisco;
  /** Dias até o saldo acabar (null = sem consumo previsto). */
  dias: number | null;
  prazo: number;
  /** Dias até a validade do primeiro lote em risco (negativo = já venceu). */
  venceEm: number | null;
  /** Quantidade nos lotes que vencem antes de serem usados. */
  emRisco: number;
};

export function linhaDeRisco(a: AlertaInsumo, hoje: Date): LinhaRisco {
  const risco = a.riscosValidade[0];
  const vencido = a.riscosValidade.some((r) => r.vencido);
  const estado: EstadoRisco =
    vencido ? "VENCIDO"
    : a.semaforo === "ZERADO" || a.semaforo === "VERMELHO" ? a.semaforo
    : risco ? "VALIDADE"
    : a.semaforo;
  return {
    id: a.id,
    nome: a.nome,
    unidade: a.unidade,
    saldo: Math.round(a.quantidadeEstoque * 10) / 10,
    semaforo: a.semaforo,
    estado,
    dias: Number.isFinite(a.diasRestantes) ? Math.max(0, a.diasRestantes) : null,
    prazo: a.prazoEntregaDias,
    venceEm: risco ? Math.floor((risco.validade.getTime() - hoje.getTime()) / DIA) : null,
    emRisco: Math.round(a.riscosValidade.reduce((s, r) => s + r.quantidade, 0) * 10) / 10,
  };
}

/** Linhas ordenadas pela gravidade e, dentro dela, pelo que acaba primeiro. */
export function linhasDeRisco(alertas: AlertaInsumo[], hoje: Date): LinhaRisco[] {
  return alertas
    .map((a) => linhaDeRisco(a, hoje))
    .sort((x, y) => ORDEM_RISCO.indexOf(x.estado) - ORDEM_RISCO.indexOf(y.estado) || (x.dias ?? Infinity) - (y.dias ?? Infinity));
}
