import Link from "next/link";
import { ModalNovoProduto } from "@/components/ModalNovoProduto";
import { ESTILO_MARGEM } from "@/components/graficos/GraficoMargens";
import { moeda, numero, percentual } from "@/lib/formatacao";
import { situacaoMargem } from "@/lib/regras/custo";
import { listarProdutosComAnalise } from "@/services/produtos";

export const dynamic = "force-dynamic";

function url(inativos: boolean, categoria?: string) {
  const p = new URLSearchParams();
  if (inativos) p.set("inativos", "1");
  if (categoria) p.set("categoria", categoria);
  const q = p.toString();
  return q ? `/produtos?${q}` : "/produtos";
}

// Mesmo desenho do painel: resumo no topo, depois a lista com margem × meta em barra.
export default async function ProdutosPage({ searchParams }: { searchParams: Promise<{ inativos?: string; categoria?: string }> }) {
  const { inativos, categoria } = await searchParams;
  const comInativos = inativos === "1";
  const todos = (await listarProdutosComAnalise(comInativos)).map((p) => ({
    ...p,
    situacao: situacaoMargem(p.analise.margemReal, p.analise.margemAlvo),
  }));

  const categorias = [...new Set(todos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const produtos = categoria ? todos.filter((p) => p.categoria === categoria) : todos;

  const ativos = todos.filter((p) => p.ativo);
  const revisar = ativos.filter((p) => p.situacao === "PREJUIZO" || p.situacao === "ABAIXO").length;
  const comMargem = ativos.filter((p) => p.analise.margemReal !== null);
  const margemMedia = comMargem.length ? comMargem.reduce((s, p) => s + (p.analise.margemReal ?? 0), 0) / comMargem.length : null;

  const indicadores = [
    { rotulo: "Produtos ativos", valor: numero(ativos.length), detalhe: `${categorias.length} categorias` },
    { rotulo: "Margem média", valor: margemMedia === null ? "—" : percentual(margemMedia) },
    { rotulo: "Abaixo da meta", valor: numero(revisar), alerta: revisar > 0 },
  ];

  const escala = Math.max(0.6, ...produtos.map((p) => Math.max(p.analise.margemReal ?? 0, p.analise.margemAlvo) + 0.05));
  const pos = (m: number) => `${Math.max(0, Math.min(100, (m / escala) * 100))}%`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">Produtos</h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {indicadores.map((k) => (
            <li key={k.rotulo} className="flex items-baseline gap-1.5">
              <span className="text-slate-500">{k.rotulo}</span>
              <strong className={`text-lg tabular-nums ${k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
              {k.detalhe && <span className="text-xs text-slate-400">{k.detalhe}</span>}
            </li>
          ))}
        </ul>
        <ModalNovoProduto />
      </div>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filtrar por categoria" className="flex flex-wrap gap-2">
            <Link href={url(comInativos)} className="chip" aria-current={!categoria ? "page" : undefined}>
              Todas <span className="tabular-nums opacity-70">{todos.length}</span>
            </Link>
            {categorias.map((c) => (
              <Link key={c} href={url(comInativos, c)} className="chip" aria-current={categoria === c ? "page" : undefined}>
                {c} <span className="tabular-nums opacity-70">{todos.filter((p) => p.categoria === c).length}</span>
              </Link>
            ))}
          </nav>
          <Link href={url(!comInativos, categoria)} className="text-sm text-slate-500 hover:underline">
            {comInativos ? "Ocultar inativos" : "Mostrar inativos"}
          </Link>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {(["PREJUIZO", "ABAIXO", "NA_META", "ACIMA"] as const).map((s) => (
            <li key={s} className="flex items-center gap-1.5">
              <span aria-hidden className={`h-2 w-3 rounded-sm ${ESTILO_MARGEM[s].barra}`} />
              {ESTILO_MARGEM[s].rotulo}
            </li>
          ))}
          <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-0.5 bg-tinta" />meta do produto</li>
        </ul>

        <div className="-mx-5 overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Produto</th>
                <th className="num">Custo</th>
                <th className="num">Preço</th>
                <th className="w-[30%] min-w-56">Margem × meta</th>
                <th className="num">Preço p/ meta</th>
              </tr>
            </thead>
            <tbody>
              {produtos.map((p) => {
                const a = p.analise;
                const e = ESTILO_MARGEM[p.situacao];
                const abaixo = p.situacao === "PREJUIZO" || p.situacao === "ABAIXO";
                return (
                  <tr key={p.id} className={p.ativo ? "" : "opacity-50"}>
                    <td className="min-w-48">
                      <Link href={`/produtos/${p.id}`} className="font-semibold text-tinta hover:underline">
                        {p.nome}
                      </Link>
                      {!p.ativo && <span className="ml-2 text-xs text-slate-500">(inativo)</span>}
                      <span className="block text-xs text-slate-500">{p.categoria}</span>
                    </td>
                    <td className="num">{moeda(a.custoTotal)}</td>
                    <td className="num font-medium text-tinta">{moeda(a.precoPraticado)}</td>
                    <td>
                      <div
                        className="relative h-2.5 rounded-full bg-slate-100"
                        role="img"
                        aria-label={`Margem ${a.margemReal === null ? "sem preço" : percentual(a.margemReal)}; meta ${percentual(a.margemAlvo)}`}
                      >
                        <div className={`absolute inset-y-0 left-0 rounded-full ${e.barra}`} style={{ width: pos(a.margemReal ?? 0) }} />
                        <div className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(a.margemAlvo) }} title="Meta" />
                      </div>
                      <p className="mt-1 flex justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          <span className={`font-semibold ${abaixo ? "text-red-700" : "text-tinta"}`}>
                            {a.margemReal === null ? "sem preço" : percentual(a.margemReal)}
                          </span>{" "}
                          · meta {percentual(a.margemAlvo)}
                        </span>
                        <span className={e.texto}>{e.rotulo}</span>
                      </p>
                    </td>
                    <td className={`num ${abaixo ? "font-medium text-red-700" : "text-slate-500"}`}>{moeda(a.precoSugerido)}</td>
                  </tr>
                );
              })}
              {produtos.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    {categoria ? "Nenhum produto nesta categoria." : "Nenhum produto cadastrado."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
