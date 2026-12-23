import { useState } from 'react';
import type { Oferta, Tabla } from '../core/credito';
import { NOMBRE_PERIODO } from '../core/credito';
import { pesos } from '../formato';
import { Deslizable } from './Deslizable';

const PRIMEROS = 24;

export function TablaPagos({ o, tabla, alDescargar }: { o: Oferta; tabla: Tabla; alDescargar: () => void }) {
  const [todas, setTodas] = useState(false);
  const [uno] = NOMBRE_PERIODO[o.periodicidad];
  const filas = todas ? tabla.filas : tabla.filas.slice(0, PRIMEROS);
  const hayAbonos = tabla.totales.abonos > 0;
  const hayComision = tabla.totales.comisiones - tabla.aperturaPesos > 0;
  const haySeguro = tabla.totales.seguros > 0;
  const hayIva = tabla.totales.iva > 0;

  return (
    <div>
      <Deslizable nombre="Tabla de amortización">
        <table className="tabla">
          <caption className="oculto">Tabla de amortización de {o.nombre}</caption>
          <thead>
            <tr>
              <th scope="col" className="num">{uno[0].toUpperCase() + uno.slice(1)}</th>
              <th scope="col" className="num">Debes</th>
              <th scope="col" className="num">Interés</th>
              {hayIva && <th scope="col" className="num">IVA</th>}
              {hayComision && <th scope="col" className="num">Comisión</th>}
              {haySeguro && <th scope="col" className="num">Seguro</th>}
              <th scope="col" className="num">A capital</th>
              <th scope="col" className="num">Pago</th>
              {hayAbonos && <th scope="col" className="num">Abono</th>}
              <th scope="col" className="num">Quedas debiendo</th>
            </tr>
          </thead>
          <tbody>
            {tabla.alFirmar > 0 && (
              <tr className="fila-tenue">
                <th scope="row" className="num">0</th>
                <td colSpan={20}>Al firmar pagas {pesos(tabla.alFirmar)} de comisión por apertura{hayIva ? ' con IVA' : ''}.</td>
              </tr>
            )}
            {filas.map((f) => (
              <tr key={f.periodo}>
                <th scope="row" className="num">{f.periodo}</th>
                <td className="num">{pesos(f.saldoInicial)}</td>
                <td className="num">{pesos(f.interes)}</td>
                {hayIva && <td className="num">{pesos(f.iva)}</td>}
                {hayComision && <td className="num">{pesos(f.comision)}</td>}
                {haySeguro && <td className="num">{pesos(f.seguro)}</td>}
                <td className="num">{pesos(f.capital)}</td>
                <td className="num fuerte">{pesos(f.pago)}</td>
                {hayAbonos && <td className="num">{f.abono ? pesos(f.abono) : '—'}</td>}
                <td className="num">{pesos(f.saldoFinal)}</td>
              </tr>
            ))}
          </tbody>
          {(todas || tabla.filas.length <= PRIMEROS) && (
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td />
                <td className="num">{pesos(tabla.totales.intereses)}</td>
                {hayIva && <td className="num">{pesos(tabla.totales.iva - (o.aperturaFinanciada ? 0 : tabla.alFirmar - tabla.aperturaPesos))}</td>}
                {hayComision && <td className="num">{pesos(tabla.totales.comisiones - tabla.aperturaPesos)}</td>}
                {haySeguro && <td className="num">{pesos(tabla.totales.seguros)}</td>}
                <td className="num">{pesos(tabla.totales.capital)}</td>
                <td className="num">{pesos(tabla.totales.pagado - tabla.totales.abonos - tabla.alFirmar)}</td>
                {hayAbonos && <td className="num">{pesos(tabla.totales.abonos)}</td>}
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </Deslizable>
      <div className="acciones">
        {tabla.filas.length > PRIMEROS && (
          <button type="button" className="boton" onClick={() => setTodas((x) => !x)}>
            {todas ? `Ver solo los primeros ${PRIMEROS}` : `Ver los ${tabla.filas.length} pagos`}
          </button>
        )}
        <button type="button" className="boton" onClick={alDescargar}>Descargar CSV</button>
      </div>
    </div>
  );
}
