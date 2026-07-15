# Bitácora técnica de Welderstone

## Regla de trabajo

El proyecto se mejora por fases. No se agregan módulos de negocio nuevos: primero se corrige, protege y simplifica lo que el sistema ya utiliza. Cada fase debe terminar con comprobaciones proporcionales al riesgo y un commit independiente.

## Modelo mental del sistema

Welderstone es un e-commerce y panel administrativo para artículos fabricados. El precio comercial nace de los materiales y cantidades que componen cada artículo; después ese producto atraviesa el catálogo, la tienda, el carrito y uno de dos flujos comerciales: cotización o compra.

Flujo principal:

1. El administrador registra y actualiza materiales con sus precios.
2. Los artículos relacionan materiales y cantidades; el servicio central de precios calcula su costo desde la base de datos.
3. La tienda consulta los artículos publicables y los muestra con paginación, filtros y búsqueda.
4. El carrito pertenece a un usuario autenticado y conserva referencias a productos, no copias confiables del precio.
5. Una compra recalcula importes en el servidor, pasa por Mercado Pago y genera seguimiento de envío.
6. Una cotización también recalcula precios en el servidor, se guarda en historial y puede producir PDF y notificación por WhatsApp.
7. El panel de facturación usa FacturAPI para administrar clientes y productos fiscales, emitir facturas, operar recibos y generar retenciones.
8. Los roles determinan qué paneles puede usar cada cuenta; `admin` y `contador` son los roles autorizados para FacturAPI.

Conexiones externas importantes:

- MongoDB Atlas: usuarios, materiales, productos, carrito, cotizaciones, compras y envíos.
- Mercado Pago: cobro de compras.
- AWS S3: archivos e imágenes del catálogo.
- WhatsApp/Twilio y correo: notificaciones.
- FacturAPI: clientes fiscales, productos, CFDI, recibos y retenciones.

Las credenciales viven únicamente en variables de entorno y nunca deben anotarse en esta bitácora.

## Fases terminadas

| Fase | Resultado | Commit |
| --- | --- | --- |
| 0 | Secretos trasladados a `.env`, cierre inicial de `/Roles` y PDFs de clientes fuera de Git | `2e87305` |
| 1 | Middleware común de autenticación/roles y servicio único de precios | `d0b38c3` |
| 2 | Carrito asociado correctamente al usuario, precios recalculados y rutas protegidas | `3a4697f` |
| 3 | Materiales y artículos: validaciones, controladores consolidados y código legado retirado | `56cd5be` |
| 4 | Cotizaciones: precios desde BD, WhatsApp no fatal, filtros unificados y PDF al vuelo | `bf8dd69` |
| 5 | Compras, Mercado Pago y envíos protegidos y consistentes | `6a5d2cd` |
| Hotfix | Resolución DNS configurable para MongoDB Atlas y arranque solo después de conectar | `e6cb1eb` |
| 6 | Tienda: consulta común, paginación real, filtros/búsqueda coherentes e índices | `502a688` |
| 7 | Usuarios, roles y flujos existentes de FacturAPI protegidos, validados y consolidados | `f210c5d` |
| 8 | Estabilidad, rutas exactas, S3 v3, limpieza de dependencias y pruebas repetibles | Este commit |

## Fase 7 — Usuarios, roles y FacturAPI

Fecha: 2026-07-15.

### Problemas encontrados

- El panel enviaba `googleId` para modificar roles. Las cuentas locales, Microsoft o Facebook no podían actualizarse correctamente.
- El panel de usuarios, sus filtros y casi todas las rutas de FacturAPI estaban abiertos sin middleware de rol.
- Borrados y cancelaciones se ejecutaban con GET o con `app.use`, por lo que podían dispararse al visitar un enlace.
- Los productos fiscales enviaban precios y tasas como texto; `tax_included` también era texto y las retenciones se forzaban siempre a `true`.
- La edición de productos enviaba campos superiores `tax_rate` y `tax_base` que no corresponden al producto de FacturAPI.
- La vista previa de factura tenía una ruta y un botón, pero el controlador no respondía.
- La cancelación siempre anunciaba éxito definitivo, aunque FacturAPI podía devolver `pending` o `verifying`; el motivo `01` no solicitaba factura sustituta.
- Al facturar un recibo se enviaba `uso` en vez de `use`, y el bloque de error mostraba falsamente un mensaje de éxito.
- Los recibos copiaban un producto sin su configuración fiscal completa, con riesgo de aplicar impuestos distintos.
- Las retenciones usaban variables globales de bucle y enviaban importes como cadenas; además omitían totales presentes en el formulario.
- Había controles de retenciones apuntando a `/` sin una operación implementada y una ruta antigua de facturación que escribía `factura.zip` en el servidor.

