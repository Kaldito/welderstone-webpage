const Cart = require('../models/Cart');
const Product = require('../models/Productos');

// Agrega un producto al carrito desde la página de detalle, con cantidad.
// Igual que AddProductCart: los datos del producto se leen de la BD.
const addProductCart2 = async (req, res) => {
    try {
        const IdUsuario = req.session.passport.user.id;
        const idProducto = req.body.idProducto || req.body.id;

        const producto = await Product.findById(idProducto);
        if (!producto) {
            return res.redirect('/tienda');
        }

        const cantidad = Math.floor(Number(req.body.cantidad));
        const amount = cantidad >= 1 ? cantidad : 1;

        const yaEnCarrito = await Cart.countDocuments({
            idProducto: String(producto._id),
            UsuarioId: IdUsuario,
        });
        if (yaEnCarrito === 0) {
            await Cart.create({
                idProducto: String(producto._id),
                UsuarioId: IdUsuario,
                nombre: producto.nombre,
                image: producto.image,
                precio: producto.precio,
                amount,
            });
            return res.redirect('/productos/' + producto._id);
        }
        res.redirect('/tienda');
    } catch (error) {
        console.error('Error al agregar al carrito:', error);
        res.redirect('/tienda');
    }
};

module.exports = addProductCart2;
