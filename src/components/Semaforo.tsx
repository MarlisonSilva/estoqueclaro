import type { Semaforo as Cor } from "@/lib/regras/alertas";

// Cores de status fixas; sempre acompanhadas de ícone e rótulo (nunca só a cor).
export const ESTILO_SEMAFORO: Record<Cor, { rotulo: string; icone: string; classe: string; barra: string }> = {
  ZERADO: { rotulo: "Esgotado", icone: "✕", classe: "bg-slate-900 text-white ring-slate-900", barra: "bg-slate-900" },
  VERMELHO: { rotulo: "Crítico", icone: "●", classe: "bg-red-50 text-red-800 ring-red-200 [&>span]:text-[#d03b3b]", barra: "bg-[#d03b3b]" },
  AMARELO: { rotulo: "Comprar", icone: "▲", classe: "bg-amber-50 text-amber-900 ring-amber-200 [&>span]:text-[#fab219]", barra: "bg-[#fab219]" },
  VERDE: { rotulo: "Ok", icone: "✓", classe: "bg-emerald-50 text-emerald-800 ring-emerald-200 [&>span]:text-[#0ca30c]", barra: "bg-[#0ca30c]" },
};

export function Semaforo({ cor }: { cor: Cor }) {
  const e = ESTILO_SEMAFORO[cor];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ${e.classe}`}>
      <span aria-hidden>{e.icone}</span>
      {e.rotulo}
    </span>
  );
}
