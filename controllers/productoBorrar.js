const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');

module.exports = async (req, res) => {
    await Producto.deleteOne({ _id: req.params.id });
    // Sacar el producto de los carritos activos (antes filtraba por _id del
    // carrito con el esquema viejo y no borraba nada)
    await Cart.deleteMany({ idProducto: req.params.id });

    res.redirect('/productos');
};
