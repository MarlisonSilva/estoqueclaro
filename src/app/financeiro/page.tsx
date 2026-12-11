import Link from "next/link";
import { GraficoGanhosGastos } from "@/components/graficos/GraficoFinanceiro";
import { SugestaoPreco } from "@/components/SugestaoPreco";
import { moeda, numero, percentual } from "@/lib/formatacao";
import { resumoFinanceiro } from "@/services/financeiro";

export const dynamic = "force-dynamic";

export default async function FinanceiroPage() {
  const { resumo, totais, vendas } = await resumoFinanceiro();

  const cards = [
    { rotulo: "Receitas", valor: moeda(totais.ganhos) },
    { rotulo: "Despesas", valor: moeda(totais.gastos) },
    { rotulo: "Resultado", valor: moeda(totais.resultado), negativo: totais.resultado < 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="titulo">Financeiro</h1>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
          <h2 className="secao">Receitas × despesas · 12 meses</h2>
          <dl className="flex flex-wrap gap-x-6 text-sm">
            {cards.map((c) => (
              <div key={c.rotulo} className="flex gap-1.5">
                <dt className="text-slate-500">{c.rotulo}</dt>
                <dd className={`font-semibold tabular-nums ${c.negativo ? "text-red-700" : "text-tinta"}`}>{c.valor}</dd>
              </div>
            ))}
          </dl>
        </div>
        <GraficoGanhosGastos dados={resumo} />
      </section>

      <section className="cartao overflow-x-auto p-0 pt-4">
        <h2 className="secao px-4">Produtos mais vendidos · 12 meses</h2>
        <table className="tabela mt-3">
          <thead>
            <tr>
              <th>Produto</th>
              <th className="num">Unidades</th>
              <th className="num">Receita</th>
              <th className="num" title="Últimos 3 meses contra os mesmos meses do ano anterior">Vendas vs ano anterior</th>
              <th className="num">Margem</th>
              <th>Sugestão</th>
            </tr>
          </thead>
          <tbody>
            {vendas.map((v) => {
              return (
                <tr key={v.id}>
                  <td>
                    <Link href={`/produtos/${v.id}`} className="font-medium text-tinta hover:underline">{v.nome}</Link>
                  </td>
                  <td className="num">{numero(v.unidades)}</td>
                  <td className="num">{moeda(v.receita)}</td>
                  <td className={`num ${v.variacao === null ? "text-slate-400" : v.variacao < 0 ? "text-red-700" : "text-emerald-700"}`}>
                    {v.variacao === null ? "—" : `${v.variacao > 0 ? "+" : ""}${percentual(v.variacao)}`}
                  </td>
                  <td className={`num ${v.situacao === "PREJUIZO" || v.situacao === "ABAIXO" ? "font-semibold text-red-700" : ""}`}>
                    {v.margemReal === null ? "—" : percentual(v.margemReal)}
                    <span className="text-xs text-slate-400"> / {percentual(v.margemAlvo)}</span>
                  </td>
                  <td className="min-w-56 text-sm">
                    <SugestaoPreco s={v.sugestao} motivo />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
