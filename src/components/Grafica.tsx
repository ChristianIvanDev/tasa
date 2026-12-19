import { useEffect, useMemo, useRef, useState } from 'react';
import { PERIODOS } from '../core/credito';
import type { Calculo } from './Comparacion';
import { pesos } from '../formato';

type Vista = 'saldo' | 'pagado';

interface Serie {
  id: string;
  nombre: string;
  serie: number;
  puntos: { t: number; v: number }[];
  /** Cuándo se liquida. */
  fin: number;
}

const ALTO = 300;
const M = { arriba: 12, derecha: 16, abajo: 32, izquierda: 64 };

function pasoBonito(max: number, cuantos = 5): number {
  const crudo = max / cuantos;
  const pot = 10 ** Math.floor(Math.log10(crudo || 1));
  const f = crudo / pot;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pot;
}

const corto = (x: number) => (x >= 1_000_000 ? `$${(x / 1_000_000).toLocaleString('es-MX', { maximumFractionDigits: 1 })} M` : x >= 1000 ? `$${(x / 1000).toLocaleString('es-MX', { maximumFractionDigits: 0 })} mil` : `$${x.toFixed(0)}`);

/** Valor de una serie escalonada en el tiempo t: el del último pago hecho. */
function valorEn(s: Serie, t: number): number {
  let v = s.puntos[0].v;
  for (const p of s.puntos) {
    if (p.t <= t + 1e-9) v = p.v;
    else break;
  }
  return v;
}

