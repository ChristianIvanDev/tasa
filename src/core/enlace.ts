/** Guarda las ofertas en el enlace (#...) para compartir la comparación sin servidor. */
import type { Abonos, Oferta, Periodicidad, Sistema } from './credito';
import { PERIODOS, amortizar, NOMBRE_PERIODO } from './credito';

export interface Estado {
  ofertas: Oferta[];
  abonos: Abonos;
}

const PER = Object.keys(PERIODOS) as Periodicidad[];
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const texto = (v: unknown, d = '') => (typeof v === 'string' ? v.slice(0, 60) : d);

export const nuevaOferta = (i: number, parcial: Partial<Oferta> = {}): Oferta => ({
  id: `o${Date.now().toString(36)}${i}`,
  nombre: `Oferta ${String.fromCharCode(65 + i)}`,
  monto: 150_000,
  plazo: 36,
  periodicidad: 'mensual',
  tasaAnual: 24,
  sistema: 'fijo',
  iva: true,
  apertura: 0,
  aperturaFinanciada: false,
  comisionPeriodo: 0,
  seguroPeriodo: 0,
  ...parcial,
});

/** Tres ofertas de ejemplo por el mismo préstamo personal de 150,000 a tres años. */
export const ejemplo = (): Estado => ({
  ofertas: [
    nuevaOferta(0, { id: 'banco', nombre: 'Banco', tasaAnual: 21.5, apertura: 2.5, seguroPeriodo: 95 }),
    nuevaOferta(1, { id: 'app', nombre: 'Financiera en línea', tasaAnual: 27.9 }),
    nuevaOferta(2, { id: 'nomina', nombre: 'Crédito de nómina', tasaAnual: 18.9, apertura: 1, aperturaFinanciada: true, periodicidad: 'quincenal', plazo: 72, comisionPeriodo: 25 }),
  ],
  abonos: { sueltos: [], recurrente: 0, modo: 'plazo' },
});

const CAMPOS: (keyof Oferta)[] = ['nombre', 'monto', 'plazo', 'periodicidad', 'tasaAnual', 'sistema', 'iva', 'apertura', 'aperturaFinanciada', 'comisionPeriodo', 'seguroPeriodo'];

function b64(s: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function deB64(s: string): string {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)));
}

export function aEnlace(e: Estado): string {
  const datos = {
    v: 1,
    o: e.ofertas.map((o) => CAMPOS.map((c) => o[c])),
    a: [e.abonos.sueltos.map((s) => [s.periodo, s.monto]), e.abonos.recurrente, e.abonos.modo],
  };
  return b64(JSON.stringify(datos));
}

/** Lee un enlace; si viene dañado o de otra versión, devuelve null. Nunca confía en lo que trae. */
export function deEnlace(h: string): Estado | null {
  try {
    const d = JSON.parse(deB64(h.replace(/^#/, '')));
    if (d?.v !== 1 || !Array.isArray(d.o)) return null;
    const ofertas = d.o.slice(0, 4).map((fila: unknown[], i: number) => {
      const x = Object.fromEntries(CAMPOS.map((c, j) => [c, Array.isArray(fila) ? fila[j] : undefined]));
      return nuevaOferta(i, {
        nombre: texto(x.nombre, `Oferta ${String.fromCharCode(65 + i)}`),
        monto: num(x.monto, 150_000),
        plazo: Math.round(num(x.plazo, 36)),
        periodicidad: PER.includes(x.periodicidad as Periodicidad) ? (x.periodicidad as Periodicidad) : 'mensual',
        tasaAnual: num(x.tasaAnual, 24),
        sistema: (x.sistema === 'capital' ? 'capital' : 'fijo') as Sistema,
        iva: x.iva !== false,
        apertura: num(x.apertura),
        aperturaFinanciada: x.aperturaFinanciada === true,
        comisionPeriodo: num(x.comisionPeriodo),
        seguroPeriodo: num(x.seguroPeriodo),
      });
    });
    if (!ofertas.length) return null;
    const [sueltos, recurrente, modo] = Array.isArray(d.a) ? d.a : [];
    return {
      ofertas,
      abonos: {
        sueltos: Array.isArray(sueltos) ? sueltos.slice(0, 50).filter(Array.isArray).map((s: unknown[]) => ({ periodo: Math.round(num(s[0], 1)), monto: num(s[1]) })) : [],
        recurrente: num(recurrente),
        modo: modo === 'pago' ? 'pago' : 'plazo',
      },
    };
  } catch {
    return null;
  }
}

/** Tabla de amortización en CSV, con BOM para Excel en español. */
export function csvTabla(o: Oferta, abonos: Abonos): string {
  const t = amortizar(o, abonos);
  const [uno] = NOMBRE_PERIODO[o.periodicidad];
  const filas = [
    [uno[0].toUpperCase() + uno.slice(1), 'Saldo inicial', 'Interés', 'Capital', 'Comisión', 'Seguro', 'IVA', 'Pago', 'Abono', 'Saldo final'],
    ...t.filas.map((f) => [String(f.periodo), ...[f.saldoInicial, f.interes, f.capital, f.comision, f.seguro, f.iva, f.pago, f.abono, f.saldoFinal].map((x) => x.toFixed(2))]),
  ];
  return `\uFEFF${filas.map((f) => f.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\r\n')}\r\n`;
}
