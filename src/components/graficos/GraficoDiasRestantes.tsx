import Link from "next/link";
import { moeda, numero } from "@/lib/formatacao";
import type { AlertaInsumo } from "@/lib/regras/alertas";
import { ESTILO_SEMAFORO } from "../Semaforo";

/**
 * Gráfico de bala, um insumo por linha: a barra é quantos dias o estoque dura, o traço é o prazo de entrega.
 * Barra que não alcança o traço = o insumo acaba antes de a compra chegar.
 * HTML puro (sem Recharts): cada linha leva texto e ação, o que um gráfico SVG não comporta bem.
 */
export function GraficoDiasRestantes({ alertas }: { alertas: AlertaInsumo[] }) {
  const escala = Math.max(30, ...alertas.map((a) => a.prazoEntregaDias * 2));
  const pos = (dias: number) => `${Math.min(100, (dias / escala) * 100)}%`;

  return (
    <ul className="divide-y divide-slate-100">
      {alertas.map((a) => {
        const e = ESTILO_SEMAFORO[a.semaforo];
        const dura = Number.isFinite(a.diasRestantes) ? a.diasRestantes : escala;
        return (
          <li key={a.id} className="grid items-center gap-x-4 gap-y-1.5 py-3 md:grid-cols-[minmax(0,14rem)_1fr_auto]">
            <div className="min-w-0">
              <Link href={`/insumos/${a.id}`} className="block truncate font-semibold text-tinta hover:underline" title={a.nome}>
                {a.nome}
              </Link>
              <p className="text-xs text-slate-500">
                <span className="font-semibold">{e.icone} {e.rotulo}</span> · {numero(a.quantidadeEstoque)} {a.unidade}
              </p>
            </div>

            <div>
              <div className="relative h-3 rounded-full bg-slate-100" role="img" aria-label={`Dura ${Math.round(dura)} dias; entrega em ${a.prazoEntregaDias} dias`}>
                <div className={`absolute inset-y-0 left-0 rounded-full ${e.barra}`} style={{ width: pos(dura) }} />
                <div className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(a.prazoEntregaDias) }} title="Prazo de entrega" />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {a.semaforo === "ZERADO"
                  ? `Acabou · entrega leva ${a.prazoEntregaDias} d`
                  : Number.isFinite(a.diasRestantes)
                    ? `Acaba em ${numero(Math.round(a.diasRestantes))} d · entrega leva ${a.prazoEntregaDias} d`
                    : "Sem consumo recente"}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 md:justify-end">
              {a.quantidadeSugerida > 0 && (
                <p className="text-right text-sm">
                  <strong className="text-tinta">{numero(a.quantidadeSugerida)} {a.unidade}</strong>
                  <span className="block text-xs text-slate-500">{moeda(a.custoSugerido)}</span>
                </p>
              )}
              <Link href={`/insumos/${a.id}#lancar`} className="btn-secundario px-3 py-1.5 text-xs whitespace-nowrap">
                Registrar compra
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
