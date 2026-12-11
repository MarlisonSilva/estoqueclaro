"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { moeda, numero } from "@/lib/formatacao";
import type { ResumoMes } from "@/lib/regras/financeiro";
import { COR, eixoProps } from "./tema";

const reais = (v: number) => (Math.abs(v) >= 1000 ? `R$ ${numero(Math.round(v / 100) / 10)} mil` : `R$ ${numero(v)}`);
// Resultado é recessivo (cinza): o sinal já aparece pela posição acima/abaixo do zero.
const COR_RESULTADO = "#d6d5ce";

const SERIES = [
  { chave: "ganhos", nome: "Receitas", cor: COR.serie1, tipo: "linha" },
  { chave: "gastos", nome: "Despesas", cor: COR.serie2, tipo: "linha" },
  { chave: "resultado", nome: "Resultado", cor: COR_RESULTADO, tipo: "barra" },
] as const;

function Dica({ active, payload, label }: { active?: boolean; payload?: { payload: ResumoMes }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-semibold text-tinta">{label}</p>
      {SERIES.map((s) => (
        <p key={s.chave} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span aria-hidden className={s.tipo === "linha" ? "h-0.5 w-3" : "size-2.5 rounded-sm"} style={{ background: s.cor }} />
            {s.nome}
          </span>
          <span className={`tabular-nums ${s.chave === "resultado" ? `font-semibold ${m.resultado < 0 ? "text-red-700" : "text-tinta"}` : "text-tinta"}`}>
            {moeda(m[s.chave])}
          </span>
        </p>
      ))}
    </div>
  );
}

/** Linhas: o que entrou (vendas concluídas) e o que saiu (compras de insumos). Barras: o que sobrou no mês. Um eixo só, em R$. */
export function GraficoGanhosGastos({ dados }: { dados: ResumoMes[] }) {
  return (
    <div>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
        {SERIES.map((s) => (
          <li key={s.chave} className="flex items-center gap-1.5">
            <span aria-hidden className={s.tipo === "linha" ? "h-0.5 w-4 rounded" : "h-2.5 w-3 rounded-sm"} style={{ background: s.cor }} />
            {s.nome}
            {s.tipo === "barra" && <span className="text-slate-400">(receitas − despesas)</span>}
          </li>
        ))}
      </ul>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={dados} margin={{ left: 8, right: 8, top: 8 }}>
          <CartesianGrid vertical={false} stroke={COR.grade} />
          <XAxis dataKey="rotulo" {...eixoProps} tick={{ ...eixoProps.tick, fontSize: 11 }} />
          <YAxis {...eixoProps} tickFormatter={reais} width={84} />
          <ReferenceLine y={0} stroke={COR.eixo} />
          <Tooltip content={<Dica />} cursor={{ stroke: COR.eixo, strokeWidth: 1 }} />
          <Bar dataKey="resultado" name="Resultado" fill={COR_RESULTADO} radius={[4, 4, 4, 4]} maxBarSize={32} isAnimationActive={false} />
          <Line dataKey="ganhos" name="Receitas" stroke={COR.serie1} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: COR.serie1 }} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
          <Line dataKey="gastos" name="Despesas" stroke={COR.serie2} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: COR.serie2 }} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