### Correcciones aplicadas

- Los roles ahora se asignan mediante el `_id` real de MongoDB y solo aceptan el catálogo de roles conocido.
- Passport refresca el rol desde MongoDB al deserializar la sesión, por lo que un cambio de permisos también afecta a usuarios que ya estaban conectados.
- Solo `admin` accede al panel/filtros de usuarios y cambia roles.
- Solo `admin` y `contador` acceden a clientes, productos, facturas, recibos, retenciones, organizaciones y ventanas auxiliares de FacturAPI.
- Borrar clientes/productos y cancelar recibos ahora requiere POST.
- Se centralizaron validación, conversión de números/booleanos, alertas y transmisión de archivos de FacturAPI.
- Clientes, productos, facturas, recibos y retenciones manejan errores sin dejar promesas asíncronas sin responder.
- Crear/editar producto conserva tipos correctos, impuestos y retenciones elegidas; se eliminaron campos de base que no pertenecen al catálogo del producto.
- “Impuestos incluidos” ya no oculta la configuración fiscal: solo define cómo interpretar el precio.
- Facturas y búsquedas cargan catálogos en paralelo; la búsqueda conserva la respuesta paginada y obtiene detalles concurrentemente.
- La vista previa transmite el PDF en modo `inline`; la descarga usa `attachment`.
- El motivo de cancelación `01` exige `substitution`; el mensaje distingue cancelación terminada de solicitud pendiente.
- Los recibos copian todos los datos fiscales relevantes del producto y usan cantidades/folios numéricos.
- Las retenciones usan el ID del cliente admitido por la API, importes numéricos y periodos validados.
- Se retiraron la ruta antigua `/FacturApiPost` y los controles de retenciones que no tenían backend real.

La forma de cancelación se contrastó con la documentación oficial de FacturAPI: <https://docs.facturapi.io/docs/guides/invoices/cancelaciones/>. Los contratos de productos, recibos y retenciones se contrastaron con <https://docs.facturapi.io/api/>.

### Verificación

- `node --check`: 115 archivos JavaScript del proyecto correctos.
- Compilación EJS: 10 plantillas modificadas correctas.
- Render EJS con datos simulados: 8 vistas completas correctas.
- Pruebas de payloads/controladores con dobles: 36 aserciones correctas y cero llamadas reales a FacturAPI.
- Revalidación final con mocks/runtime: 29 aserciones correctas y 8 de 8 vistas renderizadas, sin llamadas reales a FacturAPI.
- Smoke HTTP en puerto temporal: 12 de 12 rutas sensibles sin sesión redirigieron antes de llegar a FacturAPI.
- `git diff --check`: correcto.

### Deuda observada, fuera de esta fase

- La configuración de ESLint (`standard`) contradice el estilo histórico del repositorio (cuatro espacios y punto y coma). Debe resolverse como una decisión global, no mediante un autoformateo parcial.
- El aviso de AWS SDK v2 es de mantenimiento/deprecación; migrar a v3 requiere una fase separada para no mezclar cambios de integración.
- No se emitió, canceló ni envió ningún CFDI real durante las pruebas de esta fase.

## Fase 8 — Estabilización, dependencias y pruebas

Fecha: 2026-07-15.

### Problemas encontrados

- `app.js` conectaba a MongoDB y abría el puerto con solo importarlo, lo que impedía probar la aplicación de forma aislada y no permitía un cierre ordenado.
- Express 4 no capturaba los rechazos de numerosos controladores `async`; una excepción podía dejar la solicitud sin respuesta.
- La página de ruta inexistente devolvía HTTP 200 en vez de 404.
- Las rutas antiguas `/whatsapp`, `/notificar` y `/Email` no respondían correctamente; la última desactivaba globalmente la validación TLS y usaba datos de prueba fijos.
- Los callbacks de Facebook y Microsoft tenían URLs inválidas o incompletas, y los tres proveedores duplicaban una actualización social sin manejo de errores.
- Materiales, artículos, carrusel y PDFs seguían usando AWS SDK v2, ya fuera de soporte.
- Borrados y varias operaciones internas continuaban registrados con `app.use`, aceptando métodos HTTP no previstos; varias escrituras de materiales y artículos dependían únicamente de ocultar botones en la vista.
- El historial, detalle, popup y descarga de cotizaciones consultaban cotizaciones de otros usuarios y después intentaban ocultarlas en EJS.
- Había un script de migración desconectado con una URI autenticada de MongoDB, además de credenciales antiguas en comentarios y archivos de prueba sin referencias.
- El proyecto tenía 27 dependencias directas sin uso. El árbol de producción sumaba 655 paquetes y `npm audit` reportaba 74 vulnerabilidades.
- `npm test` era un comando de relleno que siempre fallaba; no existía una verificación repetible de JavaScript, EJS o rutas.

