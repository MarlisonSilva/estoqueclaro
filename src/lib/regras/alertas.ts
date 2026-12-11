// Regras puras do coração do SAD: consumo médio, dias restantes, ponto de pedido,
// semáforo e sugestão de compra. Única fonte de "quando acaba" e "quanto comprar" do sistema.
import type { TipoMovimentacao } from "./estoque";
import { lotesEmRisco, ordemDeConsumo, type Lote, type RiscoValidade } from "./validade";

export const JANELA_CONSUMO_DIAS = 30;
/** Quantos dias de consumo a compra sugerida cobre além do prazo de entrega. */
export const COBERTURA_COMPRA_DIAS = 30;

export type Semaforo = "ZERADO" | "VERMELHO" | "AMARELO" | "VERDE";

type MovConsumo = { tipo: TipoMovimentacao; quantidade: number; data: Date };

/**
 * Consumo médio diário na janela: (saídas de produção + perdas − estornos) ÷ dias.
 * Ajustes de inventário não entram: são correção de contagem, não consumo.
 */
export function consumoMedioDiario(movs: MovConsumo[], hoje: Date, janelaDias = JANELA_CONSUMO_DIAS): number {
  const inicio = hoje.getTime() - janelaDias * 86400000;
  let total = 0;
  for (const m of movs) {
    const t = m.data.getTime();
    if (t < inicio || t > hoje.getTime()) continue;
    if (m.tipo === "SAIDA_PRODUCAO" || m.tipo === "PERDA") total += m.quantidade;
    else if (m.tipo === "ESTORNO") total -= m.quantidade;
  }
  return Math.max(0, total) / janelaDias;
}

/** Dias até zerar o estoque no ritmo atual. Sem consumo: infinito. */
export function diasRestantes(saldo: number, consumoDiario: number): number {
  return consumoDiario > 0 ? saldo / consumoDiario : Infinity;
}

/** Ponto de pedido = consumo médio diário × prazo de entrega + estoque de segurança. */
export function pontoPedido(consumoDiario: number, prazoEntregaDias: number, estoqueMinimo: number): number {
  return consumoDiario * prazoEntregaDias + estoqueMinimo;
}

/**
 * Zerado: acabou.
 * Vermelho: abaixo do mínimo, ou acaba antes de a compra chegar.
 * Amarelo: atingiu o ponto de pedido (comprar agora).
 * Verde: ok.
 */
export function semaforo(saldo: number, estoqueMinimo: number, consumoDiario: number, prazoEntregaDias: number): Semaforo {
  if (saldo <= 0) return "ZERADO";
  if (saldo < estoqueMinimo || diasRestantes(saldo, consumoDiario) < prazoEntregaDias) return "VERMELHO";
  if (saldo <= pontoPedido(consumoDiario, prazoEntregaDias, estoqueMinimo)) return "AMARELO";
  return "VERDE";
}

/**
 * Quanto comprar para cobrir o prazo de entrega + 30 dias e repor o estoque de segurança:
 * consumo × (prazo + cobertura) + mínimo − saldo, arredondado para cima.
 */
export function quantidadeSugerida(
  saldo: number,
  estoqueMinimo: number,
  consumoDiario: number,
  prazoEntregaDias: number,
  coberturaDias = COBERTURA_COMPRA_DIAS,
): number {
  return Math.max(0, Math.ceil(consumoDiario * (prazoEntregaDias + coberturaDias) + estoqueMinimo - saldo));
}

export type InsumoParaAlerta = {
  id: number;
  nome: string;
  unidade: string;
  quantidadeEstoque: number;
  estoqueMinimo: number;
  prazoEntregaDias: number;
  custoUnitario: number;
};

/** Consumo previsto para o próximo mês pelo melhor método de previsao.ts. */
export type PrevisaoConsumo = { mensal: number; metodo: string };

export type AlertaInsumo = InsumoParaAlerta & {
  consumoDiario: number;
  /** De onde veio o consumo: nome do método de previsão ou a média dos últimos 30 dias. */
  baseConsumo: string;
  diasRestantes: number;
  /** Data estimada em que o saldo zera (null = sem consumo). */
  acabaEm: Date | null;
  /** Último dia para comprar e receber antes de acabar (null = sem consumo). */
  comprarAte: Date | null;
  /** Dias sem material se comprar hoje: prazo − dias restantes (0 se chega a tempo). */
  diasSemEstoque: number;
  pontoPedido: number;
  semaforo: Semaforo;
  quantidadeSugerida: number;
  custoSugerido: number;
  /** Dias de estoque que sobram depois que a compra chegaria (negativo = vai faltar). */
  folgaDias: number;
  motivo: string;
  /** Lotes no estoque, na ordem de consumo (FEFO). */
  lotes: Lote[];
  /** Lotes que vencem antes de serem usados (com a margem de 7 dias). */
  riscosValidade: RiscoValidade[];
};

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("pt-BR");

