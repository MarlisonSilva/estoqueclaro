"use client";

import Link from "next/link";
import { useState } from "react";
import { moeda, numero, percentual } from "@/lib/formatacao";
import type { SituacaoMargem } from "@/lib/regras/custo";
import { COR, COR_MARGEM } from "./tema";

type Produto = {
  id: number;
  nome: string;
  unidades: number;
  receita: number;
  variacao: number | null;
  margemReal: number | null;
  margemAlvo: number;
  situacao: SituacaoMargem;
};

const MEDIDAS = { receita: "Receita", unidades: "Unidades" } as const;

/** Ranking de vendas (receita ou unidades) em barras horizontais; clicar abre o produto. */
export function RankingVendas({ produtos }: { produtos: Produto[] }) {
  const [medida, setMedida] = useState<keyof typeof MEDIDAS>("receita");
  const lista = [...produtos].sort((a, b) => b[medida] - a[medida]);
  const maior = Math.max(1, ...lista.map((p) => p[medida]));
  const fmt = (p: Produto) => (medida === "receita" ? moeda(p.receita) : `${numero(p.unidades)} un`);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="secao">Mais vendidos · 12 meses</h2>
        <div role="group" aria-label="Medida" className="inline-flex rounded-md bg-slate-100 p-0.5 text-xs">
          {(Object.keys(MEDIDAS) as (keyof typeof MEDIDAS)[]).map((m) => (
            <button key={m} onClick={() => setMedida(m)} aria-pressed={medida === m} className={`rounded px-2.5 py-1 ${medida === m ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}>
              {MEDIDAS[m]}
            </button>
          ))}
        </div>
      </div>
      <ul className="space-y-2.5">
        {lista.map((p) => (
          <li key={p.id}>
            <Link href={`/produtos/${p.id}`} className="block rounded hover:bg-slate-50" title={`${numero(p.unidades)} un · ${moeda(p.receita)}`}>
              <span className="flex justify-between gap-2 text-sm">
                <span className="truncate text-tinta">{p.nome}</span>
                <span className="flex gap-3 tabular-nums">
                  {p.variacao !== null && (
                    <span className={`text-xs ${p.variacao < 0 ? "text-red-700" : "text-emerald-700"}`} title="Últimos 3 meses contra os mesmos meses do ano anterior">
                      {p.variacao > 0 ? "▲ +" : "▼ "}
                      {percentual(p.variacao)}
                    </span>
                  )}
                  <span className="font-semibold text-tinta">{fmt(p)}</span>
                </span>
              </span>
              <span className="mt-1 block h-2.5 rounded-full bg-slate-100">
                <span className="block h-full rounded-full" style={{ width: `${(p[medida] / maior) * 100}%`, background: COR.serie1 }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Lucro por produto (receita × margem real) em barras; cor = situação da margem frente à meta.
 * Mostra onde o dinheiro de fato vem, e a margem % ao lado. Clicar abre o produto.
 */
export function LucroProdutos({ produtos }: { produtos: Produto[] }) {
  const lista = produtos
    .filter((p) => p.margemReal !== null)
    .map((p) => ({ ...p, lucro: p.receita * p.margemReal! }))
    .sort((a, b) => b.lucro - a.lucro);
  const maior = Math.max(1, ...lista.map((p) => Math.abs(p.lucro)));

  return (
    <ul className="space-y-2.5">
      {lista.map((p) => (
        <li key={p.id}>
          <Link href={`/produtos/${p.id}`} className="block rounded hover:bg-slate-50" title={`Receita ${moeda(p.receita)} · margem ${percentual(p.margemReal!)} (meta ${percentual(p.margemAlvo)})`}>
            <span className="flex justify-between gap-2 text-sm">
              <span className="truncate text-tinta">{p.nome}</span>
              <span className="flex gap-3 tabular-nums">
                <span className="text-xs text-slate-500">{percentual(p.margemReal!)}</span>
                <span className={`font-semibold ${p.lucro < 0 ? "text-red-700" : "text-tinta"}`}>{moeda(p.lucro)}</span>
              </span>
            </span>
            <span className="mt-1 block h-2.5 rounded-full bg-slate-100">
              <span className="block h-full rounded-full" style={{ width: `${(Math.abs(p.lucro) / maior) * 100}%`, background: COR_MARGEM[p.situacao] }} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
