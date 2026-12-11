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

/**
 * Gráfico de bala por produto, no mesmo desenho do estoque: barra = margem real, traço = meta do produto.
 * Barra vermelha que não alcança o traço = preço a revisar. HTML puro para caber nome, situação e sugestão na linha.
 */
export function GraficoMargens({ dados }: { dados: Item[] }) {
  if (dados.length === 0) return <p className="text-sm text-slate-500">Nenhum produto cadastrado.</p>;
  const escala = Math.max(0.6, ...dados.map((d) => Math.max(d.margemReal ?? 0, d.margemAlvo) + 0.05));
  const pos = (m: number) => `${Math.max(0, Math.min(100, (m / escala) * 100))}%`;

  return (
    <ul className="divide-y divide-slate-100">
      {dados.map((d) => {
        const e = ESTILO_MARGEM[d.situacao];
        return (
          <li key={d.id} className="grid items-center gap-x-4 gap-y-1.5 py-3 md:grid-cols-[minmax(0,14rem)_1fr_minmax(0,15rem)]">
            <div className="min-w-0">
              <Link href={`/produtos/${d.id}`} className="block truncate font-semibold text-tinta hover:underline" title={d.nome}>
                {d.nome}
              </Link>
              <p className={`text-xs ${e.texto}`}>{e.rotulo}</p>
            </div>
            <div>
              <div className="relative h-3 rounded-full bg-slate-100" role="img" aria-label={`Margem ${percentual(d.margemReal ?? 0)}; meta ${percentual(d.margemAlvo)}`}>
                <div className={`absolute inset-y-0 left-0 rounded-full ${e.barra}`} style={{ width: pos(d.margemReal ?? 0) }} />
                <div className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(d.margemAlvo) }} title="Meta" />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                <span className={d.situacao === "PREJUIZO" ? "font-semibold text-red-700" : "font-semibold text-tinta"}>
                  {d.margemReal === null ? "sem preço" : percentual(d.margemReal)}
                </span>{" "}
                · meta {percentual(d.margemAlvo)}
              </p>
            </div>
            <p className="text-sm md:text-right">
              <SugestaoPreco s={d.sugestao} />
            </p>
          </li>
        );
      })}
    </ul>
  );
}
