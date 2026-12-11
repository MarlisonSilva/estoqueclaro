import Link from "next/link";
import { GraficoGanhosGastos } from "@/components/graficos/GraficoFinanceiro";
import { RankingVendas, ReceitaMargem } from "@/components/graficos/DesempenhoProdutos";
import { ESTILO_MARGEM } from "@/components/graficos/GraficoMargens";
import { COR_MARGEM } from "@/components/graficos/tema";
import { SugestaoPreco } from "@/components/SugestaoPreco";
import { moeda } from "@/lib/formatacao";
import { resumoFinanceiro } from "@/services/financeiro";

export const dynamic = "force-dynamic";

export default async function FinanceiroPage() {
  const { resumo, totais, vendas } = await resumoFinanceiro();
  const acoes = vendas.filter((v) => v.sugestao.tipo !== "MANTER");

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

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="cartao">
          <RankingVendas produtos={vendas} />
        </section>
        <section className="cartao space-y-2">
          <h2 className="secao">Receita × margem</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {(["ABAIXO", "NA_META", "ACIMA"] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: COR_MARGEM[s] }} />
                {s === "ABAIXO" ? "Abaixo da meta / sem lucro" : ESTILO_MARGEM[s].rotulo}
              </li>
            ))}
          </ul>
          <ReceitaMargem produtos={vendas} />
        </section>
      </div>

      <section className="cartao space-y-2">
        <h2 className="secao">Recomendações de preço</h2>
        {acoes.length === 0 ? (
          <p className="text-sm text-slate-500">Margens na meta e vendas estáveis: nenhuma mudança de preço indicada.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {acoes.map((v) => (
              <li key={v.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5">
                <Link href={`/produtos/${v.id}`} className="font-medium text-tinta hover:underline">{v.nome}</Link>
                <span className="text-sm"><SugestaoPreco s={v.sugestao} motivo /></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
