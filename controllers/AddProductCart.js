const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Productos');
const { esperaJson, resumenCarrito } = require('../services/carrito');

// Agrega un producto al carrito (desde tienda/relacionados, cantidad 1).
// Solo se confía en el id del producto: nombre, precio e imagen se leen
// de la BD, nunca del formulario. Con fetch responde JSON; con un
// formulario clásico conserva la redirección.
const addProductCart = async (req, res) => {
    try {
        const IdUsuario = req.session.passport.user.id;
        const idProducto = req.body.idProducto || req.body._id;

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

        // Upsert atómico: dos clics rápidos ya no chocan entre countDocuments
        // y create contra el índice único (idProducto, UsuarioId). Si dos
        // upserts simultáneos aún chocan (E11000), al reintentar el renglón
        // ya existe y el $setOnInsert no toca nada.
        const filtro = {
            idProducto: String(producto._id),
            UsuarioId: IdUsuario,
        };
        const cambios = {
            $setOnInsert: {
                nombre: producto.nombre,
                image: producto.image,
                precio: producto.precio,
                amount: 1,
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
            return res.json({ ok: true, enCarrito: true, ...resumen });
        }
        res.redirect('/tienda');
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

module.exports = addProductCart;
