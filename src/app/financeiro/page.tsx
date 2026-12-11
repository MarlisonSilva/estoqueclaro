import Link from "next/link";
import { GraficoGanhosGastos } from "@/components/graficos/GraficoFinanceiro";
import { DesempenhoProdutos } from "@/components/graficos/DesempenhoProdutos";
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

  const atual = resumo[resumo.length - 1];
  const fechados = resumo.slice(0, -1).filter((m) => m.ganhos > 0 || m.gastos > 0);
  const melhor = fechados.reduce<(typeof resumo)[number] | null>((m, x) => (!m || x.resultado > m.resultado ? x : m), null);
  const pior = fechados.reduce<(typeof resumo)[number] | null>((m, x) => (!m || x.resultado < m.resultado ? x : m), null);
  // De cada R$ 100 vendidos, quanto sobrou depois das compras de insumos.
  const sobra = totais.ganhos > 0 ? totais.resultado / totais.ganhos : null;

  const indicadores = [
    { rotulo: "Receitas", valor: moeda(totais.ganhos) },
    { rotulo: "Despesas", valor: moeda(totais.gastos) },
    { rotulo: "Resultado", valor: moeda(totais.resultado), detalhe: sobra === null ? undefined : `${percentual(sobra)} da receita`, negativo: totais.resultado < 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">
          Financeiro <span className="text-base font-normal text-slate-500">· últimos 12 meses</span>
        </h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {indicadores.map((k) => (
            <li key={k.rotulo} className="flex items-baseline gap-1.5">
              <span className="text-slate-500">{k.rotulo}</span>
              <strong className={`text-lg tabular-nums ${k.negativo ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
              {k.detalhe && <span className="text-xs text-slate-400">{k.detalhe}</span>}
            </li>
          ))}
        </ul>
      </div>

      <section className="cartao space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="secao">Entrou × saiu, mês a mês</h2>
          <p className="text-xs text-slate-500">
            {atual && (
              <>
                {atual.rotulo} até agora:{" "}
                <strong className={`tabular-nums ${atual.resultado < 0 ? "text-red-700" : "text-tinta"}`}>{moeda(atual.resultado)}</strong>
              </>
            )}
            {melhor && pior && melhor !== pior && (
              <>
                {" "}· melhor mês {melhor.rotulo} (<span className="tabular-nums">{moeda(melhor.resultado)}</span>) · pior {pior.rotulo} (
                <span className={`tabular-nums ${pior.resultado < 0 ? "text-red-700" : ""}`}>{moeda(pior.resultado)}</span>)
              </>
            )}
          </p>
        </div>
        <GraficoGanhosGastos dados={resumo} />
        <p className="text-xs text-slate-400">Receitas = pedidos concluídos no mês. Despesas = compras de insumos (entradas de estoque).</p>
      </section>

      <section className="cartao">
        <DesempenhoProdutos produtos={vendas} />
      </section>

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
