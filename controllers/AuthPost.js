const Producto = require('../models/Productos.js');

module.exports = async (req, res) => {
    const nombre = String(req.body.NombreBusqueda || '').trim();
    if (!nombre) return res.status(400).send('Falta identificar el artículo');

    await Producto.updateOne(
        { nombre },
        { $set: { Activo: req.body.Activo === 'true' } }
    );
    return res.redirect('/AuthArticulos');
};
