"use client";

import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { percentual } from "@/lib/formatacao";
import { COR, eixoProps, tooltipProps } from "./tema";

type Item = { nome: string; margemReal: number; margemAlvo: number; abaixoDaMeta: boolean };

/** Ranking de produtos por margem real; vermelho = abaixo da meta do produto (meta no tooltip). */
export function GraficoMargens({ dados }: { dados: Item[] }) {
  if (dados.length === 0) return <p className="text-sm text-slate-500">Nenhum produto cadastrado.</p>;
  // Nome curto no eixo; completo no tooltip.
  const linhas = dados.map((d) => ({ ...d, curto: d.nome.replace(/ personalizad[ao]$/i, "") }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, linhas.length * 44)}>
      <BarChart data={linhas} layout="vertical" margin={{ left: 8, right: 24 }} barCategoryGap={10}>
        <CartesianGrid horizontal={false} stroke={COR.grade} />
        <XAxis type="number" {...eixoProps} tickFormatter={(v: number) => percentual(v)} domain={[Math.min(0, ...dados.map((d) => d.margemReal)), "auto"]} />
        <YAxis type="category" dataKey="curto" {...eixoProps} width={150} />
        <ReferenceLine x={0} stroke={COR.eixo} />
        <Tooltip
          {...tooltipProps}
          labelFormatter={(_l, p) => (p?.[0]?.payload as Item | undefined)?.nome ?? ""}
          formatter={(v, _n, item) => [`${percentual(Number(v))} (meta ${percentual((item.payload as Item).margemAlvo)})`, "Margem real"]}
        />
        <Bar dataKey="margemReal" radius={[0, 4, 4, 0]} maxBarSize={24} isAnimationActive={false}>
          {linhas.map((d) => (
            <Cell key={d.nome} fill={d.abaixoDaMeta ? COR.negativo : COR.serie1} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
