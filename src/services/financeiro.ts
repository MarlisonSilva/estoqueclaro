// Financeiro simples: receitas (vendas concluídas, pela data de conclusão) e despesas (compras de insumos),
// mais o ranking de vendas por produto com sugestão de preço.
import { prisma } from "@/lib/db";
import { inicioDoMes } from "@/lib/fuso";
import { arredondarDinheiro } from "@/lib/regras/estoque";
import { inicioDaJanela, resumoMensal, totais } from "@/lib/regras/financeiro";
import { sugestaoPreco, variacaoAnual } from "@/lib/regras/vendas";
import { listarProdutosComAnalise } from "./produtos";

export async function resumoFinanceiro(hoje = new Date(), meses = 12) {
  const inicio = inicioDaJanela(hoje, meses);
  // A variação de vendas compara com o ano anterior: busca 15 meses para trás.
  const inicioVendas = inicioDoMes(hoje, -15);
  const [pedidos, compras, produtos] = await Promise.all([
    prisma.pedido.findMany({
      where: { status: "CONCLUIDO", concluidoEm: { gte: inicioVendas < inicio ? inicioVendas : inicio } },
      select: { produtoId: true, concluidoEm: true, quantidade: true, precoUnitario: true },
    }),
    prisma.movimentacao.findMany({
      where: { tipo: "ENTRADA", data: { gte: inicio } },
      select: { data: true, custoTotal: true },
    }),
    listarProdutosComAnalise(),
  ]);

  const naJanela = pedidos.filter((p) => p.concluidoEm! >= inicio);
  const resumo = resumoMensal(
    naJanela.map((p) => ({ data: p.concluidoEm!, valor: p.quantidade * p.precoUnitario })),
    compras.map((c) => ({ data: c.data, valor: c.custoTotal })),
    hoje,
    meses,
  );

  const vendas = produtos
    .map((prod) => {
      const doProduto = pedidos.filter((p) => p.produtoId === prod.id);
      const ultimos12 = doProduto.filter((p) => p.concluidoEm! >= inicio);
      const variacao = variacaoAnual(doProduto.map((p) => ({ data: p.concluidoEm!, quantidade: p.quantidade })), hoje);
      return {
        id: prod.id,
        nome: prod.nome,
        unidades: ultimos12.reduce((s, p) => s + p.quantidade, 0),
        receita: arredondarDinheiro(ultimos12.reduce((s, p) => s + p.quantidade * p.precoUnitario, 0)),
        variacao,
        preco: prod.analise.precoPraticado,
        margemReal: prod.analise.margemReal,
        margemAlvo: prod.analise.margemAlvo,
        sugestao: sugestaoPreco({ preco: prod.analise.precoPraticado, custo: prod.analise.custoTotal, margemAlvo: prod.analise.margemAlvo, variacao }),
      };
    })
    .sort((a, b) => b.receita - a.receita);

  return { resumo, totais: totais(resumo), vendas };
}
