import type { Abonos as A, Oferta } from '../core/credito';
import { ahorro, NOMBRE_PERIODO } from '../core/credito';
import { pesos, entero } from '../formato';
import { Numero } from './Campo';

interface Props {
  o: Oferta;
  abonos: A;
  alCambiar: (a: A) => void;
}

export function Abonos({ o, abonos, alCambiar }: Props) {
  const [uno, varios] = NOMBRE_PERIODO[o.periodicidad];
  const a = ahorro(o, abonos);
  const hay = abonos.recurrente > 0 || abonos.sueltos.some((s) => s.monto > 0);
  const cambiarSuelto = (i: number, c: Partial<A['sueltos'][number]>) =>
    alCambiar({ ...abonos, sueltos: abonos.sueltos.map((s, j) => (j === i ? { ...s, ...c } : s)) });

  return (
    <div className="abonos">
      <div className="rejilla">
        <Numero etiqueta={`Abono extra en cada ${uno}`} prefijo="$" valor={abonos.recurrente} alCambiar={(recurrente) => alCambiar({ ...abonos, recurrente })} />
        <div className="campo">
          <span className="campo__titulo" id="abonos-modo">Con cada abono…</span>
          <div className="segmentos" role="group" aria-labelledby="abonos-modo">
            <button type="button" className="segmento" aria-pressed={abonos.modo === 'plazo'} onClick={() => alCambiar({ ...abonos, modo: 'plazo' })}>acabo antes</button>
            <button type="button" className="segmento" aria-pressed={abonos.modo === 'pago'} onClick={() => alCambiar({ ...abonos, modo: 'pago' })}>pago menos</button>
          </div>
        </div>
      </div>

      <div className="sueltos">
        <p className="campo__titulo">Abonos de una sola vez (aguinaldo, reparto de utilidades…)</p>
        {abonos.sueltos.map((s, i) => (
          <div className="suelto" key={i}>
            <Numero etiqueta="Monto" prefijo="$" valor={s.monto} alCambiar={(monto) => cambiarSuelto(i, { monto })} />
            <Numero etiqueta={`Después del pago número`} valor={s.periodo} min={1} decimales={false} alCambiar={(periodo) => cambiarSuelto(i, { periodo: Math.max(1, Math.round(periodo)) })} />
            <button type="button" className="boton boton--quieto boton--chico" onClick={() => alCambiar({ ...abonos, sueltos: abonos.sueltos.filter((_, j) => j !== i) })}>Quitar</button>
          </div>
        ))}
        {abonos.sueltos.length < 20 && (
          <button type="button" className="boton boton--chico" onClick={() => alCambiar({ ...abonos, sueltos: [...abonos.sueltos, { periodo: Math.min(o.plazo, { mensual: 12, quincenal: 24, catorcenal: 26, semanal: 52 }[o.periodicidad]), monto: 10_000 }] })}>
            Agregar un abono
          </button>
        )}
      </div>

      {hay && (
        <div className="ahorro" role="status">
          <p className="ahorro__grande">Te ahorras <strong>{pesos(a.intereses)}</strong> de intereses</p>
          <p>
            {abonos.modo === 'plazo'
              ? a.pagos > 0 ? `y terminas ${entero(a.pagos)} ${a.pagos === 1 ? uno : varios} antes (${entero(a.con.filas.length)} pagos en vez de ${entero(a.sin.filas.length)}).` : 'pero el plazo casi no cambia.'
              : `y tu pago baja a ${pesos(a.con.filas.at(-2)?.pago ?? a.con.ultimoPago)} al final.`}
            {' '}En total pagas {pesos(a.total)} menos{o.iva ? ', contando el IVA de los intereses' : ''}.
          </p>
          <p className="campo__ayuda">Antes de abonar, pregunta en tu banco si cobra comisión por pago anticipado y pide que el abono se aplique a capital, eligiendo si reduce el plazo o el pago.</p>
        </div>
      )}
    </div>
  );
}
