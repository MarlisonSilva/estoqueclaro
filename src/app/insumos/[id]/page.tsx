import Link from "next/link";
import { notFound } from "next/navigation";
import { FormInsumo } from "@/components/FormInsumo";
import { FormMovimentacao } from "@/components/FormMovimentacao";
import { GraficoPrevisao } from "@/components/graficos/GraficoPrevisao";
import { Semaforo } from "@/components/Semaforo";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { data, moeda, numero, percentual, ROTULO_TIPO_MOVIMENTACAO } from "@/lib/formatacao";
import { TIPOS_MOVIMENTACAO } from "@/lib/regras/estoque";
import { analisarEstoque } from "@/services/alertas";
import { listarCategorias, obterInsumo } from "@/services/insumos";
import { atualizarInsumoAction, excluirInsumoAction, reativarInsumoAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function InsumoPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const hoje = new Date();
  const [insumo, categorias, [alerta]] = await Promise.all([obterInsumo(id), listarCategorias(), analisarEstoque(hoje, id)]);
  if (!insumo || !alerta) notFound();
  const previsao = alerta.previsao;

  // Só os campos que os formulários (client components) precisam.
  const opcao = { id: insumo.id, nome: insumo.nome, unidade: insumo.unidade, quantidadeEstoque: insumo.quantidadeEstoque, custoUnitario: insumo.custoUnitario };
  const dados = { nome: insumo.nome, categoria: insumo.categoria, unidade: insumo.unidade, estoqueMinimo: insumo.estoqueMinimo, prazoEntregaDias: insumo.prazoEntregaDias };
  const usado = insumo._count.movimentacoes > 0 || insumo.fichaItens.length > 0;
  const u = insumo.unidade;
  const comprarAte = alerta.comprarAte;
  const atrasado = comprarAte !== null && comprarAte.getTime() < hoje.getTime();
  const emRisco = new Set(alerta.riscosValidade.map((r) => r.validade.getTime()));
  const lotesComValidade = alerta.lotes.filter((l) => l.validade);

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

      <div className="cartao grid grid-cols-2 gap-y-4 p-0 lg:grid-cols-4 lg:divide-x lg:divide-slate-100">
        <div className="px-5 py-4">
          <p className="text-sm text-slate-500">Saldo</p>
          <p className="text-xl font-semibold">{numero(insumo.quantidadeEstoque)} {u}</p>
          <p className="text-xs text-slate-500">mínimo {numero(insumo.estoqueMinimo)} · {moeda(insumo.quantidadeEstoque * insumo.custoUnitario)}</p>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-slate-500">Acaba em (estimado)</p>
          <p className="text-xl font-semibold">{alerta.semaforo === "ZERADO" ? "Esgotado" : alerta.acabaEm ? `~${data(alerta.acabaEm)}` : "—"}</p>
          <p className="text-xs text-slate-500">
            {alerta.consumoDiario > 0 ? `${numero(Math.round(alerta.consumoDiario * 300) / 10)} ${u}/mês` : "sem consumo"} · entrega {insumo.prazoEntregaDias} d
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-slate-500">Comprar até</p>
          <p className={`text-xl font-semibold ${atrasado || alerta.semaforo === "ZERADO" ? "text-red-700" : ""}`}>
            {alerta.semaforo === "ZERADO" || atrasado ? "Hoje" : comprarAte ? data(comprarAte) : "—"}
          </p>
          <p className="text-xs text-slate-500">
            {alerta.quantidadeSugerida > 0 ? `${numero(alerta.quantidadeSugerida)} ${u} · ${moeda(alerta.custoSugerido)}` : "sem compra agora"}
            {alerta.diasSemEstoque > 0 && alerta.semaforo !== "ZERADO" && ` · ~${Math.ceil(alerta.diasSemEstoque)} d sem material`}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-sm text-slate-500">Custo médio</p>
          <p className="text-xl font-semibold">{moeda(insumo.custoUnitario)}</p>
          <p className="text-xs text-slate-500">por {u}</p>
        </div>
      </div>

      {lotesComValidade.length > 0 && (
        <section className="cartao space-y-2 p-0 pt-4">
          <h2 className="secao px-4">Lotes em estoque</h2>
          <table className="tabela">
            <thead>
              <tr>
                <th>Compra</th>
                <th className="num">Quantidade</th>
                <th>Validade</th>
              </tr>
            </thead>
            <tbody>
              {alerta.lotes.map((l, i) => {
                const risco = l.validade && emRisco.has(l.validade.getTime());
                return (
                  <tr key={i} className={risco ? "text-red-700" : ""}>
                    <td>{data(l.data)}</td>
                    <td className="num">{numero(Math.round(l.quantidade * 10) / 10)} {u}</td>
                    <td className={risco ? "font-semibold" : ""}>
                      {l.validade ? data(l.validade) : "—"}
                      {risco && (l.validade!.getTime() < hoje.getTime() ? " · vencido" : " · vence antes de ser usado")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-4 pb-3 text-xs text-slate-500">Lotes estimados: o saldo é atribuído às compras mais recentes e consumido por validade (FEFO).</p>
        </section>
      )}

      <section className="cartao space-y-3">
        <h2 className="secao">Consumo mensal ({u})</h2>
        {previsao.melhor ? (
          <>
            <GraficoPrevisao dados={previsao.grafico} unidade={u} />
            <details className="text-sm">
              <summary className="cursor-pointer text-slate-500">
                Previsão por {previsao.melhor.nome.toLowerCase()} · erro médio de ±{numero(Math.round(previsao.melhor.erros.rqem))} {u}/mês
              </summary>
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
          <p className="text-sm text-slate-500">Histórico insuficiente para prever (são precisos 5 meses completos). Usando a média dos últimos 30 dias.</p>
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
        <p className="flex flex-wrap gap-x-4 px-4 text-sm">
          {TIPOS_MOVIMENTACAO.map((t) => (
            <Link key={t} href={`/movimentacoes?insumo=${id}&tipo=${t}`} className="text-slate-500 hover:text-tinta hover:underline">
              {ROTULO_TIPO_MOVIMENTACAO[t]}
            </Link>
          ))}
        </p>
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
