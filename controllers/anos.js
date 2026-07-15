const Anos = require('../models/Años');

// Lista de años para los filtros de historial (registro único compartido por
// compras y cotizaciones). Agrega el año en curso y sanea los duplicados que
// dejó la versión anterior del esquema, cuando cada subdocumento llevaba _id
// y $addToSet insertaba el mismo año repetido en cada visita.
async function obtenerAnos() {
    const actual = new Date().getFullYear();
    const registro = await Anos.findOneAndUpdate(
        { valor: 'unico' },
        { $addToSet: { años: { año: actual } } },
        { upsert: true, new: true }
    );
    const guardados = registro.años || [];
    const unicos = [...new Set(guardados.map((a) => a.año))].sort(
        (x, y) => y - x
    );
    if (unicos.length !== guardados.length) {
        await Anos.updateOne(
            { _id: registro._id },
            { $set: { años: unicos.map((año) => ({ año })) } }
        );
    }
    return unicos.map((año) => ({ año }));
}

module.exports = { obtenerAnos };
