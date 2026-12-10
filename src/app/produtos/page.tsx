import Link from "next/link";
import { FormProduto } from "@/components/FormProduto";
import { moeda, percentual } from "@/lib/formatacao";
import { listarProdutosComAnalise } from "@/services/produtos";
import { criarProdutoAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function ProdutosPage({ searchParams }: { searchParams: Promise<{ inativos?: string }> }) {
  const { inativos } = await searchParams;
  const produtos = await listarProdutosComAnalise(inativos === "1");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Produtos</h1>
        <Link href={inativos === "1" ? "/produtos" : "/produtos?inativos=1"} className="text-sm text-slate-500 hover:underline">
          {inativos === "1" ? "Ocultar inativos" : "Mostrar inativos"}
        </Link>
      </div>

      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead>
            <tr>
              <th>Produto</th>
              <th className="num">Custo</th>
              <th className="num">Preço</th>
              <th className="num">Preço p/ meta</th>
              <th className="num">Margem / meta</th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((p) => {
              const a = p.analise;
              return (
                <tr key={p.id} className={p.ativo ? "" : "opacity-50"}>
                  <td>
                    <Link href={`/produtos/${p.id}`} className="font-medium text-marca hover:underline">
                      {p.nome}
                    </Link>
                    {!p.ativo && <span className="ml-2 text-xs text-slate-500">(inativo)</span>}
                  </td>
                  <td className="num">{moeda(a.custoTotal)}</td>
                  <td className="num">{moeda(a.precoPraticado)}</td>
                  <td className="num text-slate-500">{moeda(a.precoSugerido)}</td>
                  <td className={`num font-semibold ${a.abaixoDaMeta ? "text-red-600" : "text-emerald-700"}`}>
                    {a.margemReal === null ? "—" : percentual(a.margemReal)}
                    <span className="font-normal text-slate-400"> / {percentual(a.margemAlvo)}</span>
                  </td>
                </tr>
              );
            })}
            {produtos.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Nenhum produto cadastrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <details className="cartao">
        <summary className="cursor-pointer font-semibold">Novo produto</summary>
        <div className="mt-4">
          <FormProduto action={criarProdutoAction} />
        </div>
      </details>
    </div>
  );
}
