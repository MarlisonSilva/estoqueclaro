import Link from "next/link";
import { GraficoDiasRestantes } from "@/components/graficos/GraficoDiasRestantes";
import { GraficoMargens } from "@/components/graficos/GraficoMargens";
import { ESTILO_SEMAFORO } from "@/components/Semaforo";
import { data, moeda, numero, percentual } from "@/lib/formatacao";
import type { Semaforo } from "@/lib/regras/alertas";
import { dadosDashboard } from "@/services/alertas";

export const dynamic = "force-dynamic";

export default async function Painel() {
  const d = await dadosDashboard();
  const c = d.cards;
  const atencao = d.alertas.filter((a) => a.semaforo !== "VERDE");
  const vencendo = d.alertas.filter((a) => a.riscosValidade.length > 0);
  const conta = (s: Semaforo) => d.alertas.filter((a) => a.semaforo === s).length;
  const custoCompras = atencao.reduce((t, a) => t + a.custoSugerido, 0);
  const foraDaMeta = d.margens.filter((m) => m.abaixoDaMeta);

  const cards = [
    { rotulo: "Valor em estoque", valor: moeda(c.valorEstoque), href: "/insumos" },
    { rotulo: "Pedidos em produção", valor: String(c.emProducao), detalhe: `${c.aguardandoArte} aguardando arte`, href: "/pedidos?status=EM_PRODUCAO" },
    { rotulo: "Insumos monitorados", valor: String(c.totalInsumos), detalhe: `${c.totalInsumos - atencao.length} em dia`, href: "/insumos" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="titulo">Painel</h1>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((k) => (
          <Link key={k.rotulo} href={k.href} className="cartao block hover:border-slate-300">
            <p className="text-sm text-slate-500">{k.rotulo}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-tinta">{k.valor}</p>
            {k.detalhe && <p className="text-xs text-slate-500">{k.detalhe}</p>}
          </Link>
        ))}
      </div>

      <section className="cartao space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="secao">Estoque</h2>
          <p className="flex flex-wrap gap-3 text-sm text-slate-600">
            {(["ZERADO", "VERMELHO", "AMARELO"] as const).map((s) => (
              <span key={s}>
                <span aria-hidden>{ESTILO_SEMAFORO[s].icone}</span> {ESTILO_SEMAFORO[s].rotulo}: <strong>{conta(s)}</strong>
              </span>
            ))}
          </p>
        </div>
        {atencao.length > 0 ? (
          <>
            <p className="text-xs text-slate-500">Barra = dias até acabar · traço = prazo de entrega</p>
            <GraficoDiasRestantes alertas={atencao} />
            <p className="border-t border-slate-100 pt-3 text-sm text-slate-600">
              Compra sugerida: <strong className="text-tinta">{moeda(custoCompras)}</strong>
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-500">Nada para comprar hoje.</p>
        )}
      </section>

      {vencendo.length > 0 && (
        <section className="cartao space-y-3">
          <h2 className="secao">Vence antes de acabar</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {vencendo.flatMap((a) =>
              a.riscosValidade.map((r) => (
                <li key={`${a.id}-${r.validade.getTime()}`} className="flex flex-wrap justify-between gap-2 py-2">
                  <Link href={`/insumos/${a.id}`} className="font-semibold text-tinta hover:underline">{a.nome}</Link>
                  <span className={r.vencido ? "font-semibold text-red-700" : "text-slate-600"}>
                    {numero(Math.round(r.quantidade * 10) / 10)} {a.unidade} {r.vencido ? "vencido em" : "vence"} {data(r.validade)}
                    {!r.vencido && (r.acabaEm ? ` · acaba ~${data(r.acabaEm)}` : " · sem consumo")}
                  </span>
                </li>
              )),
            )}
          </ul>
        </section>
      )}

      <section className="cartao space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="secao">Margem por produto</h2>
          <Link href="/financeiro" className="link-acao">Sugestões de preço</Link>
        </div>
        <GraficoMargens dados={d.margens} />
        {foraDaMeta.length > 0 && (
          <ul className="space-y-1 text-sm">
            {foraDaMeta.map((m) => (
              <li key={m.id} className="text-red-700">
                <Link href={`/produtos/${m.id}`} className="font-semibold hover:underline">{m.nome}</Link>:{" "}
                {m.margemReal < 0 ? "vende com prejuízo" : `margem ${percentual(m.margemReal)} (meta ${percentual(m.margemAlvo)})`} · preço {moeda(m.precoPraticado)}, para a meta {moeda(m.precoSugerido)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
