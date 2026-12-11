"use client";

import Link from "next/link";
import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { numero, percentual } from "@/lib/formatacao";
import type { Semaforo } from "@/lib/regras/alertas";
import type { EstadoRisco, LinhaRisco } from "@/lib/regras/painel";
import { COR_ESTADO, tooltipProps } from "./tema";

const SITUACOES: { s: Semaforo; rotulo: string }[] = [
  { s: "VERDE", rotulo: "Normal" },
  { s: "AMARELO", rotulo: "Compra recomendada" },
  { s: "VERMELHO", rotulo: "Crítico" },
  { s: "ZERADO", rotulo: "Esgotado" },
];

const LEGENDA: { e: EstadoRisco; rotulo: string }[] = [
  { e: "VENCIDO", rotulo: "Vencido" },
  { e: "ZERADO", rotulo: "Esgotado" },
  { e: "VERMELHO", rotulo: "Acaba antes da entrega" },
  { e: "VALIDADE", rotulo: "Vence antes de usar" },
  { e: "AMARELO", rotulo: "Hora de comprar" },
  { e: "VERDE", rotulo: "Normal" },
];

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
 * Saúde do estoque (rosca por situação) ligada à lista de riscos (barras em dias).
 * Clicar numa fatia ou na legenda filtra a lista. Só insumos: o sistema não guarda estoque de produto acabado.
 */
