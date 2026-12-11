import Link from "next/link";
import { ESTILO_MARGEM, GraficoMargens } from "@/components/graficos/GraficoMargens";
import { PainelEstoque } from "@/components/graficos/PainelEstoque";
import { VendasCategorias } from "@/components/graficos/VendasCategorias";
import { moeda, numero } from "@/lib/formatacao";
import { linhasDeRisco } from "@/lib/regras/painel";
import { dadosDashboard } from "@/services/alertas";

export const dynamic = "force-dynamic";

// Ordem de leitura: estoque (o que para a produção), depois rentabilidade e vendas.
export default async function Painel() {
  const hoje = new Date();
  const d = await dadosDashboard(hoje);
  const c = d.cards;
  const linhas = linhasDeRisco(d.alertas, hoje);
  const atencao = linhas.filter((l) => l.estado !== "VERDE").length;
  const revisar = d.produtos.filter((p) => p.situacao === "PREJUIZO" || p.situacao === "ABAIXO").length;

  const indicadores = [
    { rotulo: "Valor em estoque", valor: moeda(c.valorEstoque), href: "/insumos" },
    { rotulo: "Em produção", valor: numero(c.emProducao), detalhe: `+${c.aguardandoArte} aguardando arte`, href: "/pedidos?status=EM_PRODUCAO" },
    { rotulo: "Insumos que exigem atenção", valor: numero(atencao), detalhe: `de ${c.totalInsumos}`, href: "#estoque", alerta: atencao > 0 },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">Painel</h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {indicadores.map((k) => (
            <li key={k.rotulo}>
              <Link href={k.href} className="flex items-baseline gap-1.5 hover:underline">
                <span className="text-slate-500">{k.rotulo}</span>
                <strong className={`text-lg tabular-nums ${k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
                {k.detalhe && <span className="text-xs text-slate-400">{k.detalhe}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <section id="estoque" className="cartao scroll-mt-6">
        <PainelEstoque linhas={linhas} />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section id="precos" className="cartao scroll-mt-6 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="secao">
              Margem × meta
              {revisar > 0 && <span className="ml-2 text-sm font-normal text-red-700">{revisar} abaixo da meta</span>}
            </h2>
            <Link href="/financeiro" className="link-acao">Vendas e sugestões</Link>
          </div>
          <details className="group text-xs text-slate-600">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-slate-500 hover:text-tinta">
              <span aria-hidden className="transition-transform group-open:rotate-90">›</span> Entenda os indicadores
            </summary>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {(["ABAIXO", "NA_META", "ACIMA"] as const).map((s) => (
                <li key={s} className="flex items-center gap-1.5">
                  <span aria-hidden className={`h-2 w-3 rounded-sm ${ESTILO_MARGEM[s].barra}`} />
                  {ESTILO_MARGEM[s].rotulo}
                </li>
              ))}
              <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-0.5 bg-tinta" />meta do produto</li>
            </ul>
          </details>
          <GraficoMargens dados={d.produtos} />
        </section>

        <section className="cartao space-y-3 self-start">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="secao">Vendas por categoria · 12 meses</h2>
            <Link href="/produtos" className="link-acao">Produtos</Link>
          </div>
          <VendasCategorias produtos={d.produtos} />
        </section>
      </div>
    </div>
  );
}
