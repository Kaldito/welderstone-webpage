// Migración Fase 2 (carrito): los docs viejos de Cart usaban _id = _id del
// Producto (String), lo que impedía que dos usuarios tuvieran el mismo
// producto en el carrito a la vez. Este script:
//   1. Respalda la colección completa en backups/cart-backup-<ts>.json
//   2. Reescribe los docs viejos con _id automático + campo idProducto
//   3. Deduplica por (idProducto, UsuarioId)
//
// Uso:  node scripts/migrar-carrito-fase2.js
// (con FIX_DNS=1 si la máquina no resuelve mongodb+srv, p.ej. la de desarrollo)
require('dotenv').config();
if (process.env.FIX_DNS) {
    require('dns').setServers(['8.8.8.8', '1.1.1.1']);
}
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

(async () => {
    await mongoose.connect(process.env.MONGO_URL, { useNewUrlParser: true });
    const col = mongoose.connection.db.collection('carts');
    const docs = await col.find({}).toArray();

    // 1. Respaldo
    const dir = path.join(__dirname, '..', 'backups');
    fs.mkdirSync(dir, { recursive: true });
    const archivo = path.join(dir, `cart-backup-${Date.now()}.json`);
    fs.writeFileSync(archivo, JSON.stringify(docs, null, 2));
    console.log(`Respaldo: ${archivo} (${docs.length} documentos)`);

    // 2. Transformar solo los docs con formato viejo (_id String)
    const viejos = docs.filter((d) => typeof d._id === 'string');
    const esObjectId = (v) => typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v);
    const nuevos = [];
    const vistos = new Set();
    let sinUsuario = 0;

    for (const d of viejos) {
        if (!d.UsuarioId) {
            sinUsuario++;
            continue; // huérfano: ninguna consulta del sistema lo alcanza
        }
        const idProducto = esObjectId(d.idProducto) ? d.idProducto : String(d._id);
        const clave = `${idProducto}|${d.UsuarioId}`;
        if (vistos.has(clave)) continue;
        vistos.add(clave);
        nuevos.push({
            idProducto,
            UsuarioId: d.UsuarioId,
            nombre: d.nombre,
            image: d.image,
            precio: d.precio,
            amount: d.amount || 1,
            inCart: d.inCart !== false,
        });
    }

    // 3. Reemplazar
    if (viejos.length > 0) {
        await col.deleteMany({ _id: { $in: viejos.map((d) => d._id) } });
        if (nuevos.length > 0) {
            await col.insertMany(nuevos);
        }
    }
    console.log(
        `Migrados: ${viejos.length} docs viejos -> ${nuevos.length} nuevos` +
            (sinUsuario ? ` (${sinUsuario} huérfanos sin UsuarioId descartados)` : '')
    );
    await mongoose.disconnect();
})();
