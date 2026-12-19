import { describe, test, expect } from 'vitest';
import { amortizar, cat, redondearCat, ahorro, problemas, r2, type Oferta } from '../credito';

const base: Oferta = {
  id: 'a', nombre: 'Prueba', monto: 100_000, plazo: 12, periodicidad: 'mensual', tasaAnual: 12, sistema: 'fijo',
  iva: false, apertura: 0, aperturaFinanciada: false, comisionPeriodo: 0, seguroPeriodo: 0,
};

describe('tabla de amortización', () => {
  test('pagos fijos: la cuota de 100,000 a 12 meses al 12 % es 8,884.88', () => {
    const t = amortizar(base);
    expect(t.filas).toHaveLength(12);
    expect(t.primerPago).toBe(8884.88);
    expect(t.filas[0].interes).toBe(1000);
    expect(t.filas.at(-1)!.saldoFinal).toBe(0);
    expect(t.totales.capital).toBe(100_000);
    // El último pago absorbe los centavos del redondeo
    expect(Math.abs(t.ultimoPago - 8884.88)).toBeLessThan(0.1);
  });

  test('capital constante: mismo capital cada mes y pagos que bajan', () => {
    const t = amortizar({ ...base, sistema: 'capital' });
    expect(t.filas.every((f) => Math.abs(f.capital - 8333.33) < 0.05)).toBe(true);
    expect(t.primerPago).toBe(9333.33);
    expect(t.ultimoPago).toBeLessThan(t.primerPago);
    expect(t.totales.capital).toBe(100_000);
    // Paga menos interés que con pagos fijos
    expect(t.totales.intereses).toBeLessThan(amortizar(base).totales.intereses);
  });

  test('con IVA, el pago fijo incluye el 16 % del interés y sigue siendo constante', () => {
    const t = amortizar({ ...base, iva: true });
    expect(t.filas[0].iva).toBe(160);
    const pagos = t.filas.slice(0, -1).map((f) => f.pago);
    expect(Math.max(...pagos) - Math.min(...pagos)).toBeLessThanOrEqual(0.02);
    expect(t.totales.iva).toBeCloseTo(t.totales.intereses * 0.16, 0);
  });

  test('comisión de apertura financiada se suma al crédito; pagada al firmar, se paga con su IVA', () => {
    const fin = amortizar({ ...base, apertura: 2, aperturaFinanciada: true });
    expect(fin.principal).toBe(102_000);
    expect(fin.alFirmar).toBe(0);
    const firma = amortizar({ ...base, apertura: 2, iva: true });
    expect(firma.principal).toBe(100_000);
    expect(firma.alFirmar).toBe(2320);
    expect(firma.totales.comisiones).toBe(2000);
  });

  test('comisión y seguro por pago entran en cada pago', () => {
    const t = amortizar({ ...base, comisionPeriodo: 50, seguroPeriodo: 120, iva: true });
    expect(t.filas[0].comision).toBe(50);
    expect(t.filas[0].seguro).toBe(120);
    expect(t.filas[0].iva).toBe(r2((1000 + 50) * 0.16));
    expect(t.totales.seguros).toBe(1440);
  });
});

describe('CAT con la metodología de Banxico', () => {
  test('sin comisiones, el CAT es la tasa efectiva: 12 % mensual da 12.7 %', () => {
    expect(cat(base)).toBeCloseTo((1.01 ** 12 - 1) * 100, 3);
    expect(redondearCat(cat(base))).toBe(12.7);
  });

  test('el IVA no entra al CAT', () => {
    expect(cat({ ...base, iva: true })).toBeCloseTo(cat(base), 3);
  });

  test('el CAT no depende del sistema de amortización si solo hay interés', () => {
    expect(cat({ ...base, sistema: 'capital' })).toBeCloseTo(cat(base), 3);
  });

  test('la apertura y el seguro suben el CAT, y la ecuación de Banxico se cumple', () => {
    const o: Oferta = { ...base, apertura: 3, seguroPeriodo: 150 };
    const c = cat(o) / 100;
    expect(c * 100).toBeGreaterThan(cat(base) + 5);
    const t = amortizar(o);
    const presente = t.filas.reduce((s, f) => s + (f.capital + f.interes + f.seguro) * (1 + c) ** -(f.periodo / 12), 0);
    expect(presente).toBeCloseTo(100_000 - 3000, 4);
  });

  test('periodos uniformes: quincenal usa 24 por año y semanal 52', () => {
    expect(cat({ ...base, periodicidad: 'quincenal', plazo: 24 })).toBeCloseTo(((1 + 0.12 / 24) ** 24 - 1) * 100, 3);
    expect(cat({ ...base, periodicidad: 'semanal', plazo: 52 })).toBeCloseTo(((1 + 0.12 / 52) ** 52 - 1) * 100, 3);
  });

  test('tasa cero sin comisiones da CAT cero', () => {
    expect(Math.abs(cat({ ...base, tasaAnual: 0 }))).toBeLessThan(1e-6);
  });
});

