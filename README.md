<img src="public/favicon.svg" width="72" height="72" alt="">

# Tasa

**Compara créditos por lo que de verdad cuestan.** Capturas hasta tres ofertas tal como te las dieron (monto, tasa, plazo, comisiones, seguro e IVA) y Tasa calcula para cada una:
- el pago;
- la tabla de amortización;
- el **CAT con la metodología de Banxico**.

Así comparas parejo aunque una cobre apertura, otra seguro y otra se pague por quincena. También ves cuánto te ahorras si abonas a capital.

🔗 **Pruébalo:** https://christianivandev.github.io/tasa/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/comparacion-oscuro.png">
  <img alt="La comparación de tres ofertas por el mismo préstamo de 150,000: el crédito de nómina tiene el menor CAT (22.4 %), los menores intereses y el menor total pagado, frente al banco (27.5 %) y la financiera en línea (31.8 %)" src="docs/comparacion-claro.png">
</picture>

## Qué hace

- **Hasta tres ofertas lado a lado.** Cada una tiene su monto, tasa anual y plazo, y paga cada mes, quincena, catorcena o semana.
  - Comisión por apertura, que se paga al firmar o se suma al crédito.
  - Comisión y seguro obligatorio en cada pago.
  - IVA sobre intereses y comisiones, o sin IVA como en los hipotecarios.
  - Pagos todos iguales o que bajan con el tiempo.
- **La comparación:** CAT, pago, plazo, lo que recibes al firmar, intereses, comisiones, seguros, IVA, el total que pagas y cuánto cuesta cada $100 prestados. En el CAT, los intereses, el total y el costo por cada $100 marca la menor con texto, no solo con color.
- **Una gráfica de lo que llevas pagado** (o de lo que debes) con el tiempo. Al pasar el cursor, o recorrerla con las flechas del teclado, muestra cuánto va cada oferta.
- **Abonos a capital:** un extra en cada pago o abonos sueltos, como el aguinaldo. Eliges si acabas antes o pagas menos, y Tasa te dice cuánto interés te ahorras y cuántos pagos te quitas.
- **La tabla de amortización** completa, con descarga en CSV para Excel.
- **Enlace para compartir:** las ofertas viajan en el propio enlace, después del `#`, así que puedes guardarlo o mandarlo sin cuentas ni servidor.
- Modo claro y oscuro, y funciona en el celular.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/grafica-oscuro.png">
  <img alt="La gráfica de lo pagado en tres años por las tres ofertas, con el cursor a 1 año y 8 meses mostrando cuánto lleva pagado cada una" src="docs/grafica-claro.png">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/abonos-oscuro.png">
  <img alt="Un abono de 10,000 después del pago 12: te ahorras 5,245.39 de intereses y terminas dos meses antes" src="docs/abonos-claro.png">
</picture>

## Cómo calcula

- **Interés de cada periodo:** la tasa anual entre los pagos del año (12, 24, 26 o 52), sobre lo que todavía debes. Algunos bancos cuentan los días exactos de cada periodo; la diferencia es de centavos.
- **Pagos iguales (sistema francés):** el pago se calcula con la tasa más el IVA del interés, así que capital, interés e IVA suman lo mismo cada vez. **Pagos que bajan (sistema alemán):** el mismo capital en cada pago.
- **CAT:** es la tasa anual *i* que cumple Σ Aⱼ/(1+*i*)^tⱼ = Σ Bₖ/(1+*i*)^sₖ, como lo establece la Circular 21/2009 de Banxico.
  - Cuenta lo que recibes y todo lo que pagas: capital, intereses, comisiones y seguros obligatorios.
  - **No incluye el IVA.**
  - Los periodos son uniformes: 12 meses, 24 quincenas, 26 catorcenas o 52 semanas por año.
  - Supone que pagas a tiempo y sin adelantar, por eso los abonos no lo cambian.
  - Se redondea a un decimal.
  - Banxico publicó cambios a esta metodología (Circular 14/2026) que entran en vigor el 16 de noviembre de 2027.
- Es una herramienta para comparar, no una oferta. El CAT y la tabla que te dé la institución son los que valen.

## Descargo de responsabilidad

Tasa es una herramienta informativa para comparar; no es una oferta, una recomendación ni asesoría financiera. El CAT y la tabla son estimaciones que pueden no coincidir con los de la institución. Confirma siempre con el contrato, el CAT y la tabla que te entreguen. Se usa bajo tu responsabilidad, tal cual y sin garantía. La página pide aceptar este aviso antes de usarla.

## Privacidad

- Todo se calcula en tu navegador. No hay cuentas, cookies, analítica ni servidor propio. Lo único que se guarda, en tu propio navegador, es la fecha en que aceptaste el descargo de responsabilidad, para no volver a pedírtelo.
- Lo que capturas solo vive en la dirección de la página, después del `#`. Esa parte nunca se le envía a ningún servidor, ni siquiera a GitHub Pages.
- Las fuentes se sirven desde el mismo sitio, así que ninguna visita se le avisa a un tercero.
- La versión publicada trae una política de seguridad del contenido: solo corre el código de la propia página y solo se conecta a ella misma.

## Cómo está hecho

- **React y TypeScript**, con **Vite**, sin más dependencias. La gráfica es SVG hecho a mano.
- **`src/core/credito.ts`:** la tabla de amortización, el CAT (despejado por bisección) y los abonos.
- **`src/core/enlace.ts`:** guarda las ofertas en el enlace, lee los enlaces sin confiar en lo que traen y arma el CSV.
- Los colores de las tres ofertas pasaron un verificador de paletas para daltonismo, en modo claro y oscuro.

**Pruebas (Vitest):** 19. Revisan:
- la cuota de un caso conocido;
- los pagos que bajan;
- el IVA dentro del pago fijo;
- la apertura financiada o pagada al firmar;
- que el CAT sin comisiones sea la tasa efectiva y que el IVA no lo cambie;
- que la ecuación de Banxico se cumpla con apertura y seguro;
- las periodicidades;
- los abonos que reducen plazo o pago, incluido uno mayor que el saldo;
- que un enlace dañado o con valores raros no rompa nada;
- el CSV.

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
npm run capturas    # capturas del README, con npm run dev corriendo
```

---

Hecho por [Christian Ivan Espinoza Gaytan](https://github.com/ChristianIvanDev). Licencia MIT.
