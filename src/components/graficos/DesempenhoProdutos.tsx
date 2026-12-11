"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CartesianGrid, Cell, LabelList, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { moeda, numero, percentual } from "@/lib/formatacao";
import type { SituacaoMargem } from "@/lib/regras/custo";
import { COR, COR_MARGEM, eixoProps, tooltipProps } from "./tema";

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
 * Receita × margem real: o canto de baixo à direita (vende muito, margem baixa) é onde o preço mais pesa.
 * Cor = situação da margem frente à meta do produto. Clicar num ponto abre o produto.
 */
export function ReceitaMargem({ produtos }: { produtos: Produto[] }) {
  const router = useRouter();
  const dados = produtos.filter((p) => p.margemReal !== null).map((p) => ({ ...p, margem: p.margemReal! * 100 }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ScatterChart margin={{ left: 8, right: 24, top: 16, bottom: 8 }}>
        <CartesianGrid stroke={COR.grade} />
        <XAxis type="number" dataKey="receita" name="Receita" {...eixoProps} tickFormatter={(v) => `R$ ${numero(Math.round(v / 100) / 10)} mil`} />
        <YAxis type="number" dataKey="margem" name="Margem" unit="%" {...eixoProps} width={48} domain={[(min: number) => Math.min(0, Math.floor(min / 10) * 10), "auto"]} />
        <ZAxis range={[120, 120]} />
        <Tooltip
          {...tooltipProps}
          cursor={{ strokeDasharray: "3 3" }}
          content={({ payload }) => {
            const p = payload?.[0]?.payload as (typeof dados)[number] | undefined;
            if (!p) return null;
            return (
              <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-sm">
                <p className="font-semibold text-tinta">{p.nome}</p>
                <p>Receita {moeda(p.receita)} · {numero(p.unidades)} un</p>
                <p>Margem {percentual(p.margemReal!)} · meta {percentual(p.margemAlvo)}</p>
              </div>
            );
          }}
        />
        <Scatter data={dados} isAnimationActive={false} onClick={(d) => router.push(`/produtos/${(d as unknown as { id: number }).id}`)} className="cursor-pointer">
          {dados.map((p) => (
            <Cell key={p.id} fill={COR_MARGEM[p.situacao]} />
          ))}
          <LabelList dataKey="nome" position="top" style={{ fontSize: 11, fill: COR.texto }} />
        </Scatter>
      </ScatterChart>
    </ResponsiveContainer>
  );
}