### Correcciones aplicadas

- La aplicación ahora exporta `app`, `iniciarServidor` y `cerrarServidor`; solo conecta y escucha cuando `app.js` es el proceso principal, y atiende `SIGINT`/`SIGTERM` con cierre HTTP y de Mongoose.
- Se agregó captura de errores asíncronos, respuesta global controlada y 404 real.
- Se retiraron las tres rutas de prueba colgadas y la modificación global insegura de TLS.
- Los callbacks OAuth nacen de `APP_BASE_URL`; la creación social se centralizó y propaga sus errores.
- S3 usa `@aws-sdk/client-s3`, un cliente compartido, nombres seguros, tipos MIME y las mismas claves/bucket del flujo existente. Se eliminó `aws-sdk` v2.
- Carrusel, imágenes de artículos y PDFs usan el servicio S3 común. El PDF de artículo ahora espera la generación/subida y no muestra un enlace falso cuando S3 falla.
- Las rutas sensibles usan métodos exactos y middleware de rol. Los borrados de material/artículo requieren POST; materiales se editan con `admin`/`Cotizacion`, artículos con `admin`/`Proyectos` y carrusel/autorización solo con `admin`.
- Las cotizaciones de usuarios no administradores se filtran por `Id_usuario` desde MongoDB también en historial, búsqueda, popup, detalle y descarga.
- Los ajustes masivos por familia/subfamilia comparten validación, impiden reducciones porcentuales mayores a 100, redondean, evitan precios negativos y recalculan artículos/carritos.
- Se eliminaron scripts y fragmentos sin referencias, incluida la credencial presente en el árbol actual. No se reescribió el historial de Git.
- `modificar.js` se conservó como la utilidad del chatbot, pero ahora acepta archivos por argumento, no se ejecuta al importarse y tiene una prueba propia.
- Se retiraron dependencias sin uso y se actualizaron únicamente versiones compatibles. Producción quedó en 279 paquetes y 9 alertas de auditoría.
- `npm start` usa Node, `npm run dev` usa Nodemon y `npm run verify` ejecuta comprobación de JS/EJS/credenciales más pruebas con `node:test`.

La migración de S3 siguió la guía oficial de AWS: <https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/migrating.html>.

### Verificación

- `npm run verify`: 121 archivos JavaScript, 48 plantillas EJS y 16 pruebas correctas.
- Smoke HTTP sin MongoDB: 404, rutas retiradas, permisos y métodos destructivos comprobados.
- PDF real en memoria generado correctamente con las fuentes instaladas.
- S3 probado con cliente doble; cero cargas reales.
- FacturAPI 3.6 conserva disponibles los 27 métodos usados; cero llamadas reales.
- Arranque real con la configuración MongoDB actual en puerto temporal y cierre limpio correctos, sin operaciones de negocio.
- Escaneo del árbol actual: sin URI autenticada, llave privada ni token reconocible.
- `npm audit --omit=dev`: 9 alertas frente a 74 al inicio de la fase.

### Deuda observada, fuera de esta fase

- La contraseña de MongoDB que estuvo versionada debe rotarse: borrarla del árbol actual no la elimina del historial. Reescribir el historial requiere autorización y coordinación explícitas.
- Las 9 alertas restantes llegan de FacturAPI 3 y Mercado Pago 1. Resolverlas exige migraciones mayores de sus contratos (`FacturAPI 4` y `Mercado Pago 3`), no un `audit fix --force`.
- `controllers/facturaProductos.js` conserva unas 760 líneas del modelo antiguo, variables globales y un PDF de compra incoherente. Debe abordarse como una fase funcional separada.
- `express-session` aún usa `MemoryStore`; una sesión durable requiere decidir y probar el almacén de producción.
- ESLint continúa mezclando reglas Standard con el estilo histórico. La verificación de esta fase cubre sintaxis y regresiones, no normaliza todo el repositorio.
