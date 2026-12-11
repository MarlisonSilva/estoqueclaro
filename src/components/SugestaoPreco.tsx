import { moeda, percentual } from "@/lib/formatacao";
import type { Sugestao } from "@/lib/regras/vendas";

export const ROTULO:Record<Sugestao["tipo"], string> = {
  AUMENTAR: "Subir preço",
  PROMOCAO: "Promoção",
  REAJUSTE: "Reajustar",
  PARADO: "Sem vendas",
  MANTER: "Manter",
};

function acao(s: Sugestao) {
  if (s.tipo === "AUMENTAR") return `para ${moeda(s.preco)}`;
  if (s.tipo === "PROMOCAO") return `até ${percentual(s.desconto)} (${moeda(s.preco)})`;
  if (s.tipo === "REAJUSTE") return `testar ${moeda(s.preco)}`;
  return "";
}

/** Sugestão de preço em uma linha; o motivo fica no título (tooltip) ou abaixo, se `motivo`. */
export function SugestaoPreco({ s, motivo = false }: { s: Sugestao; motivo?: boolean }) {
  const forte = s.tipo === "AUMENTAR";
  return (
    <span title={s.motivo}>
      <span className={forte ? "font-semibold text-red-700" : s.tipo === "MANTER" ? "text-slate-500" : "font-semibold text-tinta"}>{ROTULO[s.tipo]}</span>
      {acao(s) && <span className="text-slate-700"> {acao(s)}</span>}
      {motivo && <span className="block text-xs text-slate-500">{s.motivo}</span>}
    </span>
  );
}
