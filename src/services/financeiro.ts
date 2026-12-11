// Financeiro simples: receitas (vendas concluídas, pela data de conclusão) e despesas (compras de insumos),
// mais o desempenho de vendas por produto com sugestão de preço (usado aqui e no painel).
import { prisma } from "@/lib/db";
import { inicioDoMes } from "@/lib/fuso";
import { situacaoMargem } from "@/lib/regras/custo";
import { arredondarDinheiro } from "@/lib/regras/estoque";
import { inicioDaJanela, resumoMensal, totais } from "@/lib/regras/financeiro";
import { sugestaoPreco, variacaoAnual } from "@/lib/regras/vendas";
import { listarProdutosComAnalise } from "./produtos";

type PedidoVenda = { produtoId: number; concluidoEm: Date | null; quantidade: number; precoUnitario: number };

/** Vendas concluídas desde `inicio`. */
function vendasDesde(inicio: Date) {
  return prisma.pedido.findMany({
    where: { status: "CONCLUIDO", concluidoEm: { gte: inicio } },
    select: { produtoId: true, concluidoEm: true, quantidade: true, precoUnitario: true },
  });
}

/**
 * Por produto ativo: unidades e receita em 12 meses, variação contra o ano anterior, margem e sugestão de preço.
 * A variação precisa de 15 meses de vendas (3 recentes + os mesmos 3 do ano anterior).
 */
export async function desempenhoProdutos(hoje = new Date(), pedidos?: PedidoVenda[]) {
  const inicio12 = inicioDaJanela(hoje, 12); // mesma janela do gráfico de receitas
  const inicio3 = inicioDoMes(hoje, -3);
  const fim3 = inicioDoMes(hoje);
  const [vendas, produtos] = await Promise.all([pedidos ?? vendasDesde(inicioDoMes(hoje, -15)), listarProdutosComAnalise()]);

  return produtos
    .map((prod) => {
      const a = prod.analise;
      const doProduto = vendas.filter((p) => p.produtoId === prod.id);
      const ultimos12 = doProduto.filter((p) => p.concluidoEm! >= inicio12);
      const vendasRecentes = doProduto.filter((p) => p.concluidoEm! >= inicio3 && p.concluidoEm! < fim3).reduce((s, p) => s + p.quantidade, 0);
      const variacao = variacaoAnual(doProduto.map((p) => ({ data: p.concluidoEm!, quantidade: p.quantidade })), hoje);
      return {
        id: prod.id,
        nome: prod.nome,
        categoria: prod.categoria,
        unidades: ultimos12.reduce((s, p) => s + p.quantidade, 0),
        receita: arredondarDinheiro(ultimos12.reduce((s, p) => s + p.quantidade * p.precoUnitario, 0)),
        variacao,
        preco: a.precoPraticado,
        precoSugerido: a.precoSugerido,
        custo: a.custoTotal,
        margemReal: a.margemReal,
        margemAlvo: a.margemAlvo,
        situacao: situacaoMargem(a.margemReal, a.margemAlvo),
        sugestao: sugestaoPreco({ preco: a.precoPraticado, custo: a.custoTotal, margemAlvo: a.margemAlvo, variacao, vendasRecentes }),
      };
    })
    .sort((a, b) => b.receita - a.receita);
}

export async function resumoFinanceiro(hoje = new Date(), meses = 12) {
  const inicio = inicioDaJanela(hoje, meses);
  const inicioVendas = inicioDoMes(hoje, -15);
  const [pedidos, compras] = await Promise.all([
    vendasDesde(inicioVendas < inicio ? inicioVendas : inicio),
    prisma.movimentacao.findMany({
      where: { tipo: "ENTRADA", data: { gte: inicio } },
      select: { data: true, custoTotal: true },
    }),
  ]);

  const resumo = resumoMensal(
    pedidos.filter((p) => p.concluidoEm! >= inicio).map((p) => ({ data: p.concluidoEm!, valor: p.quantidade * p.precoUnitario })),
    compras.map((c) => ({ data: c.data, valor: c.custoTotal })),
    hoje,
    meses,
  );

  return { resumo, totais: totais(resumo), vendas: await desempenhoProdutos(hoje, pedidos) };
}
