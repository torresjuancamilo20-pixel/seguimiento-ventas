# Partner X Multisector · prototipo navegable

Demostración conceptual de producto de FACTECH: cuatro espacios de Partner X (Sports, Beauty & Health, Restaurants y Digital Business) sobre un mismo núcleo comercial, operativo, administrativo y de IA (Pedro).

> Todo es ficticio: empresas, clientes, teléfonos y cifras. No se envían mensajes, no se realizan cobros y no hay conexiones a servicios de producción.

## Rutas

| Espacio | Ruta |
| --- | --- |
| Selector de industrias | `/partnerx/#/` |
| Partner X Sports | `/partnerx/#/demo/sports/inicio` |
| Partner X Beauty & Health | `/partnerx/#/demo/beauty-health/inicio` |
| Partner X Restaurants | `/partnerx/#/demo/restaurants/inicio` |
| Partner X Digital Business | `/partnerx/#/demo/digital-business/inicio` |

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
- `src/pages/*`: pantallas reutilizadas por las cuatro industrias.

## Entregables

- `docs/mockups/`: cuatro mockups 16:9 (3840×2160), uno por industria.
- `docs/capturas/`: 33 capturas individuales (3840×2160).
- `docs/MATRIZ.md`: matriz de funcionalidades actuales, nuevas, integraciones pendientes y desarrollos para producción, más la revisión de calidad.
- `docs/LOGOS.md`: instrucciones para cambiar los logos provisionales por los originales.