export function Grafica({ calculos }: { calculos: Calculo[] }) {
  const [vista, setVista] = useState<Vista>('pagado');
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(720);
  const [cursor, setCursor] = useState<number | null>(null);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const series: Serie[] = useMemo(() => calculos.filter((c) => c.valida).map((c) => {
    const n = PERIODOS[c.o.periodicidad];
    let acumulado = c.tabla.alFirmar;
    const puntos = [{ t: 0, v: vista === 'saldo' ? c.tabla.principal : acumulado }];
    for (const f of c.tabla.filas) {
      acumulado += f.pago + f.abono;
      puntos.push({ t: f.periodo / n, v: vista === 'saldo' ? f.saldoFinal : acumulado });
    }
    return { id: c.o.id, nombre: c.o.nombre, serie: c.serie, puntos, fin: puntos.at(-1)!.t };
  }), [calculos, vista]);

  if (series.length === 0) return null;

  const tMax = Math.max(...series.map((s) => s.fin));
  // Después de liquidarse, la línea sigue plana: saldo en cero o el total ya pagado.
  const conCola = (s: Serie) => (s.fin < tMax ? [...s.puntos, { t: tMax, v: s.puntos.at(-1)!.v }] : s.puntos);
  const vMax = Math.max(...series.flatMap((s) => s.puntos.map((p) => p.v)));
  const paso = pasoBonito(vMax);
  const yTope = Math.ceil(vMax / paso) * paso || 1;
  const pasoT = tMax <= 2 ? 0.5 : tMax <= 8 ? 1 : tMax <= 16 ? 2 : 5;
  const w = ancho - M.izquierda - M.derecha;
  const h = ALTO - M.arriba - M.abajo;
  const x = (t: number) => M.izquierda + (t / (tMax || 1)) * w;
  const y = (v: number) => M.arriba + h - (v / yTope) * h;

  const ticksY = Array.from({ length: Math.round(yTope / paso) + 1 }, (_, i) => i * paso);
  const ticksT = Array.from({ length: Math.floor(tMax / pasoT + 1e-9) + 1 }, (_, i) => i * pasoT);

  // Une los puntos de cada pago: se lee mejor que una escalera de cientos de peldaños.
  const camino = (s: Serie) => conCola(s).map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join('');

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * ancho;
    const t = ((px - M.izquierda) / w) * tMax;
    setCursor(t < 0 || t > tMax ? null : t);
  };
  const tecla = (e: React.KeyboardEvent) => {
    const d = tMax / 48;
    if (e.key === 'ArrowRight') setCursor((c) => Math.min(tMax, (c ?? -d) + d));
    else if (e.key === 'ArrowLeft') setCursor((c) => Math.max(0, (c ?? d) - d));
    else if (e.key === 'Escape') setCursor(null);
    else return;
    e.preventDefault();
  };

  const tipX = cursor == null ? 0 : x(cursor);
  const tipIzquierda = tipX > ancho / 2;
  const anios = (t: number) => {
    const a = Math.floor(t + 1e-9);
    const m = Math.round((t - a) * 12);
    return [a ? `${a} ${a === 1 ? 'año' : 'años'}` : '', m ? `${m} ${m === 1 ? 'mes' : 'meses'}` : ''].filter(Boolean).join(' y ') || 'Al firmar';
  };

  return (
    <section className="bloque" aria-labelledby="grafica-titulo">
      <div className="bloque__cabecera">
        <h2 id="grafica-titulo">{vista === 'saldo' ? 'Lo que debes con el tiempo' : 'Lo que llevas pagado'}</h2>
        <div className="segmentos" role="group" aria-label="Qué mostrar">
          <button type="button" className="segmento" aria-pressed={vista === 'pagado'} onClick={() => setVista('pagado')}>Pagado</button>
          <button type="button" className="segmento" aria-pressed={vista === 'saldo'} onClick={() => setVista('saldo')}>Saldo</button>
        </div>
      </div>
      {series.length > 1 && (
        <ul className="leyenda">
          {series.map((s) => <li key={s.id}><span className={`muestra muestra--${s.serie}`} aria-hidden="true" />{s.nombre}</li>)}
        </ul>
      )}
      <div className="grafica" ref={caja}>
        <svg
          width={ancho}
          height={ALTO}
          viewBox={`0 0 ${ancho} ${ALTO}`}
          role="img"
          aria-label={`${vista === 'saldo' ? 'Saldo pendiente' : 'Total pagado'} de cada oferta a lo largo de ${anios(tMax)}. Usa las flechas para recorrerla; la tabla de comparación tiene los mismos datos.`}
          tabIndex={0}
          onPointerMove={mover}
          onPointerLeave={() => setCursor(null)}
          onKeyDown={tecla}
          onBlur={() => setCursor(null)}
        >
          {ticksY.map((v) => (
            <g key={v}>
              <line className="grafica__rejilla" x1={M.izquierda} x2={ancho - M.derecha} y1={y(v)} y2={y(v)} />
              <text className="grafica__eje" x={M.izquierda - 8} y={y(v)} dy="0.32em" textAnchor="end">{corto(v)}</text>
            </g>
          ))}
          {ticksT.map((t) => (
            <text key={t} className="grafica__eje" x={x(t)} y={ALTO - 10} textAnchor={t === 0 ? 'start' : x(t) > ancho - M.derecha - 30 ? 'end' : 'middle'}>{t === 0 ? 'Hoy' : `${t.toLocaleString('es-MX')} ${t === 1 ? 'año' : 'años'}`}</text>
          ))}
          {series.map((s) => <path key={s.id} className={`grafica__linea serie--${s.serie}`} d={camino(s)} />)}
          {cursor != null && (
            <g>
              <line className="grafica__cursor" x1={tipX} x2={tipX} y1={M.arriba} y2={M.arriba + h} />
              {series.map((s) => {
                const v = valorEn(s, cursor);
                return <circle key={s.id} className={`grafica__punto serie--${s.serie}`} cx={tipX} cy={y(v)} r={4.5} />;
              })}
            </g>
          )}
        </svg>
        {cursor != null && (
          <div className="tip" style={{ left: tipIzquierda ? undefined : tipX + 12, right: tipIzquierda ? ancho - tipX + 12 : undefined }} role="status">
            <p className="tip__titulo">{anios(cursor)}</p>
            {series.map((s) => {
              const v = valorEn(s, cursor);
              return (
                <p key={s.id} className="tip__fila">
                  <span className={`muestra muestra--${s.serie}`} aria-hidden="true" />
                  <span>{s.nombre}</span>
                  <span className="tip__valor">{cursor > s.fin + 1e-9 ? (vista === 'saldo' ? 'Liquidado' : `${pesos(v)}, liquidado`) : pesos(v)}</span>
                </p>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
