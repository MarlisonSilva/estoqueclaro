"use client";

import Link from "next/link";
import { useState } from "react";
import { moeda, numero, percentual } from "@/lib/formatacao";
import type { SituacaoMargem } from "@/lib/regras/custo";
import { ESTILO_MARGEM } from "./GraficoMargens";
import { COR, COR_MARGEM } from "./tema";

type Produto = {
  id: number;
  nome: string;
  categoria: string;
  unidades: number;
  receita: number;
  variacao: number | null;
  margemReal: number | null;
  margemAlvo: number;
  situacao: SituacaoMargem;
};

const ORDENS = { receita: "Receita", lucro: "Lucro", unidades: "Unidades" } as const;
type Ordem = keyof typeof ORDENS;

/**
 * Uma tabela só para vendas e lucro de cada produto em 12 meses (antes eram duas listas com os mesmos produtos).
 * Receita em barra azul; lucro estimado (receita × margem real) em barra na cor da situação da margem.
 */
export function DesempenhoProdutos({ produtos }: { produtos: Produto[] }) {
  const [ordem, setOrdem] = useState<Ordem>("receita");
  const lista = produtos
    .map((p) => ({ ...p, lucro: p.margemReal === null ? null : p.receita * p.margemReal }))
    .sort((a, b) => (b[ordem] ?? -Infinity) - (a[ordem] ?? -Infinity));
  const maiorReceita = Math.max(1, ...lista.map((p) => p.receita));
  const maiorLucro = Math.max(1, ...lista.map((p) => Math.abs(p.lucro ?? 0)));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="secao">Desempenho por produto · 12 meses</h2>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          Ordenar por
          <div role="group" aria-label="Ordenar por" className="inline-flex rounded-md bg-slate-100 p-0.5">
            {(Object.keys(ORDENS) as Ordem[]).map((o) => (
              <button key={o} onClick={() => setOrdem(o)} aria-pressed={ordem === o} className={`rounded px-2.5 py-1 ${ordem === o ? "bg-white font-semibold text-tinta shadow-sm" : "text-slate-600"}`}>
                {ORDENS[o]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        <li className="flex items-center gap-1.5"><span aria-hidden className="h-2 w-3 rounded-sm" style={{ background: COR.serie1 }} />Receita</li>
        {(["PREJUIZO", "ABAIXO", "NA_META", "ACIMA"] as const).map((s) => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-3 rounded-sm" style={{ background: COR_MARGEM[s] }} />
            Lucro · {ESTILO_MARGEM[s].rotulo.toLowerCase()}
          </li>
        ))}
      </ul>

      <div className="-mx-5 overflow-x-auto">
        <table className="tabela">
          <thead>
            <tr>
              <th>Produto</th>
              <th className="num">Unidades</th>
              <th className="w-[26%] min-w-44">Receita</th>
              <th className="w-[26%] min-w-44">Lucro estimado</th>
              <th className="num" title="Unidades dos últimos 3 meses contra os mesmos meses do ano anterior">Tendência</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id}>
                <td className="min-w-44">
                  <Link href={`/produtos/${p.id}`} className="font-semibold text-tinta hover:underline">{p.nome}</Link>
                  <span className="block text-xs text-slate-500">{p.categoria}</span>
                </td>
                <td className="num">{numero(p.unidades)}</td>
                <td>
                  <span className="block text-sm font-medium tabular-nums text-tinta">{moeda(p.receita)}</span>
                  <span className="mt-1 block h-2 rounded-full bg-slate-100">
                    <span className="block h-full rounded-full" style={{ width: `${(p.receita / maiorReceita) * 100}%`, background: COR.serie1 }} />
                  </span>
                </td>
                <td>
                  {p.lucro === null ? (
                    <span className="text-xs text-slate-400">sem preço</span>
                  ) : (
                    <>
                      <span className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
                        <span className={`font-medium ${p.lucro < 0 ? "text-red-700" : "text-tinta"}`}>{moeda(p.lucro)}</span>
                        <span className={`text-xs ${ESTILO_MARGEM[p.situacao].texto}`} title={`Margem ${percentual(p.margemReal!)} · meta ${percentual(p.margemAlvo)}`}>
                          margem {percentual(p.margemReal!)}
                        </span>
                      </span>
                      <span className="mt-1 block h-2 rounded-full bg-slate-100">
                        <span className="block h-full rounded-full" style={{ width: `${(Math.abs(p.lucro) / maiorLucro) * 100}%`, background: COR_MARGEM[p.situacao] }} />
                      </span>
                    </>
                  )}
                </td>
                <td className="num text-xs">
                  {p.variacao === null ? (
                    <span className="text-slate-400">—</span>
                  ) : (
                    <span className={p.variacao < 0 ? "text-red-700" : "text-emerald-700"}>
                      {p.variacao > 0 ? "▲ +" : p.variacao < 0 ? "▼ " : ""}
                      {percentual(p.variacao)}
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {lista.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">Nenhum produto ativo.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
