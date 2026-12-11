import Link from "next/link";
import { FormMovimentacao } from "@/components/FormMovimentacao";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { numero, ROTULO_TIPO_MOVIMENTACAO } from "@/lib/formatacao";
import { dataNaLoja } from "@/lib/fuso";
import { TIPOS_MOVIMENTACAO } from "@/lib/regras/estoque";
import { listarInsumos } from "@/services/insumos";
import { listarMovimentacoes, POR_PAGINA } from "@/services/movimentacoes";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ insumo?: string; tipo?: string; de?: string; ate?: string; nova?: string; pagina?: string }> };

function dataFiltro(v: string | undefined, ...hora: [number, number, number]) {
  const d = v ? dataNaLoja(v, ...hora) : undefined;
  return d && !isNaN(d.getTime()) ? d : undefined;
}

const idValido = (v?: string) => (v && Number.isInteger(Number(v)) ? Number(v) : undefined);

export default async function MovimentacoesPage({ searchParams }: Props) {
  const f = await searchParams;
  const insumoId = idValido(f.insumo);
  const pagina = Math.max(1, idValido(f.pagina) ?? 1);
  const [insumos, { itens, total }] = await Promise.all([
    listarInsumos(),
    listarMovimentacoes({
      insumoId,
      tipo: f.tipo || undefined,
      de: dataFiltro(f.de, 0, 0, 0),
      ate: dataFiltro(f.ate, 23, 59, 59),
      pagina,
    }),
  ]);

  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const linkPagina = (p: number) => {
    const q = new URLSearchParams(Object.entries({ ...f, nova: undefined, pagina: String(p) }).filter((e): e is [string, string] => !!e[1]));
    return `/movimentacoes?${q}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="titulo">Movimentações de estoque</h1>

      {/* Fechado por padrão; os atalhos de "registrar compra" abrem com ?nova=1. */}
      <details open={f.nova === "1"}>
        <summary className="btn-primario w-fit cursor-pointer list-none">+ Nova movimentação</summary>
        <div className="cartao mt-3">
          <FormMovimentacao
            insumos={insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade, quantidadeEstoque: i.quantidadeEstoque, custoUnitario: i.custoUnitario }))} insumoInicial={insumoId} />
        </div>
      </details>

      {/* Mudar o filtro volta para a página 1: o form não envia `pagina`. */}
      <form className="cartao grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="f-insumo" className="rotulo">Insumo</label>
          <select id="f-insumo" name="insumo" defaultValue={f.insumo ?? ""} className="campo">
            <option value="">Todos</option>
            {insumos.map((i) => (
              <option key={i.id} value={i.id}>{i.nome}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-tipo" className="rotulo">Tipo</label>
          <select id="f-tipo" name="tipo" defaultValue={f.tipo ?? ""} className="campo">
            <option value="">Todos</option>
            {TIPOS_MOVIMENTACAO.map((t) => (
              <option key={t} value={t}>{ROTULO_TIPO_MOVIMENTACAO[t]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-de" className="rotulo">De</label>
          <input id="f-de" name="de" type="date" defaultValue={f.de} className="campo" />
        </div>
        <div>
          <label htmlFor="f-ate" className="rotulo">Até</label>
          <input id="f-ate" name="ate" type="date" defaultValue={f.ate} className="campo" />
        </div>
        <button className="btn-secundario">Filtrar</button>
      </form>

      <div className="cartao p-0">
        <TabelaMovimentacoes itens={itens} />
        <nav className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500" aria-label="Paginação">
          <span>{numero(total)} movimentações · página {pagina} de {paginas}</span>
          <span className="flex gap-2">
            {pagina > 1 && <Link href={linkPagina(pagina - 1)} className="btn-secundario px-3 py-1.5 text-xs">Anterior</Link>}
            {pagina < paginas && <Link href={linkPagina(pagina + 1)} className="btn-secundario px-3 py-1.5 text-xs">Próxima</Link>}
          </span>
        </nav>
      </div>
    </div>
  );
}
