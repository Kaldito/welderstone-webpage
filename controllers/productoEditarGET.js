const Producto = require('../models/Productos.js');
const Material = require('../models/materiales.js');

module.exports = async (req, res) => {
    const [producto, materiales] = await Promise.all([
        Producto.findById(req.params.Id)
            .populate('MaterialesProductos.material')
            .exec(),
        Material.find({ PrecioUnitario: { $gt: 0 } }),
    ]);

    if (!producto) return res.status(404).send('Producto no encontrado');
    return res.render('productoEditar', {
        productoEditar: producto,
        materiales,
    });
};
