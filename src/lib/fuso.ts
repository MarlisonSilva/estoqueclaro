// Datas no fuso da loja. O servidor (Vercel) roda em UTC, então nenhum dia, mês ou hora
// pode depender do fuso da máquina.

export const FUSO = "America/Sao_Paulo";

const relogio = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** Data e hora do instante `d` no relógio da loja (mês de 1 a 12). */
export function partesNaLoja(d: Date) {
  const p = Object.fromEntries(relogio.formatToParts(d).map((x) => [x.type, Number(x.value)]));
  return { ano: p.year, mes: p.month, dia: p.day, hora: p.hour, minuto: p.minute, segundo: p.second };
}

/** Instante correspondente a uma data/hora do relógio da loja. Mês e dia fora da faixa transbordam, como em `new Date`. */
export function instanteNaLoja(ano: number, mes: number, dia = 1, hora = 0, minuto = 0, segundo = 0): Date {
  const comoUtc = Date.UTC(ano, mes - 1, dia, hora, minuto, segundo);
  const p = partesNaLoja(new Date(comoUtc));
  const desvio = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo) - comoUtc;
  return new Date(comoUtc - desvio);
}

/** Meia-noite do dia 1º do mês de `d`, deslocado em `meses` (negativo = para trás). */
export function inicioDoMes(d: Date, meses = 0): Date {
  const { ano, mes } = partesNaLoja(d);
  return instanteNaLoja(ano, mes + meses);
}

/** Valor de um <input type="date"> (AAAA-MM-DD) na hora informada. Texto inválido vira Invalid Date. */
export function dataNaLoja(texto: string, hora = 0, minuto = 0, segundo = 0): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  return m ? instanteNaLoja(Number(m[1]), Number(m[2]), Number(m[3]), hora, minuto, segundo) : new Date(NaN);
}
