const Producto = require('../models/Productos.js');
const Material = require('../models/materiales.js');

module.exports = async (req, res) => {
    const [materiales, productos] = await Promise.all([
        Material.find({ PrecioUnitario: { $gt: 0 } }),
        Producto.find({}),
    ]);
    return res.render('AuthArticulos', { productos, materiales });
};
