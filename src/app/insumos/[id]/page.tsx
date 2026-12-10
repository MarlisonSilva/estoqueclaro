import Link from "next/link";
import { notFound } from "next/navigation";
import { FormInsumo } from "@/components/FormInsumo";
import { FormMovimentacao } from "@/components/FormMovimentacao";
import { Semaforo } from "@/components/Semaforo";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { moeda, numero } from "@/lib/formatacao";
import { analisarEstoque } from "@/services/alertas";
import { listarCategorias, obterInsumo } from "@/services/insumos";
import { atualizarInsumoAction, excluirInsumoAction, reativarInsumoAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function InsumoPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [insumo, categorias, alertas] = await Promise.all([obterInsumo(id), listarCategorias(), analisarEstoque()]);
  if (!insumo) notFound();
  // Insumo inativo não entra nos alertas.
  const alerta = alertas.find((a) => a.id === id);

  // Só os campos que os formulários (client components) precisam.
  const opcao = { id: insumo.id, nome: insumo.nome, unidade: insumo.unidade, quantidadeEstoque: insumo.quantidadeEstoque, custoUnitario: insumo.custoUnitario };
  const dados = { nome: insumo.nome, categoria: insumo.categoria, unidade: insumo.unidade, estoqueMinimo: insumo.estoqueMinimo, prazoEntregaDias: insumo.prazoEntregaDias };
  const usado = insumo._count.movimentacoes > 0 || insumo.fichaItens.length > 0;
  return (
    <div className="space-y-6">
      <Link href="/insumos" className="text-sm text-slate-500 hover:underline">
        ← Insumos
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">
          {insumo.nome}
          {!insumo.ativo && <span className="ml-2 text-base font-normal text-slate-500">(inativo)</span>}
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

      {/* O que decidir sobre este insumo: situação, quanto dura e quanto comprar. */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {alerta && (
          <div className="cartao">
            <p className="text-sm text-slate-500">Situação</p>
            <p className="my-1">
              <Semaforo cor={alerta.semaforo} />
            </p>
            <p className="text-xs text-slate-500">{alerta.motivo}</p>
          </div>
        )}
        <div className="cartao">
          <p className="text-sm text-slate-500">Saldo</p>
          <p className={`text-xl font-semibold ${insumo.quantidadeEstoque < insumo.estoqueMinimo ? "text-red-600" : ""}`}>
            {numero(insumo.quantidadeEstoque)} {insumo.unidade}
          </p>
          <p className="text-xs text-slate-500">mínimo {numero(insumo.estoqueMinimo)} {insumo.unidade}</p>
        </div>
        {alerta && (
          <>
            <div className="cartao">
              <p className="text-sm text-slate-500">Dias restantes</p>
              <p className="text-xl font-semibold">
                {Number.isFinite(alerta.diasRestantes) ? numero(Math.round(alerta.diasRestantes * 10) / 10) : "sem consumo"}
              </p>
              <p className="text-xs text-slate-500">entrega leva {insumo.prazoEntregaDias} dias</p>
            </div>
            <div className="cartao">
              <p className="text-sm text-slate-500">Comprar</p>
              <p className="text-xl font-semibold">
                {alerta.quantidadeSugerida > 0 ? `${numero(alerta.quantidadeSugerida)} ${insumo.unidade}` : "nada agora"}
              </p>
              {alerta.custoSugerido > 0 && <p className="text-xs text-slate-500">cerca de {moeda(alerta.custoSugerido)}</p>}
            </div>
          </>
        )}
      </div>
      <p className="text-sm text-slate-500">
        Custo médio {moeda(insumo.custoUnitario)} · valor em estoque {moeda(insumo.quantidadeEstoque * insumo.custoUnitario)}
      </p>

      {insumo.ativo && (
        <section className="cartao space-y-3">
          <h2 className="font-semibold">Nova movimentação</h2>
          <FormMovimentacao insumos={[opcao]} insumoInicial={insumo.id} />
        </section>
      )}

      <details className="cartao">
        <summary className="cursor-pointer font-semibold">Editar dados do insumo</summary>
        <div className="mt-4">
          <FormInsumo action={atualizarInsumoAction.bind(null, id)} valores={dados} categorias={categorias} unidadeTravada={usado} />
        </div>
      </details>

      {insumo.fichaItens.length > 0 && (
        <section className="cartao space-y-2">
          <h2 className="font-semibold">Usado nas fichas técnicas</h2>
          <ul className="list-inside list-disc text-sm">
            {insumo.fichaItens.map((f) => (
              <li key={f.id}>
                <Link href={`/produtos/${f.produto.id}`} className="text-marca hover:underline">
                  {f.produto.nome}
                </Link>{" "}
                — {numero(f.quantidade)} {insumo.unidade} por unidade
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cartao space-y-3 p-0 pt-4">
        <div className="flex items-center justify-between px-4">
          <h2 className="font-semibold">Últimas movimentações</h2>
          <Link href={`/movimentacoes?insumo=${id}`} className="text-sm text-marca hover:underline">
            Ver todas ({insumo._count.movimentacoes})
          </Link>
        </div>
        <TabelaMovimentacoes itens={insumo.movimentacoes} unidade={insumo.unidade} />
      </section>
    </div>
  );
}