export function PainelEstoque({ linhas }: { linhas: LinhaRisco[] }) {
  const [filtro, setFiltro] = useState<Filtro>(null);
  const total = linhas.length;
  const fatias = SITUACOES.map((x) => ({ ...x, n: linhas.filter((l) => l.semaforo === x.s).length })).filter((x) => x.n > 0);
  const comValidade = linhas.filter((l) => l.venceEm !== null).length;
  const alternar = (f: Filtro) => setFiltro((atual) => (atual === f ? null : f));

  const visiveis = linhas.filter((l) =>
    filtro === null ? l.estado !== "VERDE" : filtro === "VALIDADE" ? l.venceEm !== null : l.semaforo === filtro,
  );
  const escala = escalaDias(visiveis);
  const pos = (d: number) => `${Math.max(0, Math.min(100, (d / escala) * 100))}%`;
  const marcas = [0, escala / 3, (escala * 2) / 3, escala];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,19rem)_1fr]">
      <div>
        <h2 className="secao">Saúde do estoque</h2>
        <p className="text-xs text-slate-500">{total} insumos ativos · clique para filtrar</p>
        <div className="relative mx-auto mt-2 h-52 max-w-60">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={fatias}
                dataKey="n"
                nameKey="rotulo"
                innerRadius="62%"
                outerRadius="95%"
                paddingAngle={fatias.length > 1 ? 2 : 0}
                stroke="none"
                isAnimationActive={false}
                onClick={(d) => alternar((d as unknown as { s: Semaforo }).s)}
                className="cursor-pointer"
              >
                {fatias.map((f) => (
                  <Cell key={f.s} fill={COR_ESTADO[f.s]} opacity={filtro === null || filtro === f.s ? 1 : 0.25} />
                ))}
              </Pie>
              <Tooltip {...tooltipProps} formatter={(v, nome) => [`${v} insumos (${percentual(Number(v) / total)})`, nome]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <span className="text-3xl font-semibold tabular-nums text-tinta">{total - (fatias.find((f) => f.s === "VERDE")?.n ?? 0)}</span>
            <span className="text-xs text-slate-500">pedem ação</span>
          </div>
        </div>
        <ul className="mt-3 space-y-0.5 text-sm">
          {SITUACOES.map((x) => {
            const n = linhas.filter((l) => l.semaforo === x.s).length;
            return (
              <li key={x.s}>
                <button
                  onClick={() => alternar(x.s)}
                  aria-pressed={filtro === x.s}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-slate-50 ${filtro === x.s ? "bg-slate-100 font-semibold" : ""}`}
                >
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: COR_ESTADO[x.s] }} />
                  <span className="flex-1">{x.rotulo}</span>
                  <span className="tabular-nums text-tinta">{n}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-slate-500">{total ? percentual(n / total) : "—"}</span>
                </button>
              </li>
            );
          })}
          <li className="border-t border-slate-100 pt-0.5">
            <button
              onClick={() => alternar("VALIDADE")}
              aria-pressed={filtro === "VALIDADE"}
              className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-slate-50 ${filtro === "VALIDADE" ? "bg-slate-100 font-semibold" : ""}`}
            >
              <span aria-hidden className="size-2.5 shrink-0 rotate-45" style={{ background: COR_ESTADO.VALIDADE }} />
              <span className="flex-1">Lote vence antes de usar</span>
              <span className="tabular-nums text-tinta">{comValidade}</span>
              <span className="w-10" />
            </button>
          </li>
        </ul>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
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
        <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          {LEGENDA.map((x) => (
            <li key={x.e} className="flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-3 rounded-sm" style={{ background: COR_ESTADO[x.e] }} />
              {x.rotulo}
            </li>
          ))}
          <li className="flex items-center gap-1.5"><span aria-hidden className="h-3 w-0.5 bg-tinta" />prazo de entrega</li>
          <li className="flex items-center gap-1.5"><span aria-hidden className="size-2 rotate-45" style={{ background: COR_ESTADO.VALIDADE }} />validade</li>
        </ul>

        {visiveis.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">Nada nesta situação.</p>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-[minmax(0,13rem)_1fr_4.5rem] gap-x-3 text-[11px] text-slate-400" aria-hidden>
              <span />
              <div className="relative h-4">
                {marcas.map((m) => (
                  <span key={m} className="absolute -translate-x-1/2 tabular-nums first:translate-x-0 last:-translate-x-full" style={{ left: pos(m) }}>
                    {Math.round(m)} d
                  </span>
                ))}
              </div>
              <span />
            </div>
            <ul className="max-h-[26rem] divide-y divide-slate-100 overflow-y-auto">
              {visiveis.map((l) => {
                const cor = COR_ESTADO[l.estado];
                const passou = l.dias !== null && l.dias > escala;
                return (
                  <li key={l.id}>
                    <Link href={`/insumos/${l.id}`} className="grid grid-cols-[minmax(0,13rem)_1fr_4.5rem] items-center gap-x-3 py-2 hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-tinta" title={l.nome}>{l.nome}</span>
                        <span className="block text-xs text-slate-500">
                          {numero(l.saldo)} {l.unidade}
                          {l.venceEm !== null && (
                            <span style={{ color: COR_ESTADO[l.estado === "VENCIDO" ? "VENCIDO" : "VALIDADE"] }}>
                              {" "}· {l.venceEm < 0 ? `venceu há ${-l.venceEm} d` : `vence em ${l.venceEm} d`} ({numero(l.emRisco)} {l.unidade})
                            </span>
                          )}
                        </span>
                      </span>
                      <span
                        className="relative h-3 rounded-full bg-slate-100"
                        role="img"
                        aria-label={`${l.nome}: ${rotuloDias(l)}; entrega em ${l.prazo} dias${l.venceEm !== null ? `; validade em ${l.venceEm} dias` : ""}`}
                      >
                        {l.dias !== null && <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: pos(l.dias), background: cor }} />}
                        <span className="absolute -inset-y-1 w-0.5 bg-tinta" style={{ left: pos(l.prazo) }} title={`Entrega: ${l.prazo} d`} />
                        {l.venceEm !== null && (
                          <span
                            className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ring-2 ring-white"
                            style={{ left: pos(l.venceEm), background: COR_ESTADO.VALIDADE }}
                            title={`Validade: ${l.venceEm} d`}
                          />
                        )}
                      </span>
                      <span className="text-right text-sm font-semibold tabular-nums" style={{ color: l.estado === "VERDE" || l.estado === "AMARELO" ? undefined : cor }}>
                        {rotuloDias(l)}
                        {passou && "›"}
                      </span>
                    </Link>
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
