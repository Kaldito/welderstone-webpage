const Producto = require('../models/Productos.js');
const Material = require('../models/materiales.js');

module.exports = async (req, res) => {
    const filtroProductos =
        req.session.passport.user.role === 'Proyectos'
            ? {
                $or: [
                    { Activo: false },
                    { Activo: { $exists: false } },
                    { Activo: { $ne: true } },
                ],
            }
            : { Activo: true };

    const [materiales, productos] = await Promise.all([
        Material.find({ PrecioUnitario: { $gt: 0 } }),
        Producto.find(filtroProductos),
    ]);
    return res.render('productos', { productos, materiales });
};
