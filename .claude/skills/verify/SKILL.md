# Verificar cambios en la app corriendo

## Arranque

- `node app.js` en segundo plano → "App listening on port 3000". Usa el `.env`
  local (¡mismo clúster de Mongo que producción: las escrituras son reales!).
- No hay seed local: los datos que ves son los de producción.

## Sesión de usuario (las rutas piden login)

No hay endpoint de login utilizable por script (OAuth). En su lugar se inserta
una sesión firmada directo en la colección `sessions` (mismo `SECRET` del
`.env`) más un usuario de prueba:

1. `node e2e-setup.js` (scratchpad de sesiones previas de Claude) imprime
   `cookie` (`connect.sid=...`) y dos productos activos reales.
2. Manda esa cookie en el header `Cookie` de cada request.
3. Al terminar: `node e2e-cleanup.js` borra usuario, carrito y sesiones
   `e2e-carrito-*`.

## Flujos que valen la pena

- Carrito AJAX: `POST /products-cart` body `idProducto=<id>` (alta),
  `POST /products-cart/<id>?query=add|del|delete` (ajustes), siempre con
  header `Accept: application/json` para recibir JSON en vez de redirección.
- Páginas: `GET /cart`, `/CotizacionesHistorial`, `/HistorialCompras` con la
  cookie y revisar el HTML devuelto.

## Trampas

- `query=add` sobre `/products-cart/<id>` responde 404 si el producto no está
  ya en el carrito; el alta inicial es `POST /products-cart` con body.
- Sin `Accept: application/json` el servidor responde 302 (flujo sin JS).
- El deploy a producción está documentado en la memoria de Claude
  (bitácora welderstone-servidor): bundle git + subida base64 por ssh2.
