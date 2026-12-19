import { useEffect, useMemo, useRef, useState } from 'react';
import type { Abonos as TipoAbonos, Oferta } from './core/credito';
import { amortizar, cat, problemas } from './core/credito';
import { aEnlace, deEnlace, ejemplo, nuevaOferta, csvTabla, type Estado } from './core/enlace';
import { descargar } from './formato';
import { TarjetaOferta } from './components/TarjetaOferta';
import { Comparacion, type Calculo } from './components/Comparacion';
import { Grafica } from './components/Grafica';
import { Abonos } from './components/Abonos';
import { TablaPagos } from './components/TablaPagos';
import { Aviso, abrirDescargo } from './components/Aviso';

const MAX = 3;

function inicial(): Estado {
  return (location.hash.length > 1 && deEnlace(location.hash)) || ejemplo();
}

export function App() {
  const [estado, setEstado] = useState<Estado>(inicial);
  const [elegida, setElegida] = useState(() => estado.ofertas[0].id);
  const [copiado, setCopiado] = useState(false);

  // El enlace siempre refleja lo capturado, para compartirlo o guardarlo en favoritos.
  useEffect(() => {
    const t = setTimeout(() => history.replaceState(null, '', `#${aEnlace(estado)}`), 250);
    return () => clearTimeout(t);
  }, [estado]);

  useEffect(() => {
    const alCambiar = () => {
      const e = deEnlace(location.hash);
      if (e) { setEstado(e); setElegida(e.ofertas[0].id); }
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const cambiar = (id: string, c: Partial<Oferta>) => setEstado((e) => ({ ...e, ofertas: e.ofertas.map((o) => (o.id === id ? { ...o, ...c } : o)) }));
  const agregar = () => setEstado((e) => {
    const ultima = e.ofertas.at(-1)!;
    const usados = new Set(e.ofertas.map((o) => o.nombre));
    let i = e.ofertas.length;
    while (usados.has(`Oferta ${String.fromCharCode(65 + i)}`)) i++;
    return { ...e, ofertas: [...e.ofertas, nuevaOferta(i, { monto: ultima.monto, plazo: ultima.plazo, periodicidad: ultima.periodicidad })] };
  });
  const quitar = (id: string) => {
    setEstado((e) => ({ ...e, ofertas: e.ofertas.filter((o) => o.id !== id) }));
    if (elegida === id) setElegida(estado.ofertas.find((o) => o.id !== id)!.id);
  };
  const setAbonos = (abonos: TipoAbonos) => setEstado((e) => ({ ...e, abonos }));

  // El color sigue a la oferta, no a su lugar: quitar una no repinta las demás.
  const colores = useRef(new Map<string, number>()).current;
  for (const o of estado.ofertas) {
    if (!colores.has(o.id)) {
      const usados = new Set(estado.ofertas.map((x) => colores.get(x.id)).filter((x) => x != null));
      colores.set(o.id, [1, 2, 3].find((c) => !usados.has(c)) ?? 1);
    }
  }

  const calculos: Calculo[] = useMemo(() => estado.ofertas.map((o) => {
    const valida = problemas(o).length === 0;
    return { o, serie: colores.get(o.id)!, valida, tabla: valida ? amortizar(o) : amortizar({ ...o, monto: 0, plazo: 1 }), cat: valida ? cat(o) : NaN };
  }), [estado.ofertas, colores]);

  const oferta = estado.ofertas.find((o) => o.id === elegida) ?? estado.ofertas[0];
  const valida = problemas(oferta).length === 0;
  const tablaElegida = useMemo(() => (valida ? amortizar(oferta, estado.abonos) : null), [oferta, estado.abonos, valida]);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#${aEnlace(estado)}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch { /* sin permiso para el portapapeles */ }
  };

  return (
    <div className="app">
      <header className="cabecera">
        <a className="marca" href="./" onClick={(e) => { e.preventDefault(); const x = ejemplo(); setEstado(x); setElegida(x.ofertas[0].id); }}>
          <span className="marca__icono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 18 L9 11 L13 14 L20 5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <span>Tasa</span>
        </a>
        <div className="cabecera__acciones">
          <button type="button" className="boton" onClick={copiar}>{copiado ? 'Enlace copiado' : 'Copiar enlace'}</button>
        </div>
      </header>

      <main className="contenido">
        <section className="intro">
          <h1>Compara créditos por lo que de verdad cuestan.</h1>
          <p>
            Captura hasta tres ofertas, con las mismas condiciones que te dieron: monto, tasa, plazo, comisiones, seguro e IVA.
            Tasa calcula el pago, la tabla de amortización y el <abbr title="Costo Anual Total">CAT</abbr> con la metodología de Banxico. Así comparas parejo aunque una cobre apertura, otra seguro y otra pague por quincena.
          </p>
        </section>

        <div className={`ofertas ofertas--${estado.ofertas.length}`}>
          {estado.ofertas.map((o) => (
            <TarjetaOferta key={o.id} o={o} serie={colores.get(o.id)!} alCambiar={(c) => cambiar(o.id, c)} alQuitar={estado.ofertas.length > 1 ? () => quitar(o.id) : undefined} />
          ))}
          {estado.ofertas.length < MAX && (
            <button type="button" className="oferta oferta--nueva" onClick={agregar}>
              <span aria-hidden="true">+</span> Agregar otra oferta
            </button>
          )}
        </div>

        <Comparacion calculos={calculos} />
        <Grafica calculos={calculos} />

        <section className="bloque" aria-labelledby="detalle-titulo">
          <div className="bloque__cabecera">
            <h2 id="detalle-titulo">¿Y si abonas a capital?</h2>
            {estado.ofertas.length > 1 && (
              <div className="segmentos" role="group" aria-label="Oferta">
                {estado.ofertas.map((o) => (
                  <button key={o.id} type="button" className="segmento" aria-pressed={o.id === oferta.id} onClick={() => setElegida(o.id)}>
                    <span className={`muestra muestra--${colores.get(o.id)}`} aria-hidden="true" /> {o.nombre}
                  </button>
                ))}
              </div>
            )}
          </div>
          {valida ? (
            <>
              <Abonos o={oferta} abonos={estado.abonos} alCambiar={setAbonos} />
              <h3 className="subtitulo">Tabla de amortización de {oferta.nombre}</h3>
              <TablaPagos o={oferta} tabla={tablaElegida!} alDescargar={() => descargar(`tasa-${oferta.nombre.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.csv`, csvTabla(oferta, estado.abonos), 'text/csv;charset=utf-8')} />
            </>
          ) : <p className="vacio">Completa los datos de {oferta.nombre} para ver su tabla.</p>}
        </section>

        <section className="notas" aria-labelledby="notas-titulo">
          <h2 id="notas-titulo">Cómo se calcula</h2>
          <ul>
            <li><strong>Interés:</strong> la tasa anual entre el número de pagos del año (12 meses, 24 quincenas, 26 catorcenas o 52 semanas), sobre lo que todavía debes. Algunos bancos cuentan días exactos; la diferencia es de centavos.</li>
            <li><strong>Pagos iguales:</strong> capital, interés e IVA del interés suman lo mismo cada vez. <strong>Pagos que bajan:</strong> abonas el mismo capital y el interés se reduce con el saldo.</li>
            <li><strong>CAT:</strong> la tasa anual que iguala lo que recibes con todo lo que pagas, sin IVA, como lo pide la Circular 21/2009 de Banxico. Incluye intereses, comisiones y seguros obligatorios, y supone que pagas a tiempo y sin adelantar. Banxico publicó cambios a esta metodología (Circular 14/2026) que entran en vigor el 16 de noviembre de 2027.</li>
            <li>Es una herramienta para comparar, no una oferta. El CAT y la tabla que te dé el banco son los que valen; si no coinciden, pregunta por qué.</li>
            <li>Nada de lo que capturas sale de tu navegador. El enlace guarda las ofertas en la propia dirección, después del #, y esa parte no se le envía a ningún servidor.</li>
          </ul>
        </section>
      </main>

      <footer className="pie">
        <p>Tasa no envía tus datos: todo se calcula en este navegador. Es una estimación para comparar, no una oferta ni asesoría: <button type="button" className="enlace-descargo" onClick={abrirDescargo}>descargo de responsabilidad</button>. <a href="https://github.com/ChristianIvanDev/tasa" rel="noopener" target="_blank">Código en GitHub</a></p>
      </footer>
      <Aviso
        clave="tasa:descargo:v1"
        nombre="Tasa"
        fuenteOficial="la institución que te ofrece el crédito (su CAT, su contrato y su tabla de amortización), la Condusef o Banxico"
        especificos={[
          <><strong>El CAT y la tabla son estimaciones.</strong> Dependen de los datos que captures; la institución puede contar días exactos, redondear distinto o cobrar conceptos que aquí no aparecen.</>,
          <><strong>No es una oferta ni una recomendación</strong> de contratar un crédito en particular.</>,
        ]}
      />
    </div>
  );
}
