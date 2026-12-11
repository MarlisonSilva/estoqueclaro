"use client";

import Link from "next/link";
import { useState } from "react";
import { numero, percentual } from "@/lib/formatacao";
import type { Semaforo } from "@/lib/regras/alertas";
import type { EstadoRisco, LinhaRisco } from "@/lib/regras/painel";
import { COR_ESTADO } from "./tema";

const SITUACOES: { s: Semaforo; rotulo: string }[] = [
  { s: "VERDE", rotulo: "Normal" },
  { s: "AMARELO", rotulo: "Comprar" },
  { s: "VERMELHO", rotulo: "Crítico" },
  { s: "ZERADO", rotulo: "Esgotado" },
];

/** Símbolo + rótulo de cada estado: o formato distingue os estados mesmo sem cor. */
const ESTADO: Record<EstadoRisco, { icone: string; rotulo: string; dica: string }> = {
  VENCIDO: { icone: "!", rotulo: "Vencido", dica: "Lote com validade vencida" },
  ZERADO: { icone: "✕", rotulo: "Esgotado", dica: "Sem saldo em estoque" },
  VERMELHO: { icone: "▲", rotulo: "Risco de falta", dica: "Acaba antes da entrega do pedido" },
  VALIDADE: { icone: "◆", rotulo: "Risco de validade", dica: "Um lote vence antes de ser usado" },
  AMARELO: { icone: "●", rotulo: "Comprar", dica: "Hora de comprar" },
  VERDE: { icone: "✓", rotulo: "Normal", dica: "Estoque suficiente" },
};
const ICONE_SEMAFORO: Record<Semaforo, string> = { VERDE: "✓", AMARELO: "●", VERMELHO: "▲", ZERADO: "✕" };

type Filtro = Semaforo | "VALIDADE" | null;

/** Escala em dias, redonda, que cabe o prazo e a validade mais distantes da lista. */
function escalaDias(linhas: LinhaRisco[]) {
  const alvo = Math.max(...linhas.map((l) => Math.max(l.prazo * 1.5, l.venceEm ?? 0)), 0);
  return [30, 60, 90, 180].find((e) => e >= alvo) ?? 180;
}

function rotuloDias(l: LinhaRisco) {
  if (l.estado === "ZERADO") return "esgotado";
  if (l.dias === null) return "sem consumo";
  if (l.dias > 365) return "> 1 ano";
  return `${numero(Math.round(l.dias))} d`;
}

/**
 * Saúde do estoque (resumo + filtros) ligada à lista de riscos (barras em dias).
 * Clicar numa situação filtra a lista; cada insumo expande para mostrar os detalhes.
 * Só insumos: o sistema não guarda estoque de produto acabado.
 */
