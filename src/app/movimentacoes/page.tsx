import Link from "next/link";
import { FiltroAutoEnvio } from "@/components/FiltroAutoEnvio";
import { ModalNovaMovimentacao } from "@/components/ModalNovaMovimentacao";
import { TabelaMovimentacoes } from "@/components/TabelaMovimentacoes";
import { moeda, numero, ROTULO_TIPO_MOVIMENTACAO } from "@/lib/formatacao";
import { dataNaLoja } from "@/lib/fuso";
import { TIPOS_MOVIMENTACAO } from "@/lib/regras/estoque";
import { listarInsumos } from "@/services/insumos";
import { listarMovimentacoes, POR_PAGINA, totaisPorTipo } from "@/services/movimentacoes";

export const dynamic = "force-dynamic";

type Filtros = { insumo?: string; tipo?: string; de?: string; ate?: string; nova?: string; pagina?: string };
type Props = { searchParams: Promise<Filtros> };

function dataFiltro(v: string | undefined, ...hora: [number, number, number]) {
  const d = v ? dataNaLoja(v, ...hora) : undefined;
  return d && !isNaN(d.getTime()) ? d : undefined;
}

const idValido = (v?: string) => (v && Number.isInteger(Number(v)) ? Number(v) : undefined);
const DIA = 24 * 60 * 60 * 1000;

export default async function MovimentacoesPage({ searchParams }: Props) {
  const f = await searchParams;
  const insumoId = idValido(f.insumo);
  const pagina = Math.max(1, idValido(f.pagina) ?? 1);
  const de = dataFiltro(f.de, 0, 0, 0);
  const ate = dataFiltro(f.ate, 23, 59, 59);
  const [insumos, { itens, total }, porTipo, ultimos30] = await Promise.all([
    listarInsumos(),
    listarMovimentacoes({ insumoId, tipo: f.tipo || undefined, de, ate, pagina }),
    totaisPorTipo({ insumoId, de, ate }),
    totaisPorTipo({ de: new Date(Date.now() - 30 * DIA) }),
  ]);

  // Resumo dos últimos 30 dias do estoque inteiro, independente dos filtros.
  const custo30 = (t: string) => ultimos30.get(t)?.custo ?? 0;
  const indicadores = [
    { rotulo: "Compras", valor: moeda(custo30("ENTRADA")) },
    { rotulo: "Usado na produção", valor: moeda(custo30("SAIDA_PRODUCAO")) },
    { rotulo: "Perdas", valor: moeda(custo30("PERDA")), alerta: custo30("PERDA") > 0 },
  ];

  // Mantém os demais filtros; trocar qualquer filtro volta para a página 1.
  const url = (mudar: Partial<Filtros>) => {
    const q = new URLSearchParams(
      Object.entries({ ...f, nova: undefined, pagina: undefined, ...mudar }).filter((e): e is [string, string] => !!e[1]),
    ).toString();
    return q ? `/movimentacoes?${q}` : "/movimentacoes";
  };
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const totalFiltrado = [...porTipo.values()].reduce((s, t) => s + t.n, 0);
  const filtrando = !!(f.insumo || f.de || f.ate);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="titulo">Movimentações</h1>
        <ul className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
          <li className="text-xs text-slate-400">últimos 30 dias</li>
          {indicadores.map((k) => (
            <li key={k.rotulo} className="flex items-baseline gap-1.5">
              <span className="text-slate-500">{k.rotulo}</span>
              <strong className={`text-lg tabular-nums ${k.alerta ? "text-red-700" : "text-tinta"}`}>{k.valor}</strong>
            </li>
          ))}
        </ul>
        <ModalNovaMovimentacao
          insumos={insumos.map((i) => ({ id: i.id, nome: i.nome, unidade: i.unidade, quantidadeEstoque: i.quantidadeEstoque, custoUnitario: i.custoUnitario }))}
          insumoInicial={insumoId}
          aberto={f.nova === "1"}
        />
      </div>

      <section className="cartao space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
            <Link href={url({ tipo: undefined })} className="chip" aria-current={!f.tipo ? "page" : undefined}>
              Todas <span className="tabular-nums opacity-70">{numero(totalFiltrado)}</span>
            </Link>
            {TIPOS_MOVIMENTACAO.map((t) => (
              <Link key={t} href={url({ tipo: t })} className="chip" aria-current={f.tipo === t ? "page" : undefined}>
                {ROTULO_TIPO_MOVIMENTACAO[t]} <span className="tabular-nums opacity-70">{numero(porTipo.get(t)?.n ?? 0)}</span>
              </Link>
            ))}
          </nav>
          {/* Filtros via GET: funcionam sem JavaScript e ficam na URL. Não enviam `pagina`, então voltam para a 1. */}
          <FiltroAutoEnvio className="flex flex-wrap items-center gap-2 text-sm">
            {f.tipo && <input type="hidden" name="tipo" value={f.tipo} />}
            <label htmlFor="f-insumo" className="sr-only">Insumo</label>
            <select id="f-insumo" name="insumo" defaultValue={f.insumo ?? ""} className="campo w-48 py-1.5">
              <option value="">Todos os insumos</option>
              {insumos.map((i) => (
                <option key={i.id} value={i.id}>{i.nome}</option>
              ))}
            </select>
            <label htmlFor="f-de" className="text-slate-500">De</label>
            <input id="f-de" name="de" type="date" defaultValue={f.de} className="campo w-auto py-1.5" />
            <label htmlFor="f-ate" className="text-slate-500">até</label>
            <input id="f-ate" name="ate" type="date" defaultValue={f.ate} className="campo w-auto py-1.5" />
            {filtrando && (
              <Link href={url({ insumo: undefined, de: undefined, ate: undefined })} className="whitespace-nowrap text-slate-500 hover:underline">
                Limpar
              </Link>
            )}
          </FiltroAutoEnvio>
        </div>

        <div className="-mx-5 border-t border-slate-100">
          <TabelaMovimentacoes itens={itens} />
        </div>

        <nav className="flex items-center justify-between gap-3 text-sm text-slate-500" aria-label="Paginação">
          <span>
            {numero(total)} movimentações · página {pagina} de {paginas}
          </span>
          <span className="flex gap-2">
            {pagina > 1 && <Link href={url({ pagina: String(pagina - 1) })} className="btn-secundario px-3 py-1.5 text-xs">Anterior</Link>}
            {pagina < paginas && <Link href={url({ pagina: String(pagina + 1) })} className="btn-secundario px-3 py-1.5 text-xs">Próxima</Link>}
          </span>
        </nav>
      </section>
    </div>
  );
}
