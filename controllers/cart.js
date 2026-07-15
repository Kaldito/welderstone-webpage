const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');
const User = require('../models/User.js');

module.exports = async (req, res) => {
    const IdUsuario = req.session.passport.user.id;
    const [Sumas, usuarios] = await Promise.all([
        Cart.find({ UsuarioId: IdUsuario }),
        User.find({ _id: IdUsuario }),
    ]);
    const productos = await Producto.find({
        _id: { $in: Sumas.map((renglon) => renglon.idProducto) },
    });
    const SubTotal = Sumas.map(
        (renglon) => renglon.precio * renglon.amount
    );
    const Total = SubTotal.reduce((total, importe) => total + importe, 0);

    return res.render('cart', {
        productos,
        IdUsuario,
        HayProductoUsuario: Sumas.length,
        SubTotal,
        Total,
        Sumas,
        usuarios,
    });
};
