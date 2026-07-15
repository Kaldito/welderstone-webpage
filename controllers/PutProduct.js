const Cart = require('../models/Cart');
const { esperaJson, resumenCarrito } = require('../services/carrito');

// Ajusta un renglón del carrito del usuario: ?query=add | del | delete.
// El :productId de la ruta es el idProducto. La cantidad se lee de la BD,
// no del formulario. Con fetch responde JSON con el nuevo estado del
// renglón y del carrito; sin JS conserva la redirección a /cart.
const putProduct = async (req, res) => {
    const { productId } = req.params;
    const { query } = req.query;
    const IdUsuario = req.session.passport.user.id;

    const filtro = { idProducto: productId, UsuarioId: IdUsuario };
    const enCarrito = await Cart.findOne(filtro);

    if (!enCarrito) {
        if (esperaJson(req)) {
            return res
                .status(404)
                .json({ ok: false, error: 'El producto no está en el carrito' });
        }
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
    } else if (esperaJson(req)) {
        return res.status(400).json({ ok: false, error: 'Acción no válida' });
    }

    if (esperaJson(req)) {
        const [renglon, resumen] = await Promise.all([
            Cart.findOne(filtro).lean(),
            resumenCarrito(IdUsuario),
        ]);
        return res.json({
            ok: true,
            amount: renglon ? renglon.amount : 0,
            subtotal: renglon ? (renglon.precio || 0) * renglon.amount : 0,
            ...resumen,
        });
    }

    return res.redirect('/cart');
};

module.exports = putProduct;
