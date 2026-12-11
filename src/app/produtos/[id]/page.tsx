import Link from "next/link";
import { notFound } from "next/navigation";
import { FormItemFicha } from "@/components/FormItemFicha";
import { FormProduto } from "@/components/FormProduto";
import { ESTILO_MARGEM } from "@/components/graficos/GraficoMargens";
import { GraficoPrevisao } from "@/components/graficos/GraficoPrevisao";
import { moeda, numero, percentual } from "@/lib/formatacao";
import { listarInsumos } from "@/services/insumos";
import { situacaoMargem } from "@/lib/regras/custo";
import { previsaoDoProduto } from "@/services/previsao";
import { obterProdutoComAnalise } from "@/services/produtos";
import {
  atualizarProdutoAction,
  excluirProdutoAction,
  reativarProdutoAction,
  removerItemFichaAction,
  salvarItemFichaAction,
} from "../actions";

export const dynamic = "force-dynamic";

export default async function ProdutoPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [produto, insumos, demanda] = await Promise.all([obterProdutoComAnalise(id), listarInsumos(), previsaoDoProduto(id)]);
  if (!produto) notFound();
  const a = produto.analise;
  const itemPorInsumo = new Map(produto.itens.map((i) => [i.insumoId, i]));

  const situacao = ESTILO_MARGEM[situacaoMargem(a.margemReal, a.margemAlvo)];
  const cards = [
    { rotulo: "Custo por unidade", valor: moeda(a.custoTotal), detalhe: `insumos ${moeda(a.custoInsumos)} + operacional ${moeda(a.custoOperacional)}` },
    { rotulo: "Preço praticado", valor: moeda(a.precoPraticado), detalhe: a.precoInformado ? `lucro ${moeda(a.lucroUnitario)} por unidade` : "sem preço informado: usando o sugerido" },
    { rotulo: "Margem real", valor: a.margemReal === null ? "—" : percentual(a.margemReal), detalhe: situacao.rotulo, cor: situacao.texto },
    { rotulo: "Preço para a meta", valor: moeda(a.precoSugerido), detalhe: `custo ÷ (1 − ${percentual(a.margemAlvo)})` },
  ];

  return (
    <div className="space-y-6">
      <Link href="/produtos" className="text-sm text-slate-500 hover:underline">
        ← Produtos
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">
          {produto.nome}
          {!produto.ativo && <span className="ml-2 text-base font-normal text-slate-500">(inativo)</span>}
        </h1>
        {produto.ativo ? (
          <form action={excluirProdutoAction.bind(null, id)}>
            <button className="btn-perigo" title={produto.totalPedidos ? "Tem pedidos: será apenas desativado" : "Sem pedidos: será excluído"}>
              {produto.totalPedidos ? "Desativar" : "Excluir"}
            </button>
          </form>
        ) : (
          <form action={reativarProdutoAction.bind(null, id)}>
            <button className="btn-secundario">Reativar</button>
          </form>
        )}
      </div>

      <div className="cartao grid grid-cols-2 gap-y-4 p-0 lg:grid-cols-4 lg:divide-x lg:divide-slate-100">
        {cards.map((c) => (
          <div key={c.rotulo} className="px-5 py-4">
            <p className="text-sm text-slate-500">{c.rotulo}</p>
            <p className={`text-xl font-semibold ${c.cor ?? ""}`}>{c.valor}</p>
            <p className="text-xs text-slate-500">{c.detalhe}</p>
          </div>
        ))}
      </div>

      <section className="cartao space-y-4 p-0 pt-4">
        <div className="px-4">
          <h2 className="secao">Composição e custos · por unidade</h2>
          {a.custoPerda > 0 && (
            <p className="text-sm text-slate-500">
              {moeda(a.custoPerda)} de cada unidade são perdas de produção ({percentual(a.custoPerda / a.custoTotal)} do custo).
            </p>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Insumo</th>
                <th className="num">Qtd.</th>
                <th className="num">Perda</th>
                <th className="num">Custo unit.</th>
                <th className="num">Custo</th>
                <th className="num">% do custo</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {a.itens.map((i) => (
                <tr key={i.insumoId}>
                  <td>
                    <Link href={`/insumos/${i.insumoId}`} className="hover:underline">
                      {i.nome}
                    </Link>
                  </td>
                  <td className="num">{numero(i.quantidade)} {i.unidade}</td>
                  <td className="num">{percentual(i.perdaPercentual)}</td>
                  <td className="num text-slate-500">{moeda(i.custoUnitario)}/{i.unidade}</td>
                  <td className="num">{moeda(i.custo)}</td>
                  <td className="num">{a.custoTotal > 0 ? percentual(i.custo / a.custoTotal) : "—"}</td>
                  <td className="text-right">
                    <form action={removerItemFichaAction.bind(null, id, itemPorInsumo.get(i.insumoId)!.id)}>
                      <button className="text-xs text-red-600 hover:underline" aria-label={`Remover ${i.nome}`}>
                        remover
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={4}>Custo operacional (tempo/energia)</td>
                <td className="num">{moeda(a.custoOperacional)}</td>
                <td className="num">{a.custoTotal > 0 ? percentual(a.custoOperacional / a.custoTotal) : "—"}</td>
                <td />
              </tr>
            </tbody>
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={4} className="px-3 py-2">Custo real por unidade</td>
                <td className="num px-3 py-2">{moeda(a.custoTotal)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="border-t border-slate-100 p-4">
          <h3 className="mb-2 text-sm font-semibold">Adicionar ou alterar insumo</h3>
          <FormItemFicha
            action={salvarItemFichaAction.bind(null, id)}
            insumos={insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade }))}
            itensAtuais={produto.itens.map((i) => ({ insumoId: i.insumoId, quantidade: i.quantidade, perdaPercentual: i.perdaPercentual }))}
          />
        </div>
      </section>

      <section className="cartao space-y-3">
        <h2 className="secao">Demanda mensal (unidades pedidas)</h2>
        {demanda.melhor ? (
          <>
            <GraficoPrevisao dados={demanda.grafico} unidade="un" nomes={{ real: "Pedidos", previsao: "Previsão" }} />
            <p className="text-sm text-slate-500">
              Próximo mês: ~{numero(Math.round(demanda.previsoes[0].valor))} un (±{numero(Math.round(demanda.melhor.erros.rqem))}) · {demanda.melhor.nome.toLowerCase()}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-500">Histórico insuficiente para prever (são precisos 5 meses completos de pedidos).</p>
        )}
      </section>

      <details className="cartao">
        <summary className="cursor-pointer font-semibold">Dados do produto</summary>
        <div className="mt-4">
        <FormProduto
          action={atualizarProdutoAction.bind(null, id)}
          valores={{ nome: produto.nome, categoria: produto.categoria, custoOperacional: produto.custoOperacional, margemAlvo: produto.margemAlvo, precoVenda: produto.precoVenda }}
          precoSugerido={a.precoSugerido}
        />
        </div>
      </details>
    </div>
  );
}
