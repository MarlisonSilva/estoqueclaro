// Tokens dos gráficos (paleta de referência validada para daltonismo, modo claro).
export const COR = {
  serie1: "#2a78d6", // azul
  serie2: "#eb6834", // laranja
  negativo: "#e34948", // polo vermelho do par divergente
  grade: "#e1e0d9",
  eixo: "#c3c2b7",
  textoMudo: "#898781",
  texto: "#52514e",
};

// Mesmas cores do semáforo e das margens (Semaforo.tsx, GraficoMargens.tsx), em hex para o SVG.
export const COR_ESTADO = {
  ZERADO: "#1e293b",
  VERMELHO: "#d03b3b",
  AMARELO: "#fab219",
  VERDE: "#0ca30c",
  VENCIDO: "#7f1d1d",
  VALIDADE: "#8b5cf6",
};

// Legenda das barras de duração do estoque, da situação mais grave à normal (painel e lista de insumos).
export const LEGENDA_ESTADO = [
  { e: "VENCIDO", rotulo: "Vencido" },
  { e: "ZERADO", rotulo: "Esgotado" },
  { e: "VERMELHO", rotulo: "Acaba antes da entrega" },
  { e: "VALIDADE", rotulo: "Vence antes de usar" },
  { e: "AMARELO", rotulo: "Hora de comprar" },
  { e: "VERDE", rotulo: "Normal" },
] as const;

export const COR_MARGEM = { PREJUIZO: "#d03b3b", ABAIXO: "#d03b3b", NA_META: "#2a78d6", ACIMA: "#0ca30c" };

// Categorias de venda: ordem fixa da paleta categórica (azul, laranja, verde-azulado, rosa, oliva, cinza).
export const CATEGORICA = ["#2a78d6", "#eb6834", "#1baf9a", "#d6559a", "#8c8f2a", "#898781"];

export const eixoProps = {
  stroke: COR.eixo,
  tick: { fill: COR.textoMudo, fontSize: 12 },
  tickLine: false,
} as const;

export const tooltipProps = {
  cursor: { fill: "rgba(11,11,11,0.04)" },
  contentStyle: { borderRadius: 8, border: "1px solid rgba(11,11,11,0.10)", fontSize: 12 },
  labelStyle: { color: "#0b0b0b", fontWeight: 600 },
} as const;
