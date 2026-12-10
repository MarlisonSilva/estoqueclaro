"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { moeda, numero } from "@/lib/formatacao";
import type { ResumoMes } from "@/lib/regras/financeiro";
import { COR, eixoProps, tooltipProps } from "./tema";

const reais = (v: number) => `R$ ${numero(Math.round(v / 100) / 10)} mil`;

/** Barras agrupadas: receitas (vendas concluídas) × despesas (compras de insumos) por mês. */
export function GraficoGanhosGastos({ dados }: { dados: ResumoMes[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={dados} margin={{ left: 8, right: 8 }} barGap={2} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke={COR.grade} />
        <XAxis dataKey="rotulo" {...eixoProps} tick={{ ...eixoProps.tick, fontSize: 11 }} />
        <YAxis {...eixoProps} tickFormatter={reais} width={84} />
        <Tooltip {...tooltipProps} formatter={(v, nome) => [moeda(Number(v)), nome]} />
        <Legend wrapperStyle={{ fontSize: 12 }} iconType="square" formatter={(v) => <span style={{ color: COR.texto }}>{v}</span>} />
        <Bar dataKey="ganhos" name="Receitas" fill={COR.serie1} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        <Bar dataKey="gastos" name="Despesas" fill={COR.serie2} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
