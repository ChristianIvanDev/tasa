import type { Oferta, Tabla } from '../core/credito';
import { NOMBRE_PERIODO, redondearCat } from '../core/credito';
import { pesos, porciento, entero } from '../formato';
import { Deslizable } from './Deslizable';

export interface Calculo {
  o: Oferta;
  serie: number;
  tabla: Tabla;
  cat: number;
  valida: boolean;
}

interface Fila {
  nombre: string;
  ayuda?: string;
  valor: (c: Calculo) => number;
  texto: (c: Calculo) => string;
  /** Si menos es mejor y vale la pena marcar el mejor. */
  mejor?: boolean;
  fuerte?: boolean;
}

const FILAS: Fila[] = [
  { nombre: 'CAT', ayuda: 'Costo anual total sin IVA, como lo calcula Banxico. El mejor número para comparar.', valor: (c) => redondearCat(c.cat), texto: (c) => (Number.isFinite(c.cat) ? porciento(redondearCat(c.cat)) : '—'), mejor: true, fuerte: true },
  { nombre: 'Pago', valor: (c) => c.tabla.primerPago, texto: (c) => {
    const [uno] = NOMBRE_PERIODO[c.o.periodicidad];
    const baja = c.o.sistema === 'capital' ? ` → ${pesos(c.tabla.ultimoPago)}` : '';
    return `${pesos(c.tabla.primerPago)}${baja} por ${uno}`;
  } },
  { nombre: 'Plazo', valor: (c) => c.tabla.filas.length, texto: (c) => {
    const [, varios] = NOMBRE_PERIODO[c.o.periodicidad];
    const anios = c.tabla.filas.length / { mensual: 12, quincenal: 24, catorcenal: 26, semanal: 52 }[c.o.periodicidad];
    return `${entero(c.tabla.filas.length)} ${varios} (${anios.toLocaleString('es-MX', { maximumFractionDigits: 1 })} años)`;
  } },
  { nombre: 'Recibes al firmar', ayuda: 'El monto menos la comisión por apertura si se paga al firmar.', valor: (c) => -(c.o.monto - c.tabla.alFirmar), texto: (c) => pesos(c.o.monto - c.tabla.alFirmar) },
  { nombre: 'Intereses', valor: (c) => c.tabla.totales.intereses, texto: (c) => pesos(c.tabla.totales.intereses), mejor: true },
  { nombre: 'Comisiones', valor: (c) => c.tabla.totales.comisiones, texto: (c) => pesos(c.tabla.totales.comisiones) },
  { nombre: 'Seguros', valor: (c) => c.tabla.totales.seguros, texto: (c) => pesos(c.tabla.totales.seguros) },
  { nombre: 'IVA', valor: (c) => c.tabla.totales.iva, texto: (c) => pesos(c.tabla.totales.iva) },
  { nombre: 'Pagas en total', ayuda: 'Todo lo que sale de tu bolsillo, incluida la apertura al firmar.', valor: (c) => c.tabla.totales.pagado, texto: (c) => pesos(c.tabla.totales.pagado), mejor: true, fuerte: true },
  { nombre: 'Cuesta por cada $100 prestados', ayuda: 'Lo que pagas de más (intereses, comisiones, seguros e IVA) por cada 100 pesos.', valor: (c) => (c.tabla.totales.pagado - c.o.monto) / c.o.monto, texto: (c) => pesos(((c.tabla.totales.pagado - c.o.monto) / c.o.monto) * 100), mejor: true },
];

export function Comparacion({ calculos }: { calculos: Calculo[] }) {
  const validos = calculos.filter((c) => c.valida);
  const varias = validos.length > 1;
  const mismoMonto = new Set(validos.map((c) => c.o.monto)).size <= 1;

  return (
    <section className="bloque" aria-labelledby="comparacion-titulo">
      <h2 id="comparacion-titulo">Comparación</h2>
      {!mismoMonto && <p className="bloque__nota">Los montos son distintos: compara por CAT o por lo que cuesta cada $100, no por el total.</p>}
      <Deslizable nombre="Comparación de ofertas">
        <table className="tabla tabla--comparar">
          <thead>
            <tr>
              <th scope="col"><span className="oculto">Concepto</span></th>
              {calculos.map((c) => (
                <th scope="col" key={c.o.id} className="num"><span className={`muestra muestra--${c.serie}`} aria-hidden="true" /> {c.o.nombre}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FILAS.map((f) => {
              const valores = validos.map(f.valor).filter(Number.isFinite);
              const minimo = Math.min(...valores);
              const empate = valores.filter((v) => Math.abs(v - minimo) < 1e-9).length > 1;
              return (
                <tr key={f.nombre} className={f.fuerte ? 'fila-fuerte' : undefined}>
                  <th scope="row">
                    {f.nombre}
                    {f.ayuda && <span className="nota-fila">{f.ayuda}</span>}
                  </th>
                  {calculos.map((c) => {
                    const gana = f.mejor && varias && c.valida && !empate && Math.abs(f.valor(c) - minimo) < 1e-9 && (f.nombre !== 'Pagas en total' || mismoMonto);
                    return (
                      <td key={c.o.id} className={`num${gana ? ' gana' : ''}`}>
                        {c.valida ? f.texto(c) : '—'}
                        {gana && <span className="insignia"><span aria-hidden="true">★ </span>El menor</span>}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Deslizable>
    </section>
  );
}
