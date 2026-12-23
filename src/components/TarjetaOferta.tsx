import { useId, useState } from 'react';
import type { Oferta, Periodicidad } from '../core/credito';
import { NOMBRE_PERIODO, problemas } from '../core/credito';
import { Numero } from './Campo';

interface Props {
  o: Oferta;
  serie: number;
  alCambiar: (cambio: Partial<Oferta>) => void;
  alQuitar?: () => void;
}

const PERIODICIDADES: [Periodicidad, string][] = [['mensual', 'Mensual'], ['quincenal', 'Quincenal'], ['catorcenal', 'Catorcenal'], ['semanal', 'Semanal']];

export function TarjetaOferta({ o, serie, alCambiar, alQuitar }: Props) {
  const id = useId();
  // Empieza abierta si ya trae algo. Después solo la abre o la cierra la persona.
  const [abierta, setAbierta] = useState(() => o.apertura > 0 || o.comisionPeriodo > 0 || o.seguroPeriodo > 0 || o.sistema !== 'fijo' || !o.iva);
  const faltas = problemas(o);
  const [, varios] = NOMBRE_PERIODO[o.periodicidad];
  return (
    <section className="oferta" aria-labelledby={`${id}-nombre`}>
      <header className="oferta__cabecera">
        <span className={`muestra muestra--${serie}`} aria-hidden="true" />
        <label className="oculto" htmlFor={`${id}-nombre`}>Nombre de la oferta</label>
        <input id={`${id}-nombre`} className="oferta__nombre" value={o.nombre} maxLength={40} onChange={(e) => alCambiar({ nombre: e.target.value })} />
        {alQuitar && <button type="button" className="boton boton--quieto boton--chico" onClick={alQuitar} aria-label={`Quitar ${o.nombre}`}>Quitar</button>}
      </header>

      <div className="rejilla">
        <Numero etiqueta="Monto del crédito" prefijo="$" valor={o.monto} alCambiar={(monto) => alCambiar({ monto })} />
        <Numero etiqueta="Tasa de interés anual" sufijo="%" valor={o.tasaAnual} alCambiar={(tasaAnual) => alCambiar({ tasaAnual })} ayuda="La ordinaria, sin IVA." />
        <Numero etiqueta="Plazo" sufijo={varios} valor={o.plazo} decimales={false} min={1} alCambiar={(plazo) => alCambiar({ plazo })} />
        <div className="campo">
          <label htmlFor={`${id}-per`}>Pagos</label>
          <select id={`${id}-per`} value={o.periodicidad} onChange={(e) => alCambiar({ periodicidad: e.target.value as Periodicidad })}>
            {PERIODICIDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
      </div>

      <details className="oferta__mas" open={abierta} onToggle={(e) => setAbierta(e.currentTarget.open)}>
        <summary>Comisiones, seguro e IVA</summary>
        <div className="rejilla">
          <Numero etiqueta="Comisión por apertura" sufijo="%" valor={o.apertura} alCambiar={(apertura) => alCambiar({ apertura })} />
          <div className="campo campo--ancho">
            <span className="campo__titulo" id={`${id}-ap`}>La apertura se…</span>
            <div className="segmentos" role="group" aria-labelledby={`${id}-ap`}>
              <button type="button" className="segmento" aria-pressed={!o.aperturaFinanciada} onClick={() => alCambiar({ aperturaFinanciada: false })}>paga al firmar</button>
              <button type="button" className="segmento" aria-pressed={o.aperturaFinanciada} onClick={() => alCambiar({ aperturaFinanciada: true })}>suma al crédito</button>
            </div>
          </div>
          <Numero etiqueta="Comisión en cada pago" prefijo="$" valor={o.comisionPeriodo} alCambiar={(comisionPeriodo) => alCambiar({ comisionPeriodo })} ayuda="Administración o manejo, sin IVA." />
          <Numero etiqueta="Seguro en cada pago" prefijo="$" valor={o.seguroPeriodo} alCambiar={(seguroPeriodo) => alCambiar({ seguroPeriodo })} ayuda="Solo si es obligatorio." />
          <div className="campo campo--ancho">
            <span className="campo__titulo" id={`${id}-sis`}>Tipo de pago</span>
            <div className="segmentos" role="group" aria-labelledby={`${id}-sis`}>
              <button type="button" className="segmento" aria-pressed={o.sistema === 'fijo'} onClick={() => alCambiar({ sistema: 'fijo' })}>todos iguales</button>
              <button type="button" className="segmento" aria-pressed={o.sistema === 'capital'} onClick={() => alCambiar({ sistema: 'capital' })}>bajan con el tiempo</button>
            </div>
          </div>
          <label className="casilla">
            <input type="checkbox" checked={o.iva} onChange={(e) => alCambiar({ iva: e.target.checked })} />
            <span>Cobran IVA sobre intereses y comisiones <span className="campo__ayuda">Casi todos los créditos personales y tarjetas sí; los hipotecarios no.</span></span>
          </label>
        </div>
      </details>

      {faltas.length > 0 && <ul className="faltas" role="alert">{faltas.map((f) => <li key={f}>{f}</li>)}</ul>}
    </section>
  );
}
