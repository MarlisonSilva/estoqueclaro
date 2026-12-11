// Vendas por produto e sugestão de preço. Funções puras.
// O histórico não tem variação de preço, então não dá para medir elasticidade: a sugestão é por regra.
import { inicioDoMes } from "../fuso";
import { arredondarDinheiro } from "./estoque";

type Venda = { data: Date; quantidade: number };

/**
 * Variação das unidades vendidas nos últimos `meses` meses completos contra os mesmos meses do ano anterior
 * (comparar com o ano anterior anula a sazonalidade). Null sem vendas na base.
 */
export function variacaoAnual(vendas: Venda[], hoje: Date, meses = 3): number | null {
  const fim = inicioDoMes(hoje).getTime();
  const inicio = inicioDoMes(hoje, -meses).getTime();
  const fimBase = inicioDoMes(hoje, -12).getTime();
  const inicioBase = inicioDoMes(hoje, -12 - meses).getTime();
  let atual = 0, base = 0;
  for (const v of vendas) {
    const t = v.data.getTime();
    if (t >= inicio && t < fim) atual += v.quantidade;
    else if (t >= inicioBase && t < fimBase) base += v.quantidade;
  }
  return base > 0 ? atual / base - 1 : null;
}

export type Sugestao =
  | { tipo: "AUMENTAR"; preco: number; motivo: string }
  | { tipo: "PROMOCAO"; preco: number; desconto: number; motivo: string }
  | { tipo: "REAJUSTE"; preco: number; motivo: string }
  | { tipo: "PARADO"; motivo: string }
  | { tipo: "MANTER"; motivo: string };

/** Queda de vendas que dispara promoção e alta que permite reajuste. */
export const QUEDA_PROMOCAO = -0.1;
export const ALTA_REAJUSTE = 0.15;
const DESCONTO_MAX = 0.15;
const DESCONTO_MIN = 0.05;
const REAJUSTE = 0.05;

/**
 * Uma sugestão por produto, na ordem:
 * 1. Margem abaixo da meta: subir para o preço que entrega a meta (nunca promoção).
 * 2. Sem venda nos últimos 3 meses: sinalizar; desconto não é a resposta sem histórico que o justifique.
 * 3. Vendas caindo: promoção só com o desconto que ainda mantém a meta (5% a 15%); sem folga, manter.
 * 4. Vendas subindo: testar reajuste de 5%.
 * `vendasRecentes`: unidades nos últimos 3 meses completos.
 */
export function sugestaoPreco(p: { preco: number; custo: number; margemAlvo: number; variacao: number | null; vendasRecentes: number }): Sugestao {
  const precoMeta = arredondarDinheiro(p.custo / (1 - p.margemAlvo));
  const margem = p.preco > 0 ? (p.preco - p.custo) / p.preco : -1;
  if (margem < p.margemAlvo - 0.005) {
    const motivo = margem < 0 ? "Vende com prejuízo" : p.variacao !== null && p.variacao >= ALTA_REAJUSTE ? "Demanda em alta e margem abaixo da meta" : "Margem abaixo da meta";
    return { tipo: "AUMENTAR", preco: precoMeta, motivo };
  }
  if (p.vendasRecentes === 0) return { tipo: "PARADO", motivo: "Sem vendas nos últimos 3 meses" };
  if (p.variacao !== null && p.variacao <= QUEDA_PROMOCAO) {
    const desconto = Math.floor(Math.min(1 - precoMeta / p.preco, DESCONTO_MAX) * 100) / 100;
    if (desconto >= DESCONTO_MIN) {
      return { tipo: "PROMOCAO", preco: arredondarDinheiro(p.preco * (1 - desconto)), desconto, motivo: "Vendas caindo e margem com folga" };
    }
    return { tipo: "MANTER", motivo: "Vendas caindo, mas um desconto tiraria a margem da meta" };
  }
  if (p.variacao !== null && p.variacao >= ALTA_REAJUSTE) {
    return { tipo: "REAJUSTE", preco: arredondarDinheiro(p.preco * (1 + REAJUSTE)), motivo: "Vendas em alta" };
  }
  return { tipo: "MANTER", motivo: p.variacao === null ? "Sem histórico do ano anterior para comparar" : "Margem na meta e vendas estáveis" };
}
