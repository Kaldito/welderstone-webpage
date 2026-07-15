const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Productos');
const { esperaJson, resumenCarrito } = require('../services/carrito');

// Agrega un producto al carrito desde la página de detalle, con cantidad.
// Igual que AddProductCart: los datos del producto se leen de la BD. Si el
// producto ya estaba en el carrito, la cantidad pedida lo actualiza (antes
// se ignoraba en silencio). Con fetch responde JSON; sin JS, redirige.
const addProductCart2 = async (req, res) => {
    try {
        const IdUsuario = req.session.passport.user.id;
        const idProducto = req.body.idProducto || req.body.id;

        const producto = mongoose.isValidObjectId(idProducto)
            ? await Product.findById(idProducto)
            : null;
        if (!producto) {
            if (esperaJson(req)) {
                return res
                    .status(404)
                    .json({ ok: false, error: 'Producto no encontrado' });
            }
            return res.redirect('/tienda');
        }

        const cantidad = Math.floor(Number(req.body.cantidad));
        const amount = cantidad >= 1 ? cantidad : 1;

        // Si dos upserts simultáneos chocan contra el índice único (E11000),
        // al reintentar el renglón ya existe y solo se ajusta la cantidad.
        const filtro = {
            idProducto: String(producto._id),
            UsuarioId: IdUsuario,
        };
        const cambios = {
            $set: { amount },
            $setOnInsert: {
                nombre: producto.nombre,
                image: producto.image,
                precio: producto.precio,
            },
        };
        try {
            await Cart.updateOne(filtro, cambios, { upsert: true });
        } catch (error) {
            if (error.code !== 11000) throw error;
            await Cart.updateOne(filtro, cambios, { upsert: true });
        }

        if (esperaJson(req)) {
            const resumen = await resumenCarrito(IdUsuario);
            return res.json({ ok: true, enCarrito: true, amount, ...resumen });
        }
        return res.redirect('/productos/' + producto._id);
    } catch (error) {
        console.error('Error al agregar al carrito:', error);
        if (esperaJson(req) && !res.headersSent) {
            return res
                .status(500)
                .json({ ok: false, error: 'No se pudo agregar al carrito' });
        }
        res.redirect('/tienda');
    }
};

module.exports = addProductCart2;
