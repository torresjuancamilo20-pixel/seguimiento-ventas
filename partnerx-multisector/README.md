# Partner X Multisector · prototipo navegable

Demostración conceptual de producto de FACTECH: cinco espacios de Partner X (Sports, Beauty & Health, Restaurants, Digital Business y Constructoras) sobre un mismo núcleo comercial, operativo, administrativo y de IA (Pedro).

> Todo es ficticio: empresas, clientes, teléfonos y cifras. No se envían mensajes, no se realizan cobros y no hay conexiones a servicios de producción.

## Rutas

| Espacio | Ruta |
| --- | --- |
| Selector de industrias | `/partnerx/#/` |
| Partner X Sports | `/partnerx/#/demo/sports/inicio` |
| Partner X Beauty & Health | `/partnerx/#/demo/beauty-health/inicio` |
| Partner X Restaurants | `/partnerx/#/demo/restaurants/inicio` |
| Partner X Digital Business | `/partnerx/#/demo/digital-business/inicio` |
| Partner X Constructoras | `/partnerx/#/demo/construction/inicio` |

## Desarrollo

```bash
npm install
npm run dev        # servidor local
npm run build      # typecheck + build a ../partnerx (servido como /partnerx/)
```

Stack: React 18 + TypeScript (estricto), Vite, React Router (HashRouter), Zustand, Recharts, lucide-react, Inter (fallback de Neue Montreal).

## Arquitectura

- `src/core/seed.ts`: generador determinista de datos (semilla por industria y fecha). Reservas, citas, pedidos, ventas, ingresos, gastos y comisiones salen de los mismos registros.
- `src/core/store.ts`: estado global. Sólo se persiste en `localStorage` el registro de acciones del usuario; al cargar se regenera el conjunto y se reaplican las acciones. Cada acción escribe en la auditoría.
- `src/core/metrics.ts`: todos los indicadores se calculan desde los registros (rango, período anterior y sucursal), con su definición visible en el tooltip del indicador.
- `src/industries/*.ts`: configuración por industria (menú, recursos, catálogo, roles, pipeline, integraciones, Pedro, guiones de demostración).
- `src/pages/*`: pantallas reutilizadas por las cinco industrias.

## Entregables

- `docs/mockups/`: cuatro mockups 16:9 (3840×2160), uno por industria.
- `docs/capturas/`: 33 capturas individuales (3840×2160).
- `docs/MATRIZ.md`: matriz de funcionalidades actuales, nuevas, integraciones pendientes y desarrollos para producción, más la revisión de calidad.
- `docs/LOGOS.md`: instrucciones para cambiar los logos provisionales por los originales.

## Ajustes de revisión (colores v2)
- **Colores.** La v1 conserva su estructura (menú lateral con grupos, Inicio original), pero usa la paleta de la v2: fondo crema, tarjetas blancas, primer indicador en negro, acentos amarillos y lavanda, y botones negros tipo píldora. El logo blanco de FACTECH va sobre una píldora negra.
- **Panel comercial.**
  - Se quitaron «Rendimiento por ejecutivo / colaborador / profesional», «Ingresos por tipo de espacio» y «Clientes con más compras».
  - «Rendimiento por canal» muestra el logo de cada red: WhatsApp, Instagram, Meta, Google. Son íconos de marca de *simple-icons*, en sus colores oficiales.
- **Embudo comercial.** Se corrigió el desborde: los porcentajes se salían del panel en pantallas de 1280–1440 px.
- **Panel operacional.**
  - Se quitó «Recomendaciones de Pedro».
  - «Clientes más recurrentes» muestra número de compras y dinero, con un selector para ordenar por compras o por dinero.
- **v2.** Recibió los mismos cambios en el panel comercial y el operacional.

### Pedro recomienda (hero)
- "Pedro recomienda" va al final de Inicio como un hero oscuro (menú superior, título grande detrás del robot, línea, pestañas, botón de acción, miniatura, dos tarjetas de cifras y fila "Pedro analiza"). Las cifras salen de los datos de la demo.
- El robot (`public/img/pedro-bot.webp`) es un render 3D ilustrativo generado con IA, original; puede reemplazarse por el personaje oficial de Pedro.
- El hero muestra la nota "Demostración conceptual · recomendaciones simuladas con datos de la demo · Pedro: render ilustrativo".

### Bandeja de WhatsApp
- Conversaciones se rediseñó con el estilo de la bandeja de Partner X: lista con filtros, buscador, etapa, responsable y no leídos; chat con fondo tipo WhatsApp, ventana de 24 h (abierta con tiempo restante o cerrada con "Enviar plantilla"); barra "Pedro activo/apagado"; ficha lateral (etapa, lo que sabe la IA, quién atiende, última cita, acciones, etiquetas) y menú de opciones.
- Nombres y teléfonos son ficticios. Enviar, llamar, adjuntar, reasignar y etiquetar están simulados: la demo no envía nada real.

### Modo día / modo noche
- En la barra superior (v1 y v2) hay un selector Día / Noche. Día es el estilo actual de Partner X; Noche recupera la paleta de la primera versión (naranja FACTECH sobre negro), incluidas las gráficas.
- La preferencia se guarda en el navegador (`px-theme`). Los estilos del modo noche están en `src/styles/night.css` y se activan con la clase `night` en `<html>`.

### Partner X Constructoras
- Nueva industria: «Constructora Horizonte Andino · Demo» (empresa ficticia), con dos proyectos (Reserva del Río, Neiva; Mirador del Valle, Pitalito).
- Embudo: Nuevo lead → Contactado → Calificado → Visita agendada → Visita realizada → Seguimiento → Separación → Promesa firmada.
- Visitas a sala de ventas por asesor, inventario de inmuebles con precio publicado y valor de separación, separaciones y comisiones por asesor e inmobiliaria aliada.
- El ingreso que registra la demo es la separación, no el valor total del inmueble. Pedro no promete valorización, rentabilidad ni aprobación de crédito o subsidio.
- Integraciones propuestas (no existentes): portales inmobiliarios, fiduciaria y ERP de inventario.
