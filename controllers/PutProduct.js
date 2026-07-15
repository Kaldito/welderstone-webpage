const Cart = require('../models/Cart');

// Ajusta un renglón del carrito del usuario: ?query=add | del | delete.
// El :productId de la ruta es el idProducto. La cantidad se lee de la BD,
// no del formulario, y siempre se responde una sola vez.
const putProduct = async (req, res) => {
    const { productId } = req.params;
    const { query } = req.query;
    const IdUsuario = req.session.passport.user.id;

    const filtro = { idProducto: productId, UsuarioId: IdUsuario };
    const enCarrito = await Cart.findOne(filtro);

    if (!enCarrito) {
        return res.redirect('/cart');
    }

    if (query === 'add') {
        await Cart.updateOne(filtro, { $inc: { amount: 1 } });
    } else if (query === 'del') {
        if (enCarrito.amount > 1) {
            await Cart.updateOne(filtro, { $inc: { amount: -1 } });
        } else {
            await Cart.deleteOne(filtro);
        }
    } else if (query === 'delete') {
        await Cart.deleteOne(filtro);
    }

    return res.redirect('/cart');
};

module.exports = putProduct;
