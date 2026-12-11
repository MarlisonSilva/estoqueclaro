import Link from "next/link";
import { AcoesPedido } from "@/components/AcoesPedido";
import { FiltroAutoEnvio } from "@/components/FiltroAutoEnvio";
import { ModalNovoPedido } from "@/components/ModalNovoPedido";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { dataHora, moeda, numero, ROTULO_STATUS } from "@/lib/formatacao";
import { proximosStatus, STATUS_ABERTOS, STATUS_PEDIDO, type StatusPedido } from "@/lib/regras/producao";
import { listarMovimentacoesDoPedido } from "@/services/movimentacoes";
import { contarPorStatus, listarPedidos } from "@/services/pedidos";
import { listarProdutosComAnalise } from "@/services/produtos";
import { mudarStatusAction } from "./actions";

export const dynamic = "force-dynamic";

// Cor do status: bolinha + rótulo (nunca só a cor), no mesmo formato do semáforo.
const ESTILO_STATUS: Record<StatusPedido, { pilula: string; ponto: string }> = {
  AGUARDANDO_ARTE: { pilula: "bg-amber-50 text-amber-900 ring-amber-200", ponto: "bg-[#fab219]" },
  EM_PRODUCAO: { pilula: "bg-sky-50 text-sky-900 ring-sky-200", ponto: "bg-[#2a78d6]" },
  CONCLUIDO: { pilula: "bg-emerald-50 text-emerald-800 ring-emerald-200", ponto: "bg-[#0ca30c]" },
  CANCELADO: { pilula: "bg-slate-100 text-slate-600 ring-slate-200", ponto: "bg-slate-400" },
};

type Props = { searchParams: Promise<{ id?: string; status?: string; produto?: string; cliente?: string }> };
const idValido = (v?: string) => (v && Number.isInteger(Number(v)) ? Number(v) : undefined);

