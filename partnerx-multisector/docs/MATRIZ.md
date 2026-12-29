# Partner X Multisector: matriz de funcionalidades y revisión de calidad

Documento de trabajo de FACTECH. El prototipo es una **demostración conceptual con datos ficticios**: no debe presentarse como una plataforma operativa para estos sectores.

Convenciones:
- **Actual**: aparece en el material de Partner X / Nexus compartido (dashboard, WhatsApp, Pedro, seguimientos). Producto debe validarlo antes de usarlo en material comercial.
- **Nueva (prototipo)**: funciona en el prototipo con datos simulados. No existe hoy en producción.
- **Integración pendiente**: depende de un tercero (API, permisos, acuerdo). No existe ni está certificada.
- **Desarrollo para producción**: trabajo de ingeniería necesario para pasar del prototipo a producto real.

## 1. Núcleo común

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Gestión de leads y contactos | Actual | Ficha del cliente con canal, etapa, responsable y etiquetas. |
| Tablero comercial (Kanban) | Actual | En el prototipo las etapas se editan desde Configuración y cada movimiento va a la auditoría. |
| WhatsApp Business API | Actual | Canal activo hoy. En el prototipo no se envía ningún mensaje. |
| Pedro, agente de IA en WhatsApp | Actual | Las acciones de Pedro quedan registradas en el CRM. |
| Seguimientos automáticos 24 h / 3 días / 7 días / 1 mes | Actual | Se muestran como reglas en el panel de Digital Business. |
| Agendamientos, ventas, productos, Mi dinero | Actual | Base del espacio Digital Business. |
| Ficha unificada con línea de tiempo | Nueva (prototipo) | Operaciones, pagos, conversaciones y notas en un solo historial. |
| Detección de duplicados por teléfono | Nueva (prototipo) | Al crear un cliente. |
| Consentimiento y bajas de suscripción | Nueva (prototipo) | Las campañas excluyen a quien no aceptó mensajes comerciales. |
| Selector de empresa y sucursal | Nueva (prototipo) | Todos los indicadores respetan la sucursal elegida. |
| Filtros de fecha y comparación de períodos | Nueva (prototipo) | Hoy, ayer, 7 días, 30 días, mes actual, mes anterior y rango personalizado. |
| Definición visible de cada indicador | Nueva (prototipo) | Tooltip en cada KPI con su fórmula. |
| Roles y permisos por módulo (ver, crear, editar, aprobar, exportar, eliminar) | Nueva (prototipo) | Selector «Ver la demo como» para probar cada rol. |
| Módulos activables por empresa | Nueva (prototipo) | Comisiones, reservas, agendamientos, domicilios, fidelización, campañas, gastos, pasarelas, sucursales, Pedro, integraciones, reportes. |
| Búsqueda global (Ctrl K) y notificaciones | Nueva (prototipo) | Notificaciones derivadas de los registros (pagos en verificación, pedidos demorados, etc.). |
| Auditoría de cambios | Nueva (prototipo) | Toda acción del usuario genera una entrada. |

## 2. Pedro

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Atención y registro de acciones en el CRM | Actual | |
| Centro de control: resultados atribuidos, transferencias, tiempo de respuesta, créditos IA | Nueva (prototipo) | Las métricas de conversación se calculan sobre la muestra de conversaciones cargada. |
| Configuración: conocimiento, FAQ, promociones, horario, métodos de pago, tono, reglas, cancelación, transferencia | Nueva (prototipo) | Pedro sólo comunica promociones guardadas por la empresa. |
| Activar o pausar a Pedro | Nueva (prototipo) | |
| Recomendaciones (franja de baja demanda, pico, reactivación) | Nueva (prototipo) | Calculadas desde los datos de la demo y marcadas como simulación. |
| Límites en salud | Nueva (prototipo) | No diagnostica, no prescribe y no reemplaza al profesional; las preguntas clínicas se transfieren. No se guardan historias clínicas en el CRM. |
| Comprobantes de transferencia | Nueva (prototipo) | Un comprobante deja el pago en «pendiente de verificación» hasta conciliación, confirmación de pasarela o aprobación autorizada. |

## 3. Por industria

| Industria | Funcionalidad | Estado |
| --- | --- | --- |
| Sports | Calendario por cancha (día, semana, mes) con control de choques | Nueva (prototipo) |
| Sports | Ocupación, mapa de calor por franja, ranking de canchas, pérdida potencial | Nueva (prototipo) |
| Sports | Canchas y tarifas | Nueva (prototipo) |
| Sports | Integración con EasyPadel | Integración pendiente: **propuesta**, sin integración certificada, sujeta a API, permisos y validación técnica |
| Beauty & Health | Agenda por profesional, servicio y recurso físico (cabina o consultorio) sin choques | Nueva (prototipo) |
| Beauty & Health | Anticipos por servicio, inasistencias, próxima visita recomendada | Nueva (prototipo) |
| Beauty & Health | Comisión por profesional con excepción por servicio | Nueva (prototipo) |
| Restaurants | Pedidos de salón, domicilio y recoger | Nueva (prototipo) |
| Restaurants | Panel de cocina (KDS) con prioridades, demoras y pantalla completa | Nueva (prototipo) |
| Restaurants | Domicilios con repartidores, incidencias y bloqueo de entrega sin pago confirmado | Nueva (prototipo) |
| Restaurants | Reservas de mesa y estado de mesas | Nueva (prototipo) |
| Restaurants | Carta digital con disponibilidad, opciones y enlace para compartir (dominio de ejemplo) | Nueva (prototipo) |
| Digital Business | Home, Contactos, Tablero, WhatsApp, Agendamientos, Ventas, Productos, Mi dinero | Actual (reorganizado) |
| Digital Business | Rendimiento por ejecutivo, leads sin seguimiento, pagos por recuperar | Nueva (prototipo) |