export function PainelEstoque({ linhas }: { linhas: LinhaRisco[] }) {
  const [filtro, setFiltro] = useState<Filtro>(null);
  const total = linhas.length;
  const contagem = (s: Semaforo) => linhas.filter((l) => l.semaforo === s).length;
  const acoes = total - contagem("VERDE");
  const comValidade = linhas.filter((l) => l.venceEm !== null).length;
  const alternar = (f: Filtro) => setFiltro((atual) => (atual === f ? null : f));

  const visiveis = linhas.filter((l) =>
    filtro === null ? l.estado !== "VERDE" : filtro === "VALIDADE" ? l.venceEm !== null : l.semaforo === filtro,
  );
  const escala = escalaDias(visiveis);
  const pos = (d: number) => `${Math.max(0, Math.min(100, (d / escala) * 100))}%`;
  const marcas = [0, escala / 3, (escala * 2) / 3, escala];
  const chip = (ativo: boolean) =>
    `flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm hover:bg-slate-100 ${ativo ? "bg-slate-100 font-semibold ring-1 ring-slate-300" : ""}`;

  return (
    <div className="grid gap-5 xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-8">
      <div className="space-y-2">
        <h2 className="secao">Saúde do estoque</h2>
        <p className="flex items-baseline gap-2">
          <span className="text-3xl font-semibold tabular-nums text-tinta">{acoes}</span>
          <span className="text-sm text-slate-600">{acoes === 1 ? "ação necessária" : "ações necessárias"}</span>
        </p>
        <ul className="-mx-1 flex flex-wrap gap-1 xl:flex-col xl:gap-0.5">
          {SITUACOES.map((x) => {
            const n = contagem(x.s);
            return (
              <li key={x.s}>
                <button onClick={() => alternar(x.s)} aria-pressed={filtro === x.s} title={ESTADO[x.s].dica} className={`${chip(filtro === x.s)} xl:w-full`}>
                  <span aria-hidden className="w-3 text-center text-xs" style={{ color: COR_ESTADO[x.s] }}>{ICONE_SEMAFORO[x.s]}</span>
                  <span>{x.rotulo}</span>
                  <span className="font-semibold tabular-nums text-tinta xl:ml-auto">{n}</span>
                  <span className="text-xs tabular-nums text-slate-500">{total ? percentual(n / total) : "—"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button
          onClick={() => alternar("VALIDADE")}
          aria-pressed={filtro === "VALIDADE"}
          title="Insumos com lote que vence antes de ser usado"
          className={`${chip(filtro === "VALIDADE")} -mx-1 border-t border-slate-100 text-slate-600 xl:w-full`}
        >
          <span aria-hidden className="w-3 text-center text-xs" style={{ color: COR_ESTADO.VALIDADE }}>◆</span>
          <span>
            <b className="tabular-nums text-tinta">{comValidade}</b> {comValidade === 1 ? "alerta de validade" : "alertas de validade"}
          </span>
        </button>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="secao">
            Quanto tempo o estoque dura
            {filtro && (
              <button onClick={() => setFiltro(null)} className="ml-2 align-middle text-xs font-normal text-slate-500 hover:underline">
                limpar filtro ✕
              </button>
            )}
          </h2>
          <Link href="/insumos" className="link-acao">Todos os insumos</Link>
        </div>

        <details className="group mt-1 text-xs text-slate-600">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-slate-500 hover:text-tinta">
            <span aria-hidden className="transition-transform group-open:rotate-90">›</span> Entenda os indicadores
          </summary>
          <ul className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
            {(["VENCIDO", "ZERADO", "VERMELHO", "VALIDADE", "AMARELO", "VERDE"] as EstadoRisco[]).map((e) => (
              <li key={e} className="flex items-baseline gap-1.5">
                <span aria-hidden className="w-3 text-center" style={{ color: COR_ESTADO[e] }}>{ESTADO[e].icone}</span>
                <b className="font-medium text-tinta">{ESTADO[e].rotulo}</b>
                <span className="text-slate-500">· {ESTADO[e].dica}</span>
              </li>
            ))}
            <li className="flex items-baseline gap-1.5">
              <span aria-hidden className="w-3 text-center text-tinta">|</span>
              <b className="font-medium text-tinta">Reposição</b>
              <span className="text-slate-500">· prazo de entrega do fornecedor</span>
            </li>
            <li className="flex items-baseline gap-1.5">
              <span aria-hidden className="w-3 text-center" style={{ color: COR_ESTADO.VALIDADE }}>◆</span>
              <b className="font-medium text-tinta">Validade</b>
              <span className="text-slate-500">· vencimento do lote, na mesma escala em dias</span>
            </li>
            <li className="text-slate-500 sm:col-span-2">A barra mostra por quantos dias o saldo dura ao ritmo de consumo atual. Não é a validade do produto.</li>
          </ul>
        </details>

        {visiveis.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">Nada nesta situação.</p>
        ) : (
          <>
            <div className="mt-3 grid text-[11px] text-slate-400 xl:grid-cols-[minmax(0,14rem)_1fr_4.5rem] xl:gap-x-3" aria-hidden>
              <div className="relative h-4 xl:col-start-2">
                {marcas.map((m) => (
                  <span key={m} className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums first:translate-x-0 last:-translate-x-full" style={{ left: pos(m) }}>
                    {Math.round(m)} d
                  </span>
                ))}
              </div>
            </div>
            <ul className="divide-y divide-slate-100 border-t border-slate-100">
              {visiveis.map((l) => {
                const cor = COR_ESTADO[l.estado];
                const passou = l.dias !== null && l.dias > escala;
                const e = ESTADO[l.estado];
                const alertaVal = l.venceEm !== null && (l.venceEm < 0 ? `Vencido · ${-l.venceEm} d` : `Risco de validade · ${l.venceEm} d`);
                return (
                  <li key={l.id}>
                    <details className="group">
                      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-2.5 hover:bg-slate-50 xl:grid-cols-[minmax(0,14rem)_1fr_4.5rem]">
                        <span className="flex min-w-0 items-start gap-2">
                          <span aria-hidden className="mt-0.5 w-3 shrink-0 text-center text-xs" style={{ color: cor }} title={e.dica}>{e.icone}</span>
                          <span className="sr-only">{e.rotulo}:</span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium text-tinta" title={l.nome}>{l.nome}</span>
                            <span className="block text-xs text-slate-500">
                              {numero(l.saldo)} {l.unidade}
                              {alertaVal && (
                                <span className="font-medium" style={{ color: COR_ESTADO[l.estado === "VENCIDO" ? "VENCIDO" : "VALIDADE"] }}> · ◆ {alertaVal}</span>
                              )}
                            </span>
                          </span>
                        </span>
                        <span
                          className="text-right text-lg font-semibold leading-none tabular-nums xl:order-3 xl:text-base"
                          style={{ color: l.estado === "VERDE" || l.estado === "AMARELO" ? undefined : cor }}
                        >
                          {rotuloDias(l)}
                          {passou && "›"}
                        </span>
                        <span
                          className="relative col-span-2 h-1.5 rounded-full bg-slate-100 xl:order-2 xl:col-span-1"
                          role="img"
                          aria-label={`${l.nome}: ${rotuloDias(l)}; entrega em ${l.prazo} dias${l.venceEm !== null ? `; validade em ${l.venceEm} dias` : ""}`}
                        >
                          {l.dias !== null && <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: pos(l.dias), background: cor }} />}
                          <span className="absolute -inset-y-0.5 w-0.5 bg-tinta/60" style={{ left: pos(l.prazo) }} />
                          {l.venceEm !== null && (
                            <span
                              className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rotate-45 ring-2 ring-white"
                              style={{ left: pos(l.venceEm), background: COR_ESTADO.VALIDADE }}
                            />
                          )}
                        </span>
                      </summary>
                      <div className="pb-3 pl-5 text-xs text-slate-600">
                        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 sm:grid-cols-[auto_1fr_auto_1fr]">
                          <dt className="text-slate-500">Saldo</dt>
                          <dd>{numero(l.saldo)} {l.unidade}</dd>
                          <dt className="text-slate-500">Dura</dt>
                          <dd>{rotuloDias(l)}</dd>
                          <dt className="text-slate-500">Reposição</dt>
                          <dd>{l.prazo} d</dd>
                          {l.venceEm !== null && (
                            <>
                              <dt className="text-slate-500">Validade</dt>
                              <dd>
                                {l.venceEm < 0 ? `venceu há ${-l.venceEm} d` : `vence em ${l.venceEm} d`} · {numero(l.emRisco)} {l.unidade} em risco
                              </dd>
                            </>
                          )}
                        </dl>
                        <Link href={`/insumos/${l.id}`} className="link-acao mt-1.5 inline-block">Abrir insumo →</Link>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
