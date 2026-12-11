import Link from "next/link";
import { ModalNovoInsumo } from "@/components/ModalNovoInsumo";
import { COR_ESTADO, LEGENDA_ESTADO } from "@/components/graficos/tema";
import { data, moeda, numero } from "@/lib/formatacao";
import { linhaDeRisco } from "@/lib/regras/painel";
import { analisarEstoque } from "@/services/alertas";
import { listarCategorias, listarInsumos } from "@/services/insumos";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ busca?: string; categoria?: string; inativos?: string }> };

function url(f: { busca?: string; categoria?: string; inativos?: boolean }) {
  const p = new URLSearchParams();
  if (f.busca) p.set("busca", f.busca);
  if (f.categoria) p.set("categoria", f.categoria);
  if (f.inativos) p.set("inativos", "1");
  const q = p.toString();
  return q ? `/insumos?${q}` : "/insumos";
}

// Mesmo desenho do painel: resumo no topo, depois a lista com a duração do estoque em barra.
export default async function InsumosPage({ searchParams }: Props) {
  const f = await searchParams;
  const inativos = f.inativos === "1";
  const hoje = new Date();
  const [todos, categorias, alertas] = await Promise.all([
    listarInsumos({ busca: f.busca, inativos }),
    listarCategorias(),
    analisarEstoque(hoje),
  ]);
  const alertaDe = new Map(alertas.map((a) => [a.id, a]));
  const insumos = (f.categoria ? todos.filter((i) => i.categoria === f.categoria) : todos).map((i) => {
    const a = alertaDe.get(i.id);
    return { ...i, alerta: a, linha: a && linhaDeRisco(a, hoje) };
  });

  // Resumo do estoque inteiro (ativos), independente do filtro.
  const valorEstoque = alertas.reduce((s, a) => s + a.quantidadeEstoque * a.custoUnitario, 0);
  const atencao = alertas.filter((a) => linhaDeRisco(a, hoje).estado !== "VERDE").length;
  const valorLista = insumos.reduce((s, i) => s + i.quantidadeEstoque * i.custoUnitario, 0);

  const indicadores = [
    { rotulo: "Valor em estoque", valor: moeda(valorEstoque) },
    { rotulo: "Insumos ativos", valor: numero(alertas.length), detalhe: `${categorias.length} categorias` },
    { rotulo: "Exigem atenção", valor: numero(atencao), alerta: atencao > 0 },
  ];

  const linhas = insumos.flatMap((i) => (i.linha ? [i.linha] : []));
  const alvo = Math.max(0, ...linhas.map((l) => Math.max(l.prazo * 1.5, l.venceEm ?? 0)));
  const escala = [30, 60, 90, 180].find((e) => e >= alvo) ?? 180;
  const pos = (d: number) => `${Math.max(0, Math.min(100, (d / escala) * 100))}%`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">Insumos</h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
          {indicadores.map((k) => (
            <li key={k.rotulo} className="flex items-baseline gap-1.5">
              <span className="text-slate-500">{k.rotulo}</span>
              <strong className={`text-lg tabular-nums ${k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
              {k.detalhe && <span className="text-xs text-slate-400">{k.detalhe}</span>}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-4">
          <Link href="/movimentacoes" className="link-acao">Histórico de movimentações</Link>
          <ModalNovoInsumo categorias={categorias} />
        </div>
      </div>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filtrar por categoria" className="flex flex-wrap gap-2">
            <Link href={url({ ...f, categoria: undefined, inativos })} className="chip" aria-current={!f.categoria ? "page" : undefined}>
              Todas <span className="tabular-nums opacity-70">{todos.length}</span>
            </Link>
            {categorias.map((c) => {
              const n = todos.filter((i) => i.categoria === c).length;
              if (n === 0 && f.categoria !== c) return null;
              return (
                <Link key={c} href={url({ ...f, categoria: c, inativos })} className="chip" aria-current={f.categoria === c ? "page" : undefined}>
                  {c} <span className="tabular-nums opacity-70">{n}</span>
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-4">
            {/* Busca via GET: funciona sem JavaScript e fica na URL. */}
            <form className="flex items-center gap-2">
              {f.categoria && <input type="hidden" name="categoria" value={f.categoria} />}
              {inativos && <input type="hidden" name="inativos" value="1" />}
              <label htmlFor="busca" className="sr-only">Buscar por nome</label>
              <input id="busca" name="busca" type="search" defaultValue={f.busca} className="campo w-44 py-1.5" placeholder="Buscar por nome" />
            </form>
            <Link href={url({ ...f, inativos: !inativos })} className="text-sm whitespace-nowrap text-slate-500 hover:underline">
              {inativos ? "Ocultar inativos" : "Mostrar inativos"}
            </Link>
          </div>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {LEGENDA_ESTADO.map((x) => (
            <li key={x.e} className="flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-3 rounded-sm" style={{ background: COR_ESTADO[x.e] }} />
              {x.rotulo}
            </li>
          ))}
          <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-0.5 bg-tinta" />prazo de entrega</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2 rotate-45" style={{ background: COR_ESTADO.VALIDADE }} />validade</li>
        </ul>

        <div className="-mx-5 overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Insumo</th>
                <th className="num">Saldo</th>
                <th className="w-[30%] min-w-56">Quanto tempo dura · 0 a {escala} d</th>
                <th className="num">Custo unit.</th>
                <th className="num">Valor em estoque</th>
              </tr>
            </thead>
            <tbody>
              {insumos.map((i) => {
                const a = i.alerta;
                const l = i.linha;
                const cor = l ? COR_ESTADO[l.estado] : undefined;
                const grave = l && l.estado !== "VERDE" && l.estado !== "AMARELO";
                return (
                  <tr key={i.id} className={i.ativo ? "" : "opacity-50"}>
                    <td className="min-w-48">
                      <Link href={`/insumos/${i.id}`} className="font-semibold text-tinta hover:underline">
                        {i.nome}
                      </Link>
                      {!i.ativo && <span className="ml-2 text-xs text-slate-500">(inativo)</span>}
                      <span className="block text-xs text-slate-500">{i.categoria}</span>
                    </td>
                    <td className="num">
                      <span className="font-medium text-tinta">{numero(i.quantidadeEstoque)}</span> {i.unidade}
                      <span className="block text-xs text-slate-400">mín. {numero(i.estoqueMinimo)}</span>
                    </td>
                    <td>
                      {l ? (
                        <>
                          <div
                            className="relative h-2.5 rounded-full bg-slate-100"
                            role="img"
                            aria-label={`${i.nome}: ${l.dias === null ? "sem consumo" : `${Math.round(l.dias)} dias`}; entrega em ${l.prazo} dias${l.venceEm !== null ? `; validade em ${l.venceEm} dias` : ""}`}
                          >
                            {l.dias !== null && <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: pos(l.dias), background: cor }} />}
                            <div className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(l.prazo) }} title={`Entrega: ${l.prazo} d`} />
                            {l.venceEm !== null && (
                              <div
                                className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ring-2 ring-white"
                                style={{ left: pos(l.venceEm), background: COR_ESTADO.VALIDADE }}
                                title={`Validade: ${l.venceEm} d`}
                              />
                            )}
                          </div>
                          <p className="mt-1 flex justify-between gap-2 text-xs text-slate-500">
                            <span>
                              <span className="font-semibold" style={{ color: grave ? cor : "var(--color-tinta)" }}>
                                {l.estado === "ZERADO" ? "esgotado" : l.dias === null ? "sem consumo" : l.dias > 365 ? "> 1 ano" : `${numero(Math.round(l.dias))} d`}
                              </span>{" "}
                              · entrega {l.prazo} d
                            </span>
                            {l.venceEm !== null ? (
                              <span style={{ color: COR_ESTADO[l.estado === "VENCIDO" ? "VENCIDO" : "VALIDADE"] }}>
                                {l.venceEm < 0 ? `venceu há ${-l.venceEm} d` : `vence em ${l.venceEm} d`}
                              </span>
                            ) : (
                              a && a.semaforo !== "VERDE" && a.semaforo !== "ZERADO" && a.acabaEm && <span>acaba ~{data(a.acabaEm)}</span>
                            )}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="num">{moeda(i.custoUnitario)}</td>
                    <td className="num">{moeda(i.quantidadeEstoque * i.custoUnitario)}</td>
                  </tr>
                );
              })}
              {insumos.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Nenhum insumo encontrado.
                  </td>
                </tr>
              )}
            </tbody>
            {insumos.length > 0 && (
              <tfoot>
                <tr className="font-semibold text-tinta">
                  <td colSpan={4} className="px-4 py-3">Total ({insumos.length} insumos)</td>
                  <td className="num px-4 py-3">{moeda(valorLista)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
