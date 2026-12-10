import Link from "next/link";
import { notFound } from "next/navigation";
import { FormInsumo } from "@/components/FormInsumo";
import { FormMovimentacao } from "@/components/FormMovimentacao";
import { GraficoPrevisao } from "@/components/graficos/GraficoPrevisao";
import { Semaforo } from "@/components/Semaforo";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { data, moeda, numero, percentual } from "@/lib/formatacao";
import { analisarEstoque } from "@/services/alertas";
import { listarCategorias, obterInsumo } from "@/services/insumos";
import { previsaoDoInsumo } from "@/services/previsao";
import { atualizarInsumoAction, excluirInsumoAction, reativarInsumoAction } from "../actions";

export const dynamic = "force-dynamic";

const DIA = 86400000;

export default async function InsumoPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [insumo, categorias, [alerta], previsao] = await Promise.all([obterInsumo(id), listarCategorias(), analisarEstoque(new Date(), id), previsaoDoInsumo(id)]);
  if (!insumo || !alerta || !previsao) notFound();

  // Só os campos que os formulários (client components) precisam.
  const opcao = { id: insumo.id, nome: insumo.nome, unidade: insumo.unidade, quantidadeEstoque: insumo.quantidadeEstoque, custoUnitario: insumo.custoUnitario };
  const dados = { nome: insumo.nome, categoria: insumo.categoria, unidade: insumo.unidade, estoqueMinimo: insumo.estoqueMinimo, prazoEntregaDias: insumo.prazoEntregaDias };
  const usado = insumo._count.movimentacoes > 0 || insumo.fichaItens.length > 0;
  const u = insumo.unidade;
  const comprarAte = previsao.acabaEm && new Date(previsao.acabaEm.getTime() - insumo.prazoEntregaDias * DIA);

  return (
    <div className="space-y-6">
      <Link href="/insumos" className="text-sm text-slate-500 hover:underline">
        ← Insumos
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo flex flex-wrap items-center gap-3">
          {insumo.nome}
          {insumo.ativo ? <Semaforo cor={alerta.semaforo} /> : <span className="text-base font-normal text-slate-500">(inativo)</span>}
        </h1>
        {insumo.ativo ? (
          <form action={excluirInsumoAction.bind(null, id)}>
            <button className="btn-perigo" title={usado ? "Tem histórico: será apenas desativado" : "Nunca foi usado: será excluído"}>
              {usado ? "Desativar" : "Excluir"}
            </button>
          </form>
        ) : (
          <form action={reativarInsumoAction.bind(null, id)}>
            <button className="btn-secundario">Reativar</button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="cartao">
          <p className="text-sm text-slate-500">Saldo</p>
          <p className="text-xl font-semibold">{numero(insumo.quantidadeEstoque)} {u}</p>
          <p className="text-xs text-slate-500">mínimo {numero(insumo.estoqueMinimo)} · {moeda(insumo.quantidadeEstoque * insumo.custoUnitario)}</p>
        </div>
        <div className="cartao">
          <p className="text-sm text-slate-500">Acaba em</p>
          <p className="text-xl font-semibold">{previsao.acabaEm ? `~${data(previsao.acabaEm)}` : "—"}</p>
          <p className="text-xs text-slate-500">pela previsão · entrega leva {insumo.prazoEntregaDias} d</p>
        </div>
        <div className="cartao">
          <p className="text-sm text-slate-500">Comprar até</p>
          <p className={`text-xl font-semibold ${comprarAte && comprarAte.getTime() < Date.now() ? "text-red-700" : ""}`}>
            {comprarAte ? (comprarAte.getTime() < Date.now() ? "Hoje" : data(comprarAte)) : "—"}
          </p>
          <p className="text-xs text-slate-500">
            {previsao.compra ? `${numero(previsao.compra)} ${u} · ${moeda(previsao.compra * insumo.custoUnitario)}` : "sem compra no próximo mês"}
          </p>
        </div>
        <div className="cartao">
          <p className="text-sm text-slate-500">Custo médio</p>
          <p className="text-xl font-semibold">{moeda(insumo.custoUnitario)}</p>
          <p className="text-xs text-slate-500">por {u}</p>
        </div>
      </div>

      {alerta.riscosValidade.length > 0 && (
        <ul className="erro space-y-1">
          {alerta.riscosValidade.map((r) => (
            <li key={r.validade.getTime()}>
              {numero(Math.round(r.quantidade * 10) / 10)} {u} {r.vencido ? "vencido em" : "vence"} {data(r.validade)}
              {!r.vencido && (r.acabaEm ? `, mas só acaba ~${data(r.acabaEm)}` : ", sem consumo")}
            </li>
          ))}
        </ul>
      )}

      <section className="cartao space-y-3">
        <h2 className="secao">Consumo mensal ({u})</h2>
        {previsao.melhor ? (
          <>
            <GraficoPrevisao dados={previsao.grafico} unidade={u} />
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">Método: {previsao.melhor.nome}</summary>
              <table className="tabela mt-2">
                <thead>
                  <tr>
                    <th>Método</th>
                    <th className="num">Erro médio ({u})</th>
                    <th className="num">Erro %</th>
                  </tr>
                </thead>
                <tbody>
                  {previsao.modelos.map((m, i) => (
                    <tr key={m.nome} className={i === 0 ? "font-semibold" : "text-slate-500"}>
                      <td>{m.nome}</td>
                      <td className="num">{numero(Math.round(m.erros.rqem))}</td>
                      <td className="num">{m.erros.epam === null ? "—" : percentual(m.erros.epam)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </>
        ) : (
          <p className="text-sm text-slate-500">Histórico curto: a previsão precisa de 5 meses completos.</p>
        )}
      </section>

      {insumo.ativo && (
        <section id="lancar" className="cartao scroll-mt-6 space-y-3">
          <h2 className="secao">Lançar movimentação</h2>
          <FormMovimentacao insumos={[opcao]} insumoInicial={insumo.id} />
        </section>
      )}

      <section className="cartao space-y-3 p-0 pt-4">
        <div className="flex items-center justify-between px-4">
          <h2 className="secao">Últimas movimentações</h2>
          <Link href={`/movimentacoes?insumo=${id}`} className="link-acao">
            Ver todas ({insumo._count.movimentacoes})
          </Link>
        </div>
        <TabelaMovimentacoes itens={insumo.movimentacoes.slice(0, 10)} unidade={u} />
      </section>

      <details className="cartao">
        <summary className="cursor-pointer font-semibold">Dados do insumo</summary>
        <div className="mt-4 space-y-4">
          <FormInsumo action={atualizarInsumoAction.bind(null, id)} valores={dados} categorias={categorias} unidadeTravada={usado} />
          {insumo.fichaItens.length > 0 && (
            <p className="text-sm text-slate-600">
              Usado em:{" "}
              {insumo.fichaItens.map((f, i) => (
                <span key={f.id}>
                  {i > 0 && ", "}
                  <Link href={`/produtos/${f.produto.id}`} className="text-marca hover:underline">{f.produto.nome}</Link> ({numero(f.quantidade)} {u}/un)
                </span>
              ))}
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
