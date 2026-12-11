"use client";

import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { numero } from "@/lib/formatacao";
import type { LinhaGrafico } from "@/lib/regras/previsao";
import { COR, eixoProps, tooltipProps } from "./tema";

/** Série mensal real (consumo ou demanda), ajuste do melhor método e previsão dos próximos meses (tracejada). */
export function GraficoPrevisao({
  dados,
  unidade,
  nomes = { real: "Consumo real", previsao: "Previsão" },
}: {
  dados: LinhaGrafico[];
  unidade: string;
  nomes?: { real: string; previsao: string };
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={dados} margin={{ left: 8, right: 16, top: 8 }}>
        <CartesianGrid vertical={false} stroke={COR.grade} />
        <XAxis dataKey="rotulo" {...eixoProps} tick={{ ...eixoProps.tick, fontSize: 11 }} />
        <YAxis {...eixoProps} tickFormatter={(v: number) => numero(v)} width={56} />
        <Tooltip {...tooltipProps} formatter={(v, nome) => [`${numero(Math.round(Number(v)))} ${unidade}`, nome]} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line dataKey="real" name={nomes.real} stroke={COR.texto} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
        <Line dataKey="ajustado" name="Ajuste do modelo" stroke={COR.serie2} strokeOpacity={0.6} dot={false} isAnimationActive={false} />
        <Line dataKey="previsao" name={nomes.previsao} stroke={COR.serie1} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
