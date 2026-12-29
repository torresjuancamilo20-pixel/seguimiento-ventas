# Partner X multisector · v2 (estilo Partner X)

Versión 2 del prototipo, con el estilo visual de la plataforma Partner X actual. La v1 (`partnerx-multisector/`, publicada en `/partnerx/`) no se modificó.

- Código: `partnerx-multisector-v2/` → compila a `partnerx-v2/` y se publica en `/partnerx-v2/`.
- Industrias: Sports, Beauty & Health, Restaurants, Digital Business y Constructoras (`/partnerx-v2/#/demo/construction/inicio`).
- Mismo núcleo, datos ficticios y reglas que la v1: CRM, Pedro, administración con motor de comisiones, BI e integraciones propuestas.

## Qué cambia frente a la v1
- **Tema claro.** Fondo crema con brillo amarillo, tarjetas blancas, tarjeta negra destacada, acentos amarillos y números grandes en peso ligero.
- **Navegación.** Riel lateral de íconos con la opción activa en lavanda.
- **Encabezado y búsqueda.** El encabezado sigue el formato «Partner X · producto · empresa», con selector de empresa y sucursal, píldoras de estado y menú de usuario. El buscador central muestra ⌘K. El selector «Ver la demo como» (rol) y «Restablecer demo» pasaron al menú de usuario.
- **Inicio organizado como Partner X.**
  - Saludo con «Último registro» (píldora negra) y «Último ingreso» (amarilla).
  - Cifras del mes: leads, operaciones y clientes con compra.
  - Fila de tres tarjetas: Ingresos (negra), Operaciones y «Hoy».
  - Ranking del equipo en podio y ranking de canales en barras.
  - Banner amarillo de agendamientos o pedidos de hoy, con «Ver más».
  - Al final, el análisis del período.
- **Módulos agregados con el mismo estilo.** Administración, comisiones, KDS, campañas, Pedro, agenda, tablero, clientes y WhatsApp usan:
  - tarjetas de estadística con la primera en negro y las demás con acentos pastel;
  - pestañas tipo píldora;
  - columnas del tablero y del KDS con borde de color;
  - chat estilo WhatsApp.
- **Origen de las cifras.** Todas salen de los registros de la demo; no hay números fijos inventados.

## Logo
Hay un espacio reservado para el logo oficial de Partner X: el cuadro negro de la barra lateral. Mientras no se reciba el archivo original, ese espacio usa el ícono de FACTECH sin redibujar ni recolorear. Para reemplazarlo, pon el archivo oficial en `public/brand/` y cambia la constante `ICON` en `src/layout/Shell.tsx`.

## Entregables
- `docs/mockups/`: cuatro mockups 16:9 (3840×2160), identificados como propuesta de producto.
- `docs/capturas/`: 33 capturas por industria (3840×2160).

## Desarrollo
```
npm install
npm run dev     # o: npm run build && npx vite preview
```

QA con Playwright: 57 rutas y 7 pestañas de administración, en 1920×1080 y 390×844, sin errores de consola ni desbordes horizontales.