describe('abonos a capital', () => {
  test('reducir plazo: mismo pago, menos pagos y menos interés', () => {
    const a = ahorro(base, { sueltos: [{ periodo: 3, monto: 30_000 }], recurrente: 0, modo: 'plazo' });
    expect(a.con.primerPago).toBe(a.sin.primerPago);
    expect(a.pagos).toBeGreaterThanOrEqual(3);
    expect(a.intereses).toBeGreaterThan(0);
    expect(r2(a.con.totales.capital + a.con.totales.abonos)).toBe(100_000);
  });

  test('reducir pago: mismos pagos, pero más chicos después del abono', () => {
    const a = ahorro(base, { sueltos: [{ periodo: 3, monto: 30_000 }], recurrente: 0, modo: 'pago' });
    expect(a.con.filas).toHaveLength(12);
    expect(a.con.filas[3].pago).toBeLessThan(a.sin.filas[3].pago);
    expect(a.intereses).toBeGreaterThan(0);
    expect(a.con.filas.at(-1)!.saldoFinal).toBe(0);
  });

  test('un abono más grande que el saldo solo liquida lo que falta', () => {
    const t = amortizar(base, { sueltos: [{ periodo: 1, monto: 1_000_000 }], recurrente: 0, modo: 'plazo' });
    expect(t.filas).toHaveLength(1);
    expect(r2(t.filas[0].capital + t.filas[0].abono)).toBe(100_000);
  });

  test('abono recurrente', () => {
    const a = ahorro({ ...base, plazo: 60 }, { sueltos: [], recurrente: 500, modo: 'plazo' });
    expect(a.pagos).toBeGreaterThan(5);
  });
});

test('problemas de captura', () => {
  expect(problemas(base)).toEqual([]);
  expect(problemas({ ...base, monto: 0, plazo: 0 })).toHaveLength(2);
});

describe('enlace y CSV', async () => {
  const { aEnlace, deEnlace, ejemplo, csvTabla } = await import('../enlace');
  test('las ofertas van y vuelven por el enlace', () => {
    const e = ejemplo();
    e.abonos = { sueltos: [{ periodo: 6, monto: 20_000 }], recurrente: 300, modo: 'pago' };
    const vuelta = deEnlace(`#${aEnlace(e)}`)!;
    expect(vuelta.ofertas.map(({ id: _i, ...o }) => o)).toEqual(e.ofertas.map(({ id: _i, ...o }) => o));
    expect(vuelta.abonos).toEqual(e.abonos);
  });
  test('un enlace dañado o con valores raros no rompe nada', () => {
    expect(deEnlace('#basura')).toBeNull();
    const raro = btoa(JSON.stringify({ v: 1, o: [['<script>', 'mucho', 5, 'diario', null, 'x', 0, -1]], a: 7 }));
    const e = deEnlace(raro)!;
    expect(e.ofertas[0].monto).toBe(150_000);
    expect(e.ofertas[0].periodicidad).toBe('mensual');
    expect(e.abonos.sueltos).toEqual([]);
  });
  test('CSV con BOM y un renglón por pago', () => {
    const c = csvTabla(ejemplo().ofertas[0], { sueltos: [], recurrente: 0, modo: 'plazo' });
    expect(c.startsWith('\uFEFFMes,')).toBe(true);
    expect(c.trim().split('\r\n')).toHaveLength(37);
  });
});
