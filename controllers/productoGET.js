const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');
const mongoose = require('mongoose');

module.exports = async (req, res) => {
    let role = 'viewer';
    let logged = false;

    if (req.session?.passport?.user != undefined) {
        role = req.session.passport.user.role;
        logged = true;
        var IdUsuario = req.session.passport.user.id;
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(404).render('notfound');
    }

    const productoDoc = await Producto.findOne({
        _id: req.params.id,
        Activo: true,
    });
    if (!productoDoc) return res.status(404).render('notfound');

    const familias = [];

    for (let i = 0; i < productoDoc.familia.length; i++) {
        const element = productoDoc.familia[i];
        if (element != 'undefined') {
            familias.push({ familia: element });
        }
    }

    const relacionados = await Producto.find({
        $or: familias,
        _id: { $ne: productoDoc._id },
        Activo: true,
    })
        .sort({ createdAt: -1 })
        .limit(6);

    const cart = IdUsuario
        ? await Cart.find({ UsuarioId: IdUsuario })
        : [];

    if (IdUsuario != undefined) {
        res.render('producto', {
            roles: role,
            loggedIn: logged,
            productoDoc,
            relacionados,
            cart,
            IdUsuario,
            filtro: productoDoc.familia,
        });
    } else {
        res.render('producto', {
            roles: role,
            loggedIn: logged,
            productoDoc,
            relacionados,
            cart,
            filtro: productoDoc.familia,
        });
    }
};
