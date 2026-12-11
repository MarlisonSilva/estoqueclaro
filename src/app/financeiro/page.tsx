import Link from "next/link";
import { GraficoGanhosGastos } from "@/components/graficos/GraficoFinanceiro";
import { LucroProdutos, RankingVendas } from "@/components/graficos/DesempenhoProdutos";
import { ESTILO_MARGEM } from "@/components/graficos/GraficoMargens";
import { COR_MARGEM } from "@/components/graficos/tema";
import { ROTULO as ROTULO_SUGESTAO } from "@/components/SugestaoPreco";
import { moeda, percentual } from "@/lib/formatacao";
import type { Sugestao } from "@/lib/regras/vendas";
import { resumoFinanceiro } from "@/services/financeiro";

export const dynamic = "force-dynamic";

const ESTILO_SUGESTAO: Record<Sugestao["tipo"], string> = {
  AUMENTAR: "bg-red-50 text-red-700",
  PROMOCAO: "bg-amber-50 text-amber-800",
  REAJUSTE: "bg-sky-50 text-sky-800",
  PARADO: "bg-slate-100 text-slate-600",
  MANTER: "bg-slate-100 text-slate-600",
};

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
          <h2 className="secao">Lucro por produto · 12 meses</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
            {(["ABAIXO", "NA_META", "ACIMA"] as const).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: COR_MARGEM[s] }} />
                {s === "ABAIXO" ? "Abaixo da meta" : ESTILO_MARGEM[s].rotulo}
              </li>
            ))}
          </ul>
          <LucroProdutos produtos={vendas} />
        </section>
      </div>

      <section className="cartao space-y-2">
        <h2 className="secao">Recomendações de preço</h2>
        {acoes.length === 0 ? (
          <p className="text-sm text-slate-500">Margens na meta e vendas estáveis: nenhuma mudança de preço indicada.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {acoes.map((v) => {
              const s = v.sugestao;
              const novo = "preco" in s ? s.preco : null;
              return (
                <li key={v.id}>
                  <Link href={`/produtos/${v.id}`} className="block h-full space-y-2 rounded-lg border border-slate-200 p-3 hover:border-slate-300 hover:bg-slate-50">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-medium text-tinta">{v.nome}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${ESTILO_SUGESTAO[s.tipo]}`}>{ROTULO_SUGESTAO[s.tipo]}</span>
                    </span>
                    <span className="flex items-baseline gap-2 tabular-nums">
                      <span className={novo !== null ? "text-sm text-slate-500 line-through" : "text-lg font-semibold text-tinta"}>{moeda(v.preco)}</span>
                      {novo !== null && <span className="text-lg font-semibold text-tinta">{moeda(novo)}</span>}
                      {v.margemReal !== null && (
                        <span className="ml-auto text-xs text-slate-500">margem {percentual(v.margemReal)} · meta {percentual(v.margemAlvo)}</span>
                      )}
                    </span>
                    <span className="block text-xs text-slate-500">{s.motivo}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
