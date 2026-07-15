const Cart = require('../models/Cart');

// Devuelve el carrito DEL USUARIO en sesión (antes devolvía los carritos
// de todos los usuarios).
const getProductsCart = async (req, res) => {
    const productsCart = await Cart.find({
        UsuarioId: req.session.passport.user.id,
    });

    if (productsCart) {
        res.json({ productsCart });
    } else {
        res.json({ mensaje: 'No hay productos en el carrito' });
    }
};

module.exports = getProductsCart;
