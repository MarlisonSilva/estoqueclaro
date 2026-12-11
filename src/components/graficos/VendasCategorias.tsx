"use client";

import Link from "next/link";
import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { moeda, numero, percentual } from "@/lib/formatacao";
import { CATEGORICA, tooltipProps } from "./tema";

type Produto = { id: number; nome: string; categoria: string; unidades: number; receita: number };

/**
 * Participação de cada categoria nas vendas de 12 meses (rosca por receita, legenda com unidades e %).
 * Clicar numa categoria lista os produtos dela em barras.
 */
export function VendasCategorias({ produtos }: { produtos: Produto[] }) {
  const grupos = new Map<string, { unidades: number; receita: number }>();
  for (const p of produtos) {
    const g = grupos.get(p.categoria) ?? { unidades: 0, receita: 0 };
    grupos.set(p.categoria, { unidades: g.unidades + p.unidades, receita: g.receita + p.receita });
  }
  const categorias = [...grupos].map(([nome, g]) => ({ nome, ...g })).sort((a, b) => b.receita - a.receita);
  const total = categorias.reduce((s, c) => s + c.receita, 0);
  const cor = (nome: string) => CATEGORICA[categorias.findIndex((c) => c.nome === nome) % CATEGORICA.length];

  const [sel, setSel] = useState<string | null>(null);
  const atual = sel ?? categorias[0]?.nome ?? null;
  const daCategoria = produtos.filter((p) => p.categoria === atual).sort((a, b) => b.receita - a.receita);
  const maior = Math.max(1, ...daCategoria.map((p) => p.receita));

  if (total === 0) return <p className="text-sm text-slate-500">Nenhuma venda concluída nos últimos 12 meses.</p>;

  return (
    <div className="grid gap-5 sm:grid-cols-[11rem_1fr]">
      <div className="relative h-36">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={categorias}
              dataKey="receita"
              nameKey="nome"
              innerRadius="60%"
              outerRadius="95%"
              paddingAngle={categorias.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
              onClick={(d) => setSel((d as unknown as { nome: string }).nome)}
              className="cursor-pointer"
            >
              {categorias.map((c) => (
                <Cell key={c.nome} fill={cor(c.nome)} opacity={c.nome === atual ? 1 : 0.35} />
              ))}
            </Pie>
            <Tooltip {...tooltipProps} formatter={(v, nome) => [`${moeda(Number(v))} (${percentual(Number(v) / total)})`, nome]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <span className="text-xs text-slate-500">receita</span>
          <span className="text-sm font-semibold tabular-nums text-tinta">{moeda(total)}</span>
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        <ul className="text-sm">
          {categorias.map((c) => (
            <li key={c.nome}>
              <button
                onClick={() => setSel(c.nome)}
                aria-pressed={c.nome === atual}
                className={`grid w-full grid-cols-[0.75rem_1fr_auto_3rem] items-center gap-2 rounded px-2 py-1 text-left hover:bg-slate-50 ${c.nome === atual ? "bg-slate-100 font-semibold" : ""}`}
              >
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: cor(c.nome) }} />
                <span className="truncate">{c.nome}</span>
                <span className="text-xs tabular-nums text-slate-500">{numero(c.unidades)} un</span>
                <span className="text-right tabular-nums text-tinta">{percentual(c.receita / total)}</span>
              </button>
            </li>
          ))}
        </ul>
        {atual && (
          <ul className="max-h-40 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2">
            {daCategoria.map((p) => (
              <li key={p.id}>
                <Link href={`/produtos/${p.id}`} className="block rounded px-2 py-0.5 hover:bg-slate-50" title={`${numero(p.unidades)} un · ${moeda(p.receita)}`}>
                  <span className="flex justify-between gap-2 text-xs">
                    <span className="truncate text-tinta">{p.nome}</span>
                    <span className="tabular-nums text-slate-500">{moeda(p.receita)}</span>
                  </span>
                  <span className="mt-0.5 block h-1.5 rounded-full bg-slate-100">
                    <span className="block h-full rounded-full" style={{ width: `${(p.receita / maior) * 100}%`, background: cor(atual) }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
