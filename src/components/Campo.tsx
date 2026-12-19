import { useEffect, useId, useState } from 'react';
import { leerNumero } from '../formato';

interface Props {
  etiqueta: string;
  valor: number;
  alCambiar: (n: number) => void;
  prefijo?: string;
  sufijo?: string;
  ayuda?: string;
  min?: number;
  decimales?: boolean;
}

/** Campo de número que deja escribir «150,000» o «21.5» sin pelearse con el cursor. */
export function Numero({ etiqueta, valor, alCambiar, prefijo, sufijo, ayuda, min = 0, decimales = true }: Props) {
  const id = useId();
  const [texto, setTexto] = useState(() => (Number.isFinite(valor) ? String(valor) : ''));
  useEffect(() => {
    if (leerNumero(texto) !== valor && Number.isFinite(valor)) setTexto(String(valor));
    // Solo cuando cambia el valor desde fuera (por ejemplo, al abrir un enlace)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
  const n = leerNumero(texto);
  const mal = texto !== '' && (!Number.isFinite(n) || n < min);
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className={`entrada${mal ? ' entrada--mal' : ''}`}>
        {prefijo && <span className="entrada__adorno" aria-hidden="true">{prefijo}</span>}
        <input
          id={id}
          inputMode={decimales ? 'decimal' : 'numeric'}
          value={texto}
          aria-invalid={mal || undefined}
          aria-describedby={ayuda ? `${id}-ayuda` : undefined}
          onChange={(e) => {
            setTexto(e.target.value);
            const x = leerNumero(e.target.value);
            alCambiar(e.target.value === '' ? 0 : x);
          }}
          onBlur={() => { if (Number.isFinite(n)) setTexto(String(n)); }}
        />
        {sufijo && <span className="entrada__adorno" aria-hidden="true">{sufijo}</span>}
      </div>
      {ayuda && <p className="campo__ayuda" id={`${id}-ayuda`}>{ayuda}</p>}
    </div>
  );
}