const DIA = 86400000;

/**
 * Consumo diário = o maior entre a previsão do próximo mês ÷ 30 e a média dos últimos 30 dias.
 * A previsão usa só meses fechados e não enxerga um pico em curso (ex.: dezembro); a média recente sim.
 * Na dúvida, o maior: errar para cima custa estoque, errar para baixo para a produção.
 * Painel, lista e página do insumo usam este mesmo número.
 */
export function analisarInsumo(
  insumo: InsumoParaAlerta,
  movs: MovConsumo[],
  hoje: Date,
  lotes: Lote[] = [],
  previsao: PrevisaoConsumo | null = null,
): AlertaInsumo {
  const recente = consumoMedioDiario(movs, hoje);
  const usarPrevisao = previsao !== null && previsao.mensal / 30 >= recente;
  const consumo = usarPrevisao ? previsao.mensal / 30 : recente;
  const dias = diasRestantes(insumo.quantidadeEstoque, consumo);
  const pp = pontoPedido(consumo, insumo.prazoEntregaDias, insumo.estoqueMinimo);
  const cor = semaforo(insumo.quantidadeEstoque, insumo.estoqueMinimo, consumo, insumo.prazoEntregaDias);
  const sugerida = cor === "VERDE" ? 0 : quantidadeSugerida(insumo.quantidadeEstoque, insumo.estoqueMinimo, consumo, insumo.prazoEntregaDias);

  let motivo = "Estoque ok";
  if (cor === "ZERADO") motivo = "Sem estoque";
  else if (insumo.quantidadeEstoque < insumo.estoqueMinimo) motivo = `Abaixo do mínimo (${fmt(insumo.estoqueMinimo)} ${insumo.unidade})`;
  else if (cor === "VERMELHO") motivo = `Acaba em ~${fmt(dias)} dias; a entrega leva ${insumo.prazoEntregaDias}`;
  else if (cor === "AMARELO") motivo = `Atingiu o ponto de pedido (${fmt(pp)} ${insumo.unidade})`;

  const acabaEm = Number.isFinite(dias) ? new Date(hoje.getTime() + dias * DIA) : null;
  return {
    ...insumo,
    consumoDiario: consumo,
    baseConsumo: usarPrevisao ? previsao.metodo : `Média dos últimos ${JANELA_CONSUMO_DIAS} dias`,
    diasRestantes: dias,
    acabaEm,
    comprarAte: acabaEm && new Date(acabaEm.getTime() - insumo.prazoEntregaDias * DIA),
    diasSemEstoque: Math.max(0, insumo.prazoEntregaDias - (Number.isFinite(dias) ? dias : Infinity)),
    pontoPedido: pp,
    semaforo: cor,
    quantidadeSugerida: sugerida,
    custoSugerido: Math.round(sugerida * insumo.custoUnitario * 100) / 100,
    folgaDias: dias - insumo.prazoEntregaDias,
    motivo,
    lotes: ordemDeConsumo(lotes),
    riscosValidade: lotesEmRisco(lotes, consumo, hoje),
  };
}

const PESO: Record<Semaforo, number> = { ZERADO: 0, VERMELHO: 1, AMARELO: 2, VERDE: 3 };

/** Mais urgente primeiro: cor do semáforo, depois menor folga, depois menor saldo relativo ao mínimo. */
export function ordenarPorUrgencia<T extends Pick<AlertaInsumo, "semaforo" | "folgaDias" | "quantidadeEstoque" | "estoqueMinimo">>(alertas: T[]): T[] {
  const relativo = (a: T) => (a.estoqueMinimo > 0 ? a.quantidadeEstoque / a.estoqueMinimo : Infinity);
  return [...alertas].sort(
    (a, b) => PESO[a.semaforo] - PESO[b.semaforo] || a.folgaDias - b.folgaDias || relativo(a) - relativo(b),
  );
}
