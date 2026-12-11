import Link from "next/link";
import { percentual } from "@/lib/formatacao";
import type { SituacaoMargem } from "@/lib/regras/custo";
import type { Sugestao } from "@/lib/regras/vendas";
import { SugestaoPreco } from "../SugestaoPreco";

type Item = { id: number; nome: string; margemReal: number | null; margemAlvo: number; situacao: SituacaoMargem; sugestao: Sugestao };

export const ESTILO_MARGEM: Record<SituacaoMargem, { rotulo: string; barra: string; texto: string }> = {
  PREJUIZO: { rotulo: "Sem lucro", barra: "bg-[#d03b3b]", texto: "font-semibold text-red-700" },
  ABAIXO: { rotulo: "Abaixo da meta", barra: "bg-[#d03b3b]", texto: "text-red-700" },
  NA_META: { rotulo: "Na meta", barra: "bg-[#2a78d6]", texto: "text-slate-600" },
  ACIMA: { rotulo: "Acima da meta", barra: "bg-[#0ca30c]", texto: "text-emerald-700" },
};

const ICONE_MARGEM: Record<SituacaoMargem, string> = { PREJUIZO: "✕", ABAIXO: "▼", NA_META: "●", ACIMA: "▲" };

/**
 * Gráfico de bala por produto, no mesmo desenho do estoque: barra = margem real, traço = meta do produto.
 * Barra vermelha que não alcança o traço = preço a revisar. Nome completo (quebra linha), margem em destaque,
 * recomendação logo abaixo do nome; o motivo da sugestão aparece ao expandir o produto.
 */
export function GraficoMargens({ dados }: { dados: Item[] }) {
  if (dados.length === 0) return <p className="text-sm text-slate-500">Nenhum produto cadastrado.</p>;
  const escala = Math.max(0.6, ...dados.map((d) => Math.max(d.margemReal ?? 0, d.margemAlvo) + 0.05));
  const pos = (m: number) => `${Math.max(0, Math.min(100, (m / escala) * 100))}%`;

  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100">
      {dados.map((d) => {
        const e = ESTILO_MARGEM[d.situacao];
        return (
          <li key={d.id}>
            <details className="group">
              <summary className="grid cursor-pointer list-none gap-x-5 gap-y-1.5 py-3 hover:bg-slate-50 lg:grid-cols-[minmax(0,1fr)_minmax(11rem,40%)] lg:items-center">
                <span className="block min-w-0">
                  <span className="block break-words font-semibold text-tinta">{d.nome}</span>
                  <span className="mt-0.5 block text-sm">
                    <SugestaoPreco s={d.sugestao} />
                  </span>
                </span>
                <span className="block">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={`flex items-baseline gap-1.5 text-xs ${e.texto}`}>
                      <span aria-hidden>{ICONE_MARGEM[d.situacao]}</span>
                      {e.rotulo}
                    </span>
                    <span className="text-xs text-slate-500">
                      <b className={`text-base tabular-nums ${d.situacao === "PREJUIZO" ? "text-red-700" : "text-tinta"}`}>
                        {d.margemReal === null ? "sem preço" : percentual(d.margemReal)}
                      </b>{" "}
                      / meta {percentual(d.margemAlvo)}
                    </span>
                  </span>
                  <span
                    className="relative mt-1.5 block h-2.5 rounded-full bg-slate-100"
                    role="img"
                    aria-label={`Margem ${percentual(d.margemReal ?? 0)}; meta ${percentual(d.margemAlvo)}`}
                  >
                    <span className={`absolute inset-y-0 left-0 rounded-full ${e.barra}`} style={{ width: pos(d.margemReal ?? 0) }} />
                    <span className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(d.margemAlvo) }} title="Meta" />
                  </span>
                </span>
              </summary>
              <div className="pb-3 text-xs text-slate-600">
                <p>{d.sugestao.motivo}</p>
                <Link href={`/produtos/${d.id}`} className="link-acao mt-1 inline-block">Abrir produto →</Link>
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