export default async function PedidosPage({ searchParams }: Props) {
  const f = await searchParams;
  const id = idValido(f.id);
  // Sem filtro, só o que ainda pede ação. O link de um pedido específico mostra qualquer status.
  const status = f.status ?? (id ? "TODOS" : "ABERTOS");
  const [{ itens, total }, produtos, contagem, movsPedido] = await Promise.all([
    listarPedidos({ id, status, produtoId: idValido(f.produto), cliente: f.cliente }),
    listarProdutosComAnalise(),
    contarPorStatus(),
    id ? listarMovimentacoesDoPedido(id) : Promise.resolve([]),
  ]);

  const n = (s: string) => contagem.find((c) => c.status === s)?._count ?? 0;
  const abertos = STATUS_ABERTOS.reduce((s, x) => s + n(x), 0);
  const comFalta = itens.filter((p) => p.faltas.length > 0).length;

  const indicadores = [
    { rotulo: "Aguardando arte", valor: numero(n("AGUARDANDO_ARTE")) },
    { rotulo: "Em produção", valor: numero(n("EM_PRODUCAO")) },
    ...(comFalta > 0 ? [{ rotulo: "Sem insumo para produzir", valor: numero(comFalta), alerta: true }] : []),
  ];

  const url = (s: string) => {
    const p = new URLSearchParams();
    if (s !== "ABERTOS") p.set("status", s);
    if (f.produto) p.set("produto", f.produto);
    if (f.cliente) p.set("cliente", f.cliente);
    const q = p.toString();
    return q ? `/pedidos?${q}` : "/pedidos";
  };
  const abas = [
    { s: "ABERTOS", rotulo: "Pendentes", n: abertos },
    ...STATUS_PEDIDO.map((s) => ({ s, rotulo: ROTULO_STATUS[s], n: n(s) })),
    { s: "TODOS", rotulo: "Todos", n: contagem.reduce((t, c) => t + c._count, 0) },
  ];
  const filtrando = !!(id || f.produto || f.cliente);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">Pedidos</h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {indicadores.map((k) => (
            <li key={k.rotulo} className="flex items-baseline gap-1.5">
              <span className="text-slate-500">{k.rotulo}</span>
              <strong className={`text-lg tabular-nums ${"alerta" in k && k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
            </li>
          ))}
        </ul>
        <ModalNovoPedido produtos={produtos.map((p) => ({ id: p.id, nome: p.nome, preco: p.analise.precoPraticado }))} />
      </div>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filtrar por status" className="flex flex-wrap gap-2">
            {abas.map((a) => (
              <Link key={a.s} href={url(a.s)} className="chip" aria-current={status === a.s && !id ? "page" : undefined}>
                {a.rotulo} <span className="tabular-nums opacity-70">{numero(a.n)}</span>
              </Link>
            ))}
          </nav>
          {/* Filtros via GET: funcionam sem JavaScript e ficam na URL. */}
          <FiltroAutoEnvio className="flex flex-wrap items-center gap-2">
            {status !== "ABERTOS" && <input type="hidden" name="status" value={status} />}
            <label htmlFor="f-produto" className="sr-only">Produto</label>
            <select id="f-produto" name="produto" defaultValue={f.produto ?? ""} className="campo w-48 py-1.5">
              <option value="">Todos os produtos</option>
              {produtos.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>
            <label htmlFor="f-cliente" className="sr-only">Cliente</label>
            <input id="f-cliente" name="cliente" type="search" defaultValue={f.cliente} className="campo w-44 py-1.5" placeholder="Buscar cliente" />
            {filtrando && (
              <Link href={id || status === "ABERTOS" ? "/pedidos" : `/pedidos?status=${status}`} className="text-sm whitespace-nowrap text-slate-500 hover:underline">
                Limpar
              </Link>
            )}
          </FiltroAutoEnvio>
        </div>

        <p className="text-xs text-slate-500">
          {id
            ? `Pedido #${id}.`
            : total > itens.length
              ? `Mostrando os ${numero(itens.length)} mais recentes de ${numero(total)}.`
              : `${numero(total)} ${total === 1 ? "pedido" : "pedidos"}.`}
        </p>

        <div className="-mx-5 overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Produto</th>
                <th className="num">Qtd.</th>
                <th className="num">Total</th>
                <th>Status</th>
                <th>Próximo passo</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((p) => {
                const s = p.status as StatusPedido;
                const e = ESTILO_STATUS[s];
                return (
                  <tr key={p.id} className={`align-top ${s === "CANCELADO" ? "text-slate-500" : ""}`}>
                    <td className="whitespace-nowrap">
                      <Link href={`/pedidos?id=${p.id}`} className="font-semibold text-tinta hover:underline">#{p.id}</Link>
                      <span className="block text-xs text-slate-500">{dataHora(p.criadoEm)}</span>
                    </td>
                    <td>{p.cliente ?? <span className="text-slate-400">—</span>}</td>
                    <td className="min-w-40">
                      <Link href={`/produtos/${p.produto.id}`} className="hover:underline">{p.produto.nome}</Link>
                    </td>
                    <td className="num">{numero(p.quantidade)}</td>
                    <td className="num">
                      <span className="font-medium text-tinta">{moeda(p.precoUnitario * p.quantidade)}</span>
                      {p.quantidade > 1 && <span className="block text-xs text-slate-400">{moeda(p.precoUnitario)} un</span>}
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ${e.pilula}`}>
                        <span aria-hidden className={`size-2 rounded-full ${e.ponto}`} />
                        {ROTULO_STATUS[s]}
                      </span>
                      {p.faltas.length > 0 && (
                        <p className="mt-1.5 max-w-56 text-xs text-red-700" title="Saldo atual não cobre este pedido">
                          Falta {p.faltas.map((x) => `${x.nome} (${numero(x.falta)} ${x.unidade})`).join(", ")}
                        </p>
                      )}
                    </td>
                    <td>
                      <AcoesPedido action={mudarStatusAction.bind(null, p.id)} proximos={proximosStatus(s)} emProducao={s === "EM_PRODUCAO"} />
                    </td>
                  </tr>
                );
              })}
              {itens.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">Nenhum pedido encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {id && (
        <section className="cartao space-y-3 p-0 pt-4">
          <h2 className="secao px-5">Movimentações de estoque do pedido #{id}</h2>
          <TabelaMovimentacoes itens={movsPedido} />
        </section>
      )}
    </div>
  );
}
