import Link from "next/link";
import { data, moeda, numero } from "@/lib/formatacao";
import type { AlertaInsumo } from "@/lib/regras/alertas";
import { ESTILO_SEMAFORO } from "../Semaforo";

const DIA = 86400000;

/** O que a linha precisa dizer muda com a situação: acabou, vai faltar ou é hora de comprar. */
function resumo(a: AlertaInsumo, hoje: Date) {
  if (a.semaforo === "ZERADO") return `Sem saldo · reposição leva ${a.prazoEntregaDias} d`;
  if (!a.acabaEm) return `${numero(a.quantidadeEstoque)} ${a.unidade} · sem consumo previsto`;
  if (a.semaforo === "VERMELHO") {
    return a.diasSemEstoque > 0
      ? `Acaba ~${data(a.acabaEm)} · entrega em ${a.prazoEntregaDias} d · ~${Math.ceil(a.diasSemEstoque)} d sem material`
      : `Acaba ~${data(a.acabaEm)} · abaixo do mínimo`;
  }
  const ate = a.comprarAte!;
  return `Acaba ~${data(a.acabaEm)} · comprar até ${ate.getTime() - hoje.getTime() < DIA ? "hoje" : data(ate)}`;
}

/**
 * Gráfico de bala, um insumo por linha: a barra é quantos dias o estoque dura, o traço é o prazo de entrega.
 * Barra que não alcança o traço = o insumo acaba antes de a compra chegar.
 * HTML puro (sem Recharts): cada linha leva texto e ação, o que um gráfico SVG não comporta bem.
 */
export function GraficoDiasRestantes({ alertas, hoje = new Date() }: { alertas: AlertaInsumo[]; hoje?: Date }) {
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
                {numero(Math.round(a.quantidadeEstoque * 10) / 10)} {a.unidade} · {numero(Math.round(a.consumoDiario * 300) / 10)} {a.unidade}/mês
              </p>
            </div>

            <div>
              {a.semaforo !== "ZERADO" && (
                <div className="relative h-3 rounded-full bg-slate-100" role="img" aria-label={`Dura ${Math.round(dura)} dias; entrega em ${a.prazoEntregaDias} dias`}>
                  <div className={`absolute inset-y-0 left-0 rounded-full ${e.barra}`} style={{ width: pos(dura) }} />
                  <div className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(a.prazoEntregaDias) }} title="Prazo de entrega" />
                </div>
              )}
              <p className="mt-1 text-xs text-slate-500">{resumo(a, hoje)}</p>
            </div>

            <div className="flex items-center justify-between gap-3 md:justify-end">
              {a.quantidadeSugerida > 0 && (
                <p className="text-right text-sm" title="Cobre o prazo de entrega + 30 dias e repõe o estoque mínimo">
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
