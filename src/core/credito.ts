/**
 * Tabla de amortización de un crédito a tasa fija, con comisiones, seguros, IVA y abonos a capital.
 * Importes redondeados a centavos en cada renglón, como en un estado de cuenta.
 */

export type Periodicidad = 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
export type Sistema = 'fijo' | 'capital';

/** Periodos por año según Banxico (Circular 21/2009, numeral 5.1 f). */
export const PERIODOS: Record<Periodicidad, number> = { mensual: 12, quincenal: 24, catorcenal: 26, semanal: 52 };
export const NOMBRE_PERIODO: Record<Periodicidad, [string, string]> = {
  mensual: ['mes', 'meses'],
  quincenal: ['quincena', 'quincenas'],
  catorcenal: ['catorcena', 'catorcenas'],
  semanal: ['semana', 'semanas'],
};
export const IVA = 0.16;

export interface Oferta {
  id: string;
  nombre: string;
  monto: number;
  /** Número de pagos. */
  plazo: number;
  periodicidad: Periodicidad;
  /** Tasa de interés anual ordinaria, en %, sin IVA. */
  tasaAnual: number;
  /** fijo: pagos iguales (francés). capital: capital constante, pagos que bajan (alemán). */
  sistema: Sistema;
  /** Si al interés y a las comisiones se les cobra IVA (créditos al consumo sí; hipotecarios no). */
  iva: boolean;
  /** Comisión por apertura, en % del monto. */
  apertura: number;
  /** Si la comisión se suma al crédito en vez de pagarse al firmar. */
  aperturaFinanciada: boolean;
  /** Comisión fija en cada pago, en pesos, sin IVA. */
  comisionPeriodo: number;
  /** Seguro obligatorio en cada pago, en pesos (los seguros no llevan IVA aquí). */
  seguroPeriodo: number;
}

export interface Abonos {
  /** Abonos sueltos: después del pago número `periodo`. */
  sueltos: { periodo: number; monto: number }[];
  /** Abono extra en cada pago. */
  recurrente: number;
  /** plazo: se acaba antes, mismo pago. pago: mismo plazo, pago más chico. */
  modo: 'plazo' | 'pago';
}

export const SIN_ABONOS: Abonos = { sueltos: [], recurrente: 0, modo: 'plazo' };

export interface Fila {
  periodo: number;
  saldoInicial: number;
  interes: number;
  capital: number;
  comision: number;
  seguro: number;
  iva: number;
  /** Lo que se paga en el periodo sin contar el abono. */
  pago: number;
  abono: number;
  saldoFinal: number;
}

export interface Tabla {
  filas: Fila[];
  /** Lo que se presta de verdad: monto más la apertura si se financia. */
  principal: number;
  /** Apertura pagada al firmar (con su IVA). */
  alFirmar: number;
  aperturaPesos: number;
  primerPago: number;
  ultimoPago: number;
  totales: {
    pagado: number;
    intereses: number;
    iva: number;
    comisiones: number;
    seguros: number;
    capital: number;
    abonos: number;
  };
}

export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

function cuotaFija(saldo: number, tasa: number, n: number): number {
  if (n <= 0) return saldo;
  if (tasa === 0) return saldo / n;
  return (saldo * tasa) / (1 - (1 + tasa) ** -n);
}

