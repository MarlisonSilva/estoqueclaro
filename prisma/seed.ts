// Seed do EstoqueClaro.
// Reconstrói a operação da loja desde out/2024 a partir de prisma/dados/historico.json, usando as mesmas regras puras
// do sistema (saldo nunca negativo, custo médio ponderado, perda da ficha técnica).
// Assim o histórico gravado é consistente: saldo do insumo = soma das movimentações.
// Os últimos 30 dias alimentam os alertas; os 12 meses mais recentes alimentam o financeiro;
// os meses completos alimentam a previsão de consumo.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  aplicarMovimento,
  arredondarCusto,
  arredondarDinheiro,
  arredondarQtd,
  custoMedioPonderado,
  type TipoMovimentacao,
} from "../src/lib/regras/estoque";
import { quantidadeComPerda } from "../src/lib/regras/custo";
import { analisarInsumo } from "../src/lib/regras/alertas";

const prisma = new PrismaClient();

// Gerador pseudoaleatório determinístico: o seed gera sempre os mesmos dados.
function mulberry32(semente: number) {
  return () => {
    semente |= 0;
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const aleatorio = mulberry32(2024);
const entre = (min: number, max: number) => min + Math.floor(aleatorio() * (max - min + 1));

// Histórico da loja (docs/controle_financeiro.xlsx): vendas por mês e produto, e as compras de insumos.
// Gerado por extração da planilha, sem maquinário e sem nomes de clientes.
type Historico = {
  vendasPorMes: Record<string, Record<string, number>>;
  compras: { data: string; insumo: string; quantidade: number; valor: number }[];
};
const historico: Historico = JSON.parse(readFileSync(join(__dirname, "dados", "historico.json"), "utf-8"));

const INICIO = new Date(2024, 9, 1, 12); // primeiras compras: out/2024
const hoje = new Date();
hoje.setHours(12, 0, 0, 0);
const DIA = 86400000;
const noDia = (d: Date, hora: number) => {
  const x = new Date(d);
  x.setHours(hora, entre(0, 59), 0, 0);
  return x;
};
const chaveMes = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

// ---------------------------------------------------------------------------
// Cadastro
// ---------------------------------------------------------------------------

type InsumoSeed = {
  chave: string;
  nome: string;
  categoria: string;
  unidade: "un" | "folha" | "ml" | "m" | "kg";
  custoBase: number; // custo de reposição quando não há compra anterior
  estoqueMinimo: number;
  prazoEntregaDias: number;
  gatilhoCompra: number; // compra quando o saldo cai abaixo disso
  lote: number; // quantidade comprada por vez
  validadeDias?: number; // validade de cada lote, em dias a partir da compra
};

const INSUMOS: InsumoSeed[] = [
  { chave: "canecaPorc", nome: "Caneca de porcelana branca 325 ml", categoria: "Cerâmica", unidade: "un", custoBase: 10.45, estoqueMinimo: 6, prazoEntregaDias: 10, gatilhoCompra: 10, lote: 24 },
  { chave: "canecaCor", nome: "Caneca de porcelana interior e alça coloridos", categoria: "Cerâmica", unidade: "un", custoBase: 17, estoqueMinimo: 4, prazoEntregaDias: 10, gatilhoCompra: 6, lote: 12 },
  { chave: "canecaPol", nome: "Caneca de polímero", categoria: "Polímero", unidade: "un", custoBase: 7.22, estoqueMinimo: 2, prazoEntregaDias: 10, gatilhoCompra: 3, lote: 10 },
  { chave: "canecaAlu", nome: "Caneca chopp de alumínio", categoria: "Alumínio", unidade: "un", custoBase: 12.63, estoqueMinimo: 2, prazoEntregaDias: 12, gatilhoCompra: 3, lote: 10 },
  { chave: "garrafa", nome: "Garrafa de alumínio 700 ml", categoria: "Alumínio", unidade: "un", custoBase: 23.32, estoqueMinimo: 2, prazoEntregaDias: 12, gatilhoCompra: 3, lote: 10 },
  { chave: "qc", nome: "Quebra-cabeça para sublimação", categoria: "Quebra-cabeça", unidade: "un", custoBase: 4.18, estoqueMinimo: 3, prazoEntregaDias: 10, gatilhoCompra: 4, lote: 10 },
  { chave: "papelSub", nome: "Papel transfer sublimático A4", categoria: "Papel", unidade: "folha", custoBase: 0.45, estoqueMinimo: 20, prazoEntregaDias: 7, gatilhoCompra: 30, lote: 100 },
  { chave: "tintaSub", nome: "Tinta sublimática", categoria: "Tinta", unidade: "ml", custoBase: 0.3, estoqueMinimo: 100, prazoEntregaDias: 10, gatilhoCompra: 150, lote: 400, validadeDias: 180 },
  { chave: "caixa", nome: "Caixinha para caneca", categoria: "Embalagem", unidade: "un", custoBase: 0.72, estoqueMinimo: 10, prazoEntregaDias: 15, gatilhoCompra: 15, lote: 100 },
  { chave: "saquinho", nome: "Sacola kraft para presente", categoria: "Embalagem", unidade: "un", custoBase: 0.6, estoqueMinimo: 5, prazoEntregaDias: 10, gatilhoCompra: 8, lote: 50 },
  { chave: "wireo", nome: "Espiral wire-o A4", categoria: "Encadernação", unidade: "un", custoBase: 5.5, estoqueMinimo: 3, prazoEntregaDias: 12, gatilhoCompra: 5, lote: 25 },
  { chave: "papelao", nome: "Papelão Paraná 1,5 mm (capa A4)", categoria: "Papel", unidade: "folha", custoBase: 1.1, estoqueMinimo: 6, prazoEntregaDias: 10, gatilhoCompra: 8, lote: 30 },
  { chave: "papelFoto", nome: "Papel fotográfico A4 180 g", categoria: "Papel", unidade: "folha", custoBase: 0.8, estoqueMinimo: 10, prazoEntregaDias: 5, gatilhoCompra: 15, lote: 50, validadeDias: 365 },
  { chave: "offset", nome: "Papel sulfite A4 75 g (miolo)", categoria: "Papel", unidade: "folha", custoBase: 0.1, estoqueMinimo: 300, prazoEntregaDias: 7, gatilhoCompra: 500, lote: 1000 },
  { chave: "laminacao", nome: "Filme de laminação BOPP", categoria: "Acabamento", unidade: "m", custoBase: 1.2, estoqueMinimo: 3, prazoEntregaDias: 7, gatilhoCompra: 5, lote: 20 },
  { chave: "tintaImp", nome: "Tinta corante para impressora", categoria: "Tinta", unidade: "ml", custoBase: 0.25, estoqueMinimo: 50, prazoEntregaDias: 7, gatilhoCompra: 80, lote: 280, validadeDias: 240 },
];

type ProdutoSeed = {
  chave: string;
  nome: string;
  categoria: string;
  margemAlvo: number;
  precoVenda: number;
  itens: { insumo: string; quantidade: number; perda: number }[];
};

// Estampa por sublimação: 1 folha de transfer e 2 ml de tinta por peça.
const estampa = [
  { insumo: "papelSub", quantidade: 1, perda: 0.05 },
  { insumo: "tintaSub", quantidade: 2, perda: 0.1 },
];
const caneca = (chave: string, nome: string, insumo: string, preco: number, margemAlvo: number, extra?: "caixa" | "saquinho"): ProdutoSeed => ({
  chave,
  nome: extra ? `${nome} + ${extra === "caixa" ? "caixinha" : "saquinho"}` : nome,
  categoria: "Canecas",
  margemAlvo,
  precoVenda: preco,
  itens: [{ insumo, quantidade: 1, perda: 0 }, ...estampa, ...(extra ? [{ insumo: extra, quantidade: 1, perda: 0 }] : [])],
});

// Preços da planilha; embalagem de presente +R$ 5 (caixinha) ou +R$ 2 (saquinho).
// Cadernos pela calculadora de produção: preço = custo + máx(120% do custo, R$ 25).
const PRODUTOS: ProdutoSeed[] = [
  caneca("porc", "Caneca de porcelana personalizada", "canecaPorc", 25, 0.5),
  caneca("porc_caixa", "Caneca de porcelana personalizada", "canecaPorc", 30, 0.5, "caixa"),
  caneca("porc_saco", "Caneca de porcelana personalizada", "canecaPorc", 27, 0.5, "saquinho"),
  caneca("cor", "Caneca interior colorido personalizada", "canecaCor", 30, 0.45),
  caneca("cor_caixa", "Caneca interior colorido personalizada", "canecaCor", 35, 0.45, "caixa"),
  caneca("pol", "Caneca de polímero personalizada", "canecaPol", 15, 0.4),
  caneca("pol_caixa", "Caneca de polímero personalizada", "canecaPol", 20, 0.4, "caixa"),
  caneca("alu", "Caneca de alumínio personalizada", "canecaAlu", 25, 0.45),
  { chave: "garrafa", nome: "Garrafa de alumínio personalizada", categoria: "Garrafas", margemAlvo: 0.4, precoVenda: 40, itens: [{ insumo: "garrafa", quantidade: 1, perda: 0 }, ...estampa] },
  { chave: "qc", nome: "Quebra-cabeça personalizado", categoria: "Quebra-cabeças", margemAlvo: 0.5, precoVenda: 15, itens: [{ insumo: "qc", quantidade: 1, perda: 0.05 }, ...estampa] },
  {
    chave: "cadUni",
    nome: "Caderno universitário personalizado",
    categoria: "Cadernos",
    margemAlvo: 0.45,
    precoVenda: 43.5,
    itens: [
      { insumo: "papelao", quantidade: 2, perda: 0.05 },
      { insumo: "papelFoto", quantidade: 2, perda: 0.08 },
      { insumo: "laminacao", quantidade: 0.6, perda: 0.05 },
      { insumo: "wireo", quantidade: 1, perda: 0 },
      { insumo: "tintaImp", quantidade: 10, perda: 0.1 },
      { insumo: "offset", quantidade: 100, perda: 0.03 },
    ],
  },
  {
    chave: "cadA5",
    nome: "Caderno A5 personalizado",
    categoria: "Cadernos",
    margemAlvo: 0.55,
    precoVenda: 35.75,
    itens: [
      { insumo: "papelao", quantidade: 1, perda: 0.05 },
      { insumo: "papelFoto", quantidade: 1, perda: 0.08 },
      { insumo: "laminacao", quantidade: 0.3, perda: 0.05 },
      { insumo: "wireo", quantidade: 0.5, perda: 0 },
      { insumo: "tintaImp", quantidade: 5, perda: 0.1 },
      { insumo: "offset", quantidade: 50, perda: 0.03 },
    ],
  },
];

// ---------------------------------------------------------------------------
// Vendas por mês: planilha onde há registro; nos meses sem registro, o mesmo mês do ano anterior ±15%.
// Cadernos começam em jan/2026 (primeira compra de wire-o), de 2 a 6 por mês.
// Depois de dobrar, mês em que um produto não vendeu recebe 1 ou 2 unidades.
// Tudo em dobro, espalhado pelos dias do mês.
// ---------------------------------------------------------------------------

const vendasDoMes = new Map<string, Record<string, number>>();
for (let d = new Date(INICIO); d <= hoje; d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)) {
  const mes = chaveMes(d);
  const anoAntes = vendasDoMes.get(chaveMes(new Date(d.getFullYear() - 1, d.getMonth(), 1)));
  let qtd: Record<string, number> = historico.vendasPorMes[mes] ?? {};
  if (!historico.vendasPorMes[mes] && anoAntes) {
    const diasNoMes = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const fracao = mes === chaveMes(hoje) ? hoje.getDate() / diasNoMes : 1;
    qtd = Object.fromEntries(Object.entries(anoAntes).map(([k, n]) => [k, Math.round(((n / 2) * (0.85 + aleatorio() * 0.3)) * fracao)]));
  }
  qtd = { ...qtd };
  delete qtd.cadUni;
  delete qtd.cadA5;
  if (d >= new Date(2026, 0, 1)) {
    const cadernos = entre(2, 6);
    qtd.cadUni = entre(0, cadernos);
    qtd.cadA5 = cadernos - qtd.cadUni;
  }
  vendasDoMes.set(mes, Object.fromEntries(Object.entries(qtd).map(([k, n]) => [k, n * 2])));
}

const preenchidos = new Set<string>();
// Nenhum produto fica um mês sem vender: mês vazio recebe 1 ou 2 unidades (cadernos, a partir de jan/2026).
for (const [mes, qtd] of vendasDoMes) {
  for (const p of PRODUTOS) {
    if (p.categoria === "Cadernos" && mes < "2026-01") continue;
    if (qtd[p.chave]) continue;
    qtd[p.chave] = entre(1, 2);
    preenchidos.add(`${mes}|${p.chave}`);
  }
}

type PedidoSim = {
  produto: string;
  cliente: string;
  quantidade: number;
  precoUnitario: number;
  status: "AGUARDANDO_ARTE" | "EM_PRODUCAO" | "CONCLUIDO" | "CANCELADO";
  criadoEm: Date;
  concluidoEm?: Date;
  semCancelar?: boolean; // venda que garante o mês: não entra no sorteio de cancelamento
};

const CLIENTES = [
  "Ana Souza", "Bruno Lima", "Carla Mendes", "Diego Rocha", "Fernanda Alves", "Gabriel Costa",
  "Helena Martins", "Juliana Pereira", "Lucas Ribeiro", "Mariana Dias", "Rafael Nunes", "Paula Freitas",
];

const pedidos: PedidoSim[] = [];
const produtoPorChave = new Map(PRODUTOS.map((p) => [p.chave, p]));
for (const [mes, qtd] of vendasDoMes) {
  const [ano, m] = mes.split("-").map(Number);
  const ultimoDia = mes === chaveMes(hoje) ? hoje.getDate() : new Date(ano, m, 0).getDate();
  for (const [chave, total] of Object.entries(qtd)) {
    const p = produtoPorChave.get(chave)!;
    for (let resta = total; resta > 0; ) {
      const q = Math.min(resta, aleatorio() < 0.2 ? 2 : 1);
      resta -= q;
      pedidos.push({
        produto: chave,
        cliente: CLIENTES[entre(0, CLIENTES.length - 1)],
        quantidade: q,
        precoUnitario: p.precoVenda,
        status: "AGUARDANDO_ARTE",
        criadoEm: noDia(new Date(ano, m - 1, entre(1, ultimoDia)), entre(8, 18)),
        semCancelar: preenchidos.has(`${mes}|${chave}`),
      });
    }
  }
}
pedidos.sort((a, b) => a.criadoEm.getTime() - b.criadoEm.getTime());

// ---------------------------------------------------------------------------
// Simulação dia a dia: compras da planilha, produção e reposição
// ---------------------------------------------------------------------------

type Estado = { saldo: number; custo: number; ultimoCusto: number; ultimaQtd: number };
type MovSim = {
  insumo: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  custoUnitario: number;
  motivo: string;
  data: Date;
  validade?: Date;
  pedido?: number;
};

const estado = new Map<string, Estado>(INSUMOS.map((i) => [i.chave, { saldo: 0, custo: 0, ultimoCusto: i.custoBase, ultimaQtd: i.lote }]));
const movs: MovSim[] = [];
const insumoPorChave = new Map(INSUMOS.map((i) => [i.chave, i]));

function registrar(chave: string, tipo: TipoMovimentacao, quantidade: number, data: Date, motivo: string, custoEntrada?: number, pedido?: number, validade?: Date) {
  const e = estado.get(chave)!;
  const qtd = arredondarQtd(quantidade);
  if (tipo === "ENTRADA") {
    e.custo = custoMedioPonderado(e.saldo, e.custo, qtd, custoEntrada!);
    e.ultimoCusto = custoEntrada!;
    e.ultimaQtd = qtd;
  }
  e.saldo = aplicarMovimento(e.saldo, tipo, qtd); // lança se ficar negativo
  movs.push({ insumo: chave, tipo, quantidade: qtd, custoUnitario: tipo === "ENTRADA" ? custoEntrada! : e.custo, motivo, data, pedido, validade });
}

// Reposição: mesma quantidade e preço da última compra.
function comprar(i: InsumoSeed, dia: Date, quantidade = estado.get(i.chave)!.ultimaQtd, custo = estado.get(i.chave)!.ultimoCusto) {
  const validade = i.validadeDias ? new Date(dia.getTime() + i.validadeDias * DIA) : undefined;
  registrar(i.chave, "ENTRADA", quantidade, noDia(dia, 9), "Compra", arredondarCusto(custo), undefined, validade);
}

/** Necessidade total de insumos para um pedido, já com perda. */
function necessidade(p: ProdutoSeed, qtd: number) {
  return p.itens.map((it) => ({ insumo: it.insumo, quantidade: quantidadeComPerda(it.quantidade * qtd, it.perda) }));
}

function produzir(idx: number, dia: Date) {
  const ped = pedidos[idx];
  const nec = necessidade(produtoPorChave.get(ped.produto)!, ped.quantidade);
  for (const n of nec) {
    const i = insumoPorChave.get(n.insumo)!;
    while (estado.get(n.insumo)!.saldo < n.quantidade) comprar(i, dia);
  }
  for (const n of nec) registrar(n.insumo, "SAIDA_PRODUCAO", n.quantidade, noDia(dia, 14), "Produção do pedido", undefined, idx);
}

const comprasPorDia = new Map<string, Historico["compras"]>();
for (const c of historico.compras) comprasPorDia.set(c.data, [...(comprasPorDia.get(c.data) ?? []), c]);
const isoDia = (d: Date) => `${chaveMes(d)}-${String(d.getDate()).padStart(2, "0")}`;
const saidaDoPedido = new Map<number, Date>();

for (let dia = new Date(INICIO); dia <= hoje; dia = new Date(dia.getTime() + DIA)) {
  // 1) Compras registradas na planilha.
  for (const c of comprasPorDia.get(isoDia(dia)) ?? []) comprar(insumoPorChave.get(c.insumo)!, dia, c.quantidade, c.valor / c.quantidade);

  // 2) Pedidos com arte aprovada (1 dia depois) entram em produção; ~3% são cancelados antes.
  const recente = hoje.getTime() - dia.getTime() < 3 * DIA;
  pedidos.forEach((ped, idx) => {
    if (ped.status !== "AGUARDANDO_ARTE" || ped.criadoEm >= dia) return;
    if (dia.getTime() - ped.criadoEm.getTime() < DIA / 2 || (recente && aleatorio() < 0.5)) return;
    if (!ped.semCancelar && aleatorio() < 0.03) {
      ped.status = "CANCELADO";
      return;
    }
    produzir(idx, dia);
    ped.status = "EM_PRODUCAO";
    saidaDoPedido.set(idx, dia);
  });

  // 3) Em produção há 2 dias: concluído (entra no financeiro).
  pedidos.forEach((ped, idx) => {
    const saida = saidaDoPedido.get(idx);
    if (ped.status === "EM_PRODUCAO" && saida && dia.getTime() - saida.getTime() >= 2 * DIA) {
      ped.status = "CONCLUIDO";
      ped.concluidoEm = noDia(dia, 17);
    }
  });

  // 4) Perdas esporádicas.
  if (aleatorio() < 0.04) {
    const [chave, qtd, motivo] = aleatorio() < 0.5 ? ["canecaPorc", 1, "Caneca quebrou na prensa"] : ["papelSub", entre(1, 3), "Impressão sublimática com falha"];
    if (estado.get(chave as string)!.saldo >= (qtd as number)) registrar(chave as string, "PERDA", qtd as number, noDia(dia, 16), motivo as string);
  }

  // 5) Reposição de fim do dia, só para insumos já em uso.
  for (const i of INSUMOS) {
    const e = estado.get(i.chave)!;
    if (movs.some((m) => m.insumo === i.chave) && e.saldo < i.gatilhoCompra) comprar(i, dia);
  }
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

async function main() {
  await prisma.$transaction([
    prisma.movimentacao.deleteMany(),
    prisma.pedido.deleteMany(),
    prisma.fichaItem.deleteMany(),
    prisma.produto.deleteMany(),
    prisma.insumo.deleteMany(),
  ]);

  const idInsumo = new Map<string, number>();
  for (const i of INSUMOS) {
    const e = estado.get(i.chave)!;
    const criado = await prisma.insumo.create({
      data: {
        nome: i.nome,
        categoria: i.categoria,
        unidade: i.unidade,
        quantidadeEstoque: e.saldo,
        estoqueMinimo: i.estoqueMinimo,
        custoUnitario: e.custo,
        prazoEntregaDias: i.prazoEntregaDias,
        criadoEm: INICIO,
      },
    });
    idInsumo.set(i.chave, criado.id);
  }

  const idProduto = new Map<string, number>();
  for (const p of PRODUTOS) {
    const criado = await prisma.produto.create({
      data: {
        nome: p.nome,
        categoria: p.categoria,
        custoOperacional: 0,
        margemAlvo: p.margemAlvo,
        precoVenda: p.precoVenda,
        itens: {
          create: p.itens.map((it) => ({
            insumoId: idInsumo.get(it.insumo)!,
            quantidade: it.quantidade,
            perdaPercentual: it.perda,
          })),
        },
      },
    });
    idProduto.set(p.chave, criado.id);
  }

  // Pedidos um a um para obter os ids; ~2.500 registros; leva alguns minutos num banco remoto.
  const idPedido: number[] = [];
  for (const ped of pedidos) {
    const criado = await prisma.pedido.create({
      data: {
        cliente: ped.cliente,
        produtoId: idProduto.get(ped.produto)!,
        quantidade: ped.quantidade,
        precoUnitario: ped.precoUnitario,
        status: ped.status,
        criadoEm: ped.criadoEm,
        concluidoEm: ped.concluidoEm,
      },
    });
    idPedido.push(criado.id);
  }

  await prisma.movimentacao.createMany({
    data: movs.map((m) => ({
      insumoId: idInsumo.get(m.insumo)!,
      tipo: m.tipo,
      quantidade: m.quantidade,
      custoUnitario: m.custoUnitario,
      custoTotal: arredondarDinheiro(Math.abs(m.quantidade) * m.custoUnitario),
      motivo: m.pedido !== undefined ? `${m.motivo} #${idPedido[m.pedido]}` : m.motivo,
      data: m.data,
      validade: m.validade ?? null,
      pedidoId: m.pedido !== undefined ? idPedido[m.pedido] : null,
    })),
  });

  const porStatus = pedidos.reduce<Record<string, number>>((acc, p) => ((acc[p.status] = (acc[p.status] ?? 0) + 1), acc), {});
  console.log(`Seed concluído: ${INSUMOS.length} insumos, ${PRODUTOS.length} produtos, ${pedidos.length} pedidos, ${movs.length} movimentações.`);
  console.log("Pedidos por status:", porStatus);
  // Situação final pelos mesmos cálculos da tela de alertas.
  console.table(
    INSUMOS.map((i) => {
      const e = estado.get(i.chave)!;
      const alerta = analisarInsumo(
        { id: 0, nome: i.nome, unidade: i.unidade, quantidadeEstoque: e.saldo, estoqueMinimo: i.estoqueMinimo, prazoEntregaDias: i.prazoEntregaDias, custoUnitario: e.custo },
        movs.filter((m) => m.insumo === i.chave),
        new Date(),
      );
      return {
        insumo: i.chave,
        saldo: e.saldo,
        minimo: i.estoqueMinimo,
        consumoDia: +alerta.consumoDiario.toFixed(2),
        pontoPedido: +alerta.pontoPedido.toFixed(1),
        prazo: i.prazoEntregaDias,
        semaforo: alerta.semaforo,
      };
    }),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
