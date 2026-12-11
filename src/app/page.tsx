import Link from "next/link";
import { GraficoDiasRestantes } from "@/components/graficos/GraficoDiasRestantes";
import { GraficoMargens } from "@/components/graficos/GraficoMargens";
import { ESTILO_SEMAFORO } from "@/components/Semaforo";
import { data, moeda, numero } from "@/lib/formatacao";
import type { Semaforo } from "@/lib/regras/alertas";
import { dadosDashboard } from "@/services/alertas";

export const dynamic = "force-dynamic";

// Ordem de leitura: o que já parou a produção, o que vai parar, o que é hora de comprar.
const GRUPOS: { cor: Semaforo; titulo: string }[] = [
  { cor: "ZERADO", titulo: "Esgotados" },
  { cor: "VERMELHO", titulo: "Críticos · acabam antes da entrega" },
  { cor: "AMARELO", titulo: "Comprar · atingiram o ponto de pedido" },
];

export default async function Painel() {
  const hoje = new Date();
  const d = await dadosDashboard(hoje);
  const c = d.cards;
  const atencao = d.alertas.filter((a) => a.semaforo !== "VERDE");
  const vencendo = d.alertas.flatMap((a) => a.riscosValidade.map((r) => ({ ...r, insumo: a })));
  const compraTotal = atencao.reduce((t, a) => t + a.custoSugerido, 0);
  const revisar = d.produtos.filter((p) => p.situacao === "PREJUIZO" || p.situacao === "ABAIXO").length;

  const indicadores = [
    { rotulo: "Valor em estoque", valor: moeda(c.valorEstoque), href: "/insumos" },
    { rotulo: "Em produção", valor: numero(c.emProducao), detalhe: `${c.aguardandoArte} aguardando arte`, href: "/pedidos?status=EM_PRODUCAO" },
    { rotulo: "Insumos que exigem compra", valor: numero(atencao.length), detalhe: atencao.length ? `${moeda(compraTotal)} sugeridos` : `de ${c.totalInsumos}`, href: "#estoque", alerta: atencao.some((a) => a.semaforo !== "AMARELO") },
    { rotulo: "Preços a revisar", valor: numero(revisar), detalhe: `de ${d.produtos.length} produtos`, href: "#precos", alerta: revisar > 0 },
  ];

  return (
    <div className="space-y-6">
      <h1 className="titulo">Painel</h1>

      <div className="cartao grid grid-cols-2 gap-y-4 divide-slate-100 p-0 lg:grid-cols-4 lg:divide-x">
        {indicadores.map((k) => (
          <Link key={k.rotulo} href={k.href} className="block px-5 py-4 hover:bg-slate-50">
            <p className="text-sm text-slate-500">{k.rotulo}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums ${k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</p>
            {k.detalhe && <p className="text-xs text-slate-500">{k.detalhe}</p>}
          </Link>
        ))}
      </div>

      <section id="estoque" className="cartao scroll-mt-6 space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="secao">Estoque</h2>
          <Link href="/insumos" className="link-acao">Todos os insumos</Link>
        </div>
        {atencao.length === 0 && <p className="text-sm text-slate-500">Nenhum insumo precisa de compra agora.</p>}
        {GRUPOS.map((g) => {
          const lista = atencao.filter((a) => a.semaforo === g.cor);
          if (lista.length === 0) return null;
          return (
            <div key={g.cor}>
              <h3 className="flex items-center gap-2 border-b border-slate-200 pb-1 text-sm font-semibold text-tinta">
                <span aria-hidden className={`inline-block size-2.5 rounded-full ${ESTILO_SEMAFORO[g.cor].barra}`} />
                {g.titulo} <span className="font-normal text-slate-500">({lista.length})</span>
              </h3>
              <GraficoDiasRestantes alertas={lista} hoje={hoje} />
            </div>
          );
        })}
        {atencao.length > 0 && <p className="text-xs text-slate-500">Barra: dias de estoque estimados · traço: prazo de entrega.</p>}
      </section>

      {vencendo.length > 0 && (
        <section className="cartao space-y-2 p-0 pt-4">
          <h2 className="secao px-4">Validade · vence antes de ser usado</h2>
          <table className="tabela">
            <thead>
              <tr>
                <th>Insumo</th>
                <th className="num">Quantidade</th>
                <th>Validade</th>
                <th>Lote acaba (estimado)</th>
              </tr>
            </thead>
            <tbody>
              {vencendo.map((r) => (
                <tr key={`${r.insumo.id}-${r.validade.getTime()}`}>
                  <td>
                    <Link href={`/insumos/${r.insumo.id}`} className="font-medium text-tinta hover:underline">{r.insumo.nome}</Link>
                  </td>
                  <td className="num">{numero(Math.round(r.quantidade * 10) / 10)} {r.insumo.unidade}</td>
                  <td className={r.vencido ? "font-semibold text-red-700" : ""}>{r.vencido ? `vencido em ${data(r.validade)}` : data(r.validade)}</td>
                  <td className="text-slate-600">{r.vencido ? "—" : r.acabaEm ? `~${data(r.acabaEm)}` : "sem consumo previsto"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section id="precos" className="cartao scroll-mt-6 space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="secao">Margem por produto</h2>
          <Link href="/financeiro" className="link-acao">Vendas e sugestões</Link>
        </div>
        <GraficoMargens dados={d.produtos} />
        <p className="text-xs text-slate-500">Barra: margem real sobre o preço · traço: meta do produto.</p>
      </section>
    </div>
  );
}