export function amortizar(o: Oferta, abonos: Abonos = SIN_ABONOS): Tabla {
  const n = PERIODOS[o.periodicidad];
  const tasa = o.tasaAnual / 100 / n;
  const factorIva = o.iva ? IVA : 0;
  const aperturaPesos = r2((o.monto * o.apertura) / 100);
  const principal = r2(o.monto + (o.aperturaFinanciada ? aperturaPesos : 0));
  const alFirmar = o.aperturaFinanciada ? 0 : r2(aperturaPesos * (1 + factorIva));
  const plazo = Math.max(1, Math.round(o.plazo));

  // En pagos fijos, el pago de capital + interés + IVA del interés es constante:
  // se calcula con la tasa que ya trae el IVA.
  const tasaConIva = tasa * (1 + factorIva);
  let cuota = cuotaFija(principal, tasaConIva, plazo);
  let capitalFijo = principal / plazo;

  const sueltos = new Map<number, number>();
  for (const a of abonos.sueltos) if (a.monto > 0 && a.periodo >= 1) sueltos.set(Math.round(a.periodo), (sueltos.get(Math.round(a.periodo)) ?? 0) + a.monto);

  const filas: Fila[] = [];
  let saldo = principal;
  for (let k = 1; k <= plazo && saldo > 0.004; k++) {
    const interes = r2(saldo * tasa);
    let capital: number;
    if (k === plazo) capital = saldo;
    else if (o.sistema === 'fijo') capital = r2(cuota - interes * (1 + factorIva));
    else capital = r2(capitalFijo);
    capital = Math.min(Math.max(capital, 0), saldo);
    const comision = o.comisionPeriodo;
    const seguro = o.seguroPeriodo;
    const iva = r2((interes + comision) * factorIva);
    const pago = r2(capital + interes + comision + seguro + iva);
    let resto = r2(saldo - capital);
    const abono = r2(Math.min(resto, (sueltos.get(k) ?? 0) + abonos.recurrente));
    resto = r2(resto - abono);
    filas.push({ periodo: k, saldoInicial: saldo, interes, capital, comision, seguro, iva, pago, abono, saldoFinal: resto });
    if (abono > 0 && abonos.modo === 'pago' && resto > 0) {
      cuota = cuotaFija(resto, tasaConIva, plazo - k);
      capitalFijo = resto / (plazo - k);
    }
    saldo = resto;
  }

  const suma = (f: (x: Fila) => number) => r2(filas.reduce((s, x) => s + f(x), 0));
  const intereses = suma((x) => x.interes);
  const ivaFilas = suma((x) => x.iva);
  return {
    filas,
    principal,
    alFirmar,
    aperturaPesos,
    primerPago: filas[0]?.pago ?? 0,
    ultimoPago: filas.at(-1)?.pago ?? 0,
    totales: {
      pagado: r2(suma((x) => x.pago + x.abono) + alFirmar),
      intereses,
      iva: r2(ivaFilas + (o.aperturaFinanciada ? 0 : aperturaPesos * factorIva)),
      comisiones: r2(suma((x) => x.comision) + aperturaPesos),
      seguros: suma((x) => x.seguro),
      capital: suma((x) => x.capital),
      abonos: suma((x) => x.abono),
    },
  };
}

/**
 * Costo Anual Total con la metodología de Banxico (Circular 21/2009):
 *   Σ Aⱼ / (1 + i)^tⱼ = Σ Bₖ / (1 + i)^sₖ
 * con periodos uniformes (12 meses, 24 quincenas, 26 catorcenas o 52 semanas por año) y sin IVA.
 * La apertura financiada cuenta como disposición y como pago al inicio, así que se anulan; la
 * pagada al firmar es un pago en t = 0. Se calcula sobre la tabla sin abonos: Banxico supone
 * que el cliente paga a tiempo, sin adelantar.
 *
 * Devuelve el CAT en %, sin redondear; `redondearCat` lo deja con un decimal.
 */
export function cat(o: Oferta): number {
  const t = amortizar(o);
  const n = PERIODOS[o.periodicidad];
  const recibido = o.aperturaFinanciada ? o.monto : o.monto - t.aperturaPesos;
  const pagos = t.filas.map((f) => ({ s: f.periodo / n, b: f.capital + f.interes + f.comision + f.seguro }));
  const valor = (i: number) => pagos.reduce((s, p) => s + p.b * (1 + i) ** -p.s, 0) - recibido;
  // valor() baja conforme sube i: bisección entre un CAT casi de -100 % y uno enorme.
  let bajo = -0.99;
  let alto = 1;
  while (valor(alto) > 0 && alto < 1e6) alto *= 2;
  if (valor(bajo) < 0) return NaN;
  for (let k = 0; k < 200; k++) {
    const medio = (bajo + alto) / 2;
    if (valor(medio) > 0) bajo = medio;
    else alto = medio;
  }
  return ((bajo + alto) / 2) * 100;
}

export const redondearCat = (x: number) => Math.round(x * 10) / 10;

/** Cuánto se ahorra con los abonos frente a pagar solo lo pactado. */
export function ahorro(o: Oferta, abonos: Abonos) {
  const sin = amortizar(o);
  const con = amortizar(o, abonos);
  return {
    sin,
    con,
    pagos: sin.filas.length - con.filas.length,
    intereses: r2(sin.totales.intereses - con.totales.intereses),
    total: r2(sin.totales.pagado - con.totales.pagado),
  };
}

/** Qué le falta a una oferta para poder calcularse. */
export function problemas(o: Oferta): string[] {
  const p: string[] = [];
  if (!(o.monto > 0)) p.push('El monto debe ser mayor que cero.');
  if (!(o.plazo >= 1) || !Number.isFinite(o.plazo)) p.push('El plazo debe ser de al menos un pago.');
  if (o.plazo > 1200) p.push('El plazo es demasiado largo.');
  if (!(o.tasaAnual >= 0) || o.tasaAnual > 1000) p.push('La tasa debe estar entre 0 y 1000 %.');
  if (!(o.apertura >= 0) || o.apertura > 100) p.push('La comisión por apertura debe estar entre 0 y 100 %.');
  if (!(o.comisionPeriodo >= 0)) p.push('La comisión por pago no puede ser negativa.');
  if (!(o.seguroPeriodo >= 0)) p.push('El seguro no puede ser negativo.');
  return p;
}
