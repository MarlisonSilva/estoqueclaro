import Link from "next/link";
import { data, dataHora, moeda, numero, ROTULO_TIPO_MOVIMENTACAO } from "@/lib/formatacao";
import { deltaDoMovimento, type TipoMovimentacao } from "@/lib/regras/estoque";

type Linha = {
  id: number;
  tipo: string;
  quantidade: number;
  custoUnitario: number;
  custoTotal: number;
  motivo: string | null;
  data: Date;
  validade?: Date | null;
  pedidoId: number | null;
  insumoId: number;
  insumo?: { nome: string; unidade: string };
};

// Bolinha + rótulo (nunca só a cor), no mesmo formato do status dos pedidos.
export const ESTILO_TIPO: Record<string, { pilula: string; ponto: string }> = {
  ENTRADA: { pilula: "bg-emerald-50 text-emerald-800 ring-emerald-200", ponto: "bg-[#0ca30c]" },
  SAIDA_PRODUCAO: { pilula: "bg-sky-50 text-sky-900 ring-sky-200", ponto: "bg-[#2a78d6]" },
  PERDA: { pilula: "bg-red-50 text-red-800 ring-red-200", ponto: "bg-[#d03b3b]" },
  AJUSTE: { pilula: "bg-amber-50 text-amber-900 ring-amber-200", ponto: "bg-[#fab219]" },
  ESTORNO: { pilula: "bg-slate-100 text-slate-700 ring-slate-200", ponto: "bg-slate-400" },
};

/** Histórico de movimentações; a coluna de insumo some quando já se está na tela do insumo. */
export function TabelaMovimentacoes({ itens, unidade }: { itens: Linha[]; unidade?: string }) {
  const mostrarInsumo = !unidade;
  return (
    <div className="overflow-x-auto">
      <table className="tabela">
        <thead>
          <tr>
            <th>Data</th>
            {mostrarInsumo && <th>Insumo</th>}
            <th>Tipo</th>
            <th className="num">Quantidade</th>
            <th className="num">Custo</th>
            <th>Detalhes</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((m) => {
            const delta = deltaDoMovimento(m.tipo as TipoMovimentacao, m.quantidade);
            const e = ESTILO_TIPO[m.tipo];
            return (
              <tr key={m.id}>
                <td className="whitespace-nowrap text-slate-600">{dataHora(m.data)}</td>
                {mostrarInsumo && (
                  <td className="min-w-40">
                    <Link href={`/insumos/${m.insumoId}`} className="font-medium text-tinta hover:underline">
                      {m.insumo?.nome}
                    </Link>
                  </td>
                )}
                <td>
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ${e?.pilula ?? "ring-slate-200"}`}>
                    {e && <span aria-hidden className={`size-2 rounded-full ${e.ponto}`} />}
                    {ROTULO_TIPO_MOVIMENTACAO[m.tipo] ?? m.tipo}
                  </span>
                </td>
                <td className={`num font-semibold ${delta < 0 ? "text-red-700" : "text-emerald-700"}`}>
                  {delta > 0 ? "+" : ""}
                  {numero(delta)} <span className="font-normal">{unidade ?? m.insumo?.unidade}</span>
                </td>
                <td className="num">
                  <span className="text-tinta">{moeda(m.custoTotal)}</span>
                  <span className="block text-xs text-slate-400">{moeda(m.custoUnitario)} un</span>
                </td>
                <td className="min-w-48 text-sm text-slate-600">
                  {m.motivo}
                  {m.validade && <span className="block text-xs text-slate-500">vence {data(m.validade)}</span>}
                  {m.pedidoId && (
                    <Link href={`/pedidos?id=${m.pedidoId}`} className="block text-xs text-marca hover:underline">
                      pedido #{m.pedidoId}
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
          {itens.length === 0 && (
            <tr>
              <td colSpan={mostrarInsumo ? 6 : 5} className="py-8 text-center text-slate-500">
                Nenhuma movimentação.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