Las funcionalidades propias de Nexus (becas, depósitos, trading) **no** se incluyen como requisitos universales.

## 4. Administración

| Funcionalidad | Estado | Notas |
| --- | --- | --- |
| Dashboard financiero (ingresos, cobrado, gastos, comisiones, cuentas por cobrar y por pagar, flujo de caja) | Nueva (prototipo) | |
| Resultado operativo estimado | Nueva (prototipo) | Se aclara que **no es utilidad neta contable**. |
| Registro de ingresos: pagos parciales, anticipos, devoluciones, anulaciones, conciliación | Nueva (prototipo) | Anular o devolver un ingreso anula sus comisiones no pagadas. |
| Registro de gastos con categorías y soporte | Nueva (prototipo) | El adjunto es simulado. |
| Motor de comisiones: reglas por alcance, porcentaje o valor fijo, versión, simulador | Nueva (prototipo) | Ejemplo: $100.000 × 10 % = $10.000. Cada comisión guarda copia de la regla vigente. |
| Estados pendiente / aprobada / pagada / anulada con liquidación por lotes | Nueva (prototipo) | |
| Desactivar comisiones por completo | Nueva (prototipo) | Los ingresos nuevos dejan de generar comisiones; se conserva el historial. |
| Colaboradores, roles personalizados y matriz de permisos | Nueva (prototipo) | |
| Reportes exportables (CSV compatible con Excel) | Nueva (prototipo) | Respetan período y sucursal. |

## 5. Integraciones

| Integración | Estado |
| --- | --- |
| WhatsApp Business API | Actual |
| Google Calendar | Integración pendiente: requiere desarrollo y autorización OAuth |
| Pasarela de pagos | Integración pendiente: proveedor por definir |
| Facturación electrónica | Integración pendiente: depende del proveedor tecnológico del cliente |
| Meta Ads (leads) | Integración pendiente |
| API y webhooks de Partner X | Desarrollo para producción |
| EasyPadel y otro software de reservas | Integración pendiente: propuesta, sin certificación |

En el prototipo no hay endpoints, credenciales ni acuerdos comerciales. Conectar o desconectar sólo cambia un estado simulado.

## 6. Desarrollos necesarios para producción

1. Backend multiempresa con base de datos, aislamiento por empresa y sucursal, y permisos validados en el servidor (en el prototipo sólo se aplican en la interfaz).
2. Autenticación, sesiones y gestión de usuarios reales.
3. Motor de reservas y agenda con bloqueo de concurrencia (dos personas reservando el mismo espacio al mismo tiempo).
4. Conexión de Pedro a la agenda, catálogo, pedidos y reglas reales, con registro de cada acción y límites por industria.
5. Conciliación de pagos con banco o pasarela; flujo de aprobación de caja.
6. Motor de comisiones en el servidor, con versionado de reglas y cierre de liquidaciones.
7. Campañas con plantillas aprobadas por WhatsApp, gestión de bajas y límites de envío.
8. Adaptadores de integración con cola de eventos, reintentos y registro de errores.
9. Exportación a Excel nativo (.xlsx) y reportes programados.
10. KDS en tiempo real (WebSocket) y aplicación para repartidores.
11. Carga real de soportes y fotografías de productos.
12. Pruebas automatizadas, monitoreo, copias de seguridad y política de tratamiento de datos (Ley 1581 de 2012).

## 7. Pendientes de marca y negocio

- Logos originales IMG_7473 a IMG_7476 (referencias IMG_7469 a IMG_7472): **no se recibieron**. Se usan provisionalmente los logos blancos de material existente. Ver `docs/LOGOS.md`.
- Tipografía Neue Montreal: no hay licencia en el repositorio; se usa Inter.
- Precios de planes, créditos IA incluidos y condiciones comerciales: los créditos que aparecen son de la demo y no son una oferta.

## 8. Revisión de calidad

Ejecutada con Playwright (Chromium) sobre el build de producción.

| Verificación | Resultado |
| --- | --- |
| `tsc -b` en modo estricto | Sin errores |
| `vite build` | Correcto (aviso de tamaño del bundle > 500 kB; se puede dividir por rutas) |
| 57 pantallas de las 4 industrias + 7 pestañas de administración a 1920×1080 | Sin errores de consola ni desbordes horizontales |
| Las mismas pantallas a 390×844 (móvil) | Se corrigió un desborde de la barra superior; en móvil se ocultan los estados y el atajo de búsqueda |
| Coherencia de cifras | Ocupación, ingresos y operaciones coinciden entre Inicio, panel comercial, operacional y administración porque salen de los mismos registros |
| Estado de la operación vs. cocina | Unificado: los dos usan los mismos umbrales de demora |
| Comprobantes de transferencia | Quedan en «en verificación»; no se marcan como pagados |
| Comisiones | Snapshot de regla por comisión; editar una regla crea nueva versión; desactivar el módulo detiene la generación |
| Campañas | Respetan el consentimiento; resultados de entrega (96 %) y respuesta (24 %) son supuestos y están rotulados |
| Identificación como demo | Franja «Demostración conceptual de producto» en todas las pantallas y en los mockups |
| Datos personales | Todos los nombres, teléfonos y empresas son ficticios |

Limitaciones conocidas del prototipo:
- Las fechas se generan relativas al día en que se abre la demo; las vistas en vivo (cocina, domicilios) dependen de la hora local.
- Los cambios se guardan sólo en el navegador; «Restablecer demo» vuelve a los datos iniciales.
- Los campos personalizados de Configuración son una vista previa y no se guardan.
