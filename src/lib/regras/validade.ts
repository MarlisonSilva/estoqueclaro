// Validade por lote. Cada ENTRADA é um lote.
// Passado: o saldo atual é formado pelas compras mais recentes (FIFO). Futuro: consome primeiro o que vence antes (FEFO).
// shortcut: a baixa não grava de qual lote saiu, então o lote é estimado. Se a loja passar a escolher lote na baixa, gravar o lote na saída.

const DIA = 86400000;
/** Folga de erro da previsão: alerta mesmo se o lote acabar até 7 dias antes de vencer. */
export const MARGEM_VALIDADE_DIAS = 7;

export type Lote = { data: Date; validade: Date | null; quantidade: number };

/**
 * Lotes que ainda estão no estoque, do mais antigo ao mais novo.
 * Com FIFO, o saldo atual é formado pelas compras mais recentes.
 */
export function lotesEmEstoque(entradas: Lote[], saldo: number): Lote[] {
  const recentes = [...entradas].sort((a, b) => b.data.getTime() - a.data.getTime());
  const lotes: Lote[] = [];
  let falta = saldo;
  for (const e of recentes) {
    if (falta <= 0) break;
    const q = Math.min(e.quantidade, falta);
    lotes.push({ ...e, quantidade: q });
    falta -= q;
  }
  return lotes.reverse();
}

/** FEFO: vence antes, sai antes; lote sem validade sai por último. Empate: o mais antigo. */
export function ordemDeConsumo(lotes: Lote[]): Lote[] {
  const v = (l: Lote) => l.validade?.getTime() ?? Infinity;
  return [...lotes].sort((a, b) => v(a) - v(b) || a.data.getTime() - b.data.getTime());
}

export type RiscoValidade = {
  validade: Date;
  quantidade: number;
  /** Quando o lote termina de ser consumido no ritmo atual (null = sem consumo). */
  acabaEm: Date | null;
  vencido: boolean;
};

/**
 * Lotes com validade ≤ dia em que o lote acaba + margem, consumindo em FEFO.
 * Sem consumo, todo lote com validade está em risco.
 */
export function lotesEmRisco(lotes: Lote[], consumoDiario: number, hoje: Date, margemDias = MARGEM_VALIDADE_DIAS): RiscoValidade[] {
  const riscos: RiscoValidade[] = [];
  let acumulado = 0;
  for (const l of ordemDeConsumo(lotes)) {
    acumulado += l.quantidade;
    if (!l.validade) continue;
    const acabaEm = consumoDiario > 0 ? new Date(hoje.getTime() + (acumulado / consumoDiario) * DIA) : null;
    const limite = acabaEm ? acabaEm.getTime() + margemDias * DIA : Infinity;
    if (l.validade.getTime() <= limite) {
      riscos.push({ validade: l.validade, quantidade: l.quantidade, acabaEm, vencido: l.validade.getTime() < hoje.getTime() });
    }
  }
  return riscos;
}
