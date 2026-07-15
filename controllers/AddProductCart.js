const Cart = require('../models/Cart');
const Product = require('../models/Productos');

// Agrega un producto al carrito (desde tienda/relacionados, cantidad 1).
// Solo se confía en el id del producto: nombre, precio e imagen se leen
// de la BD, nunca del formulario.
const addProductCart = async (req, res) => {
    try {
        const IdUsuario = req.session.passport.user.id;
        const idProducto = req.body.idProducto || req.body._id;

        const producto = await Product.findById(idProducto);
        if (!producto) {
            return res.redirect('/tienda');
        }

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
                amount: 1,
            });
        }
        res.redirect('/tienda');
    } catch (error) {
        console.error('Error al agregar al carrito:', error);
        res.redirect('/tienda');
    }
};

module.exports = addProductCart;
