const mercadopago = require('mercadopago');
const Cart = require('../models/Cart');
const Producto = require('../models/Productos');
const Compra = require('../models/compra');
const { randomUUID } = require('crypto');

mercadopago.configure({ access_token: process.env.MERCADOPAGO_ACCESS_TOKEN });

const baseUrl = () =>
    (process.env.APP_BASE_URL || 'https://welderstone.com').replace(/\/$/, '');

async function productosDelCarrito(usuarioId) {
    const renglones = await Cart.find({ UsuarioId: usuarioId }).lean();
    if (!renglones.length) return [];

    const productos = await Producto.find({
        _id: { $in: renglones.map((r) => r.idProducto) },
        Activo: true,
    }).lean();
    const porId = new Map(productos.map((p) => [String(p._id), p]));

    return renglones
        .map((r) => {
            const p = porId.get(String(r.idProducto));
            if (!p || !Number.isFinite(r.amount) || r.amount < 1) return null;
            return {
                nombre: p.nombre,
                precio: Number(p.precio),
                cantidad: Number(r.amount),
                image: p.image,
                unidad: p.unidad,
                codigo: p.Codigo,
                iva: Number(p.iva || 0),
            };
        })
        .filter(Boolean);
}

async function crearPreferencia(req, res) {
    try {
        const usuarioId = req.session.passport.user.id;
        const productos = await productosDelCarrito(usuarioId);
        if (!productos.length) return res.redirect('/cart');
        const referenciaPago = randomUUID();

        const preference = {
            items: productos.map((p) => ({
                title: p.nombre,
                unit_price: p.precio,
                quantity: p.cantidad,
                currency_id: 'MXN',
            })),
            back_urls: {
                success: `${baseUrl()}/feedback`,
                failure: `${baseUrl()}/feedback`,
                pending: `${baseUrl()}/feedback`,
            },
            auto_return: 'approved',
            notification_url: `${baseUrl()}/feedback`,
            external_reference: referenciaPago,
        };

        const respuesta = await mercadopago.preferences.create(preference);
        const Id_transaccion = respuesta.body.id;
        const PrecioTotal = Number(
            productos.reduce((s, p) => s + p.precio * p.cantidad, 0).toFixed(2)
        );

        await Compra.findOneAndUpdate(
            { Id_transaccion },
            {
                $setOnInsert: {
                    Id_transaccion,
                    ReferenciaPago: referenciaPago,
                    Id_usuario: usuarioId,
                    Fecha_compra: new Date(),
                    ProductosComprados: productos,
                    PrecioTotal,
                    status: 'pending',
                },
            },
            { upsert: true, new: true }
        );

        res.render('mercado', {
            response: respuesta,
            preference,
            publicKey: process.env.MERCADOPAGO_PUBLIC_KEY,
        });
    } catch (error) {
        console.error('No se pudo crear la preferencia de MercadoPago:', error);
        res.status(502).send('No se pudo iniciar el pago. Intenta nuevamente.');
    }
}

async function datosPago(paymentId) {
    if (!paymentId) return null;
    const respuesta = await mercadopago.payment.findById(paymentId);
    return respuesta.body;
}

async function feedback(req, res) {
    try {
        const paymentId =
            req.query.payment_id || req.query['data.id'] || req.body?.data?.id ||
            ((req.query.topic === 'payment' || req.query.type === 'payment')
                ? req.query.id
                : null);
        const pago = await datosPago(paymentId);
        if (!pago) {
            if (req.method === 'POST') return res.sendStatus(200);
            return res.redirect('/');
        }

        const preferenceId = req.query.preference_id || pago.preference_id;
        const referencias = [
            ...(preferenceId ? [{ Id_transaccion: preferenceId }] : []),
            ...(pago.external_reference ? [{ ReferenciaPago: pago.external_reference }] : []),
        ];
        if (!referencias.length) {
            return req.method === 'POST' ? res.sendStatus(200) : res.redirect('/');
        }
        const compra = await Compra.findOne({ $or: referencias });
        if (!compra) return req.method === 'POST' ? res.sendStatus(200) : res.redirect('/');

        const cambios = {
            Id_pago: String(pago.id),
            Orden_mercancia: String(pago.order?.id || req.query.merchant_order_id || ''),
            status: pago.status,
            Nombre_comprador: pago.payer?.first_name || compra.Nombre_comprador,
            Correo_comprador: pago.payer?.email || compra.Correo_comprador,
        };

        if (pago.status === 'approved') {
            const aprobadaAhora = await Compra.findOneAndUpdate(
                { _id: compra._id, status: { $ne: 'approved' } },
                { $set: cambios },
                { new: true }
            );
            if (aprobadaAhora) {
                await Cart.deleteMany({ UsuarioId: compra.Id_usuario });
                try {
                    const twilio = require('twilio')(
                        process.env.accountSid,
                        process.env.authToken
                    );
                    await twilio.messages.create({
                        from: 'whatsapp:+14155238886',
                        body: `Compra realizada, Id de la transacción: ${compra.Id_transaccion}`,
                        to: 'whatsapp:+5218715634557',
                    });
                } catch (error) {
                    console.error('Compra aprobada; no se pudo enviar WhatsApp:', error.message);
                }
            }
        } else {
            await Compra.updateOne({ _id: compra._id }, { $set: cambios });
        }

        if (req.method === 'POST') return res.sendStatus(200);
        res.redirect('/');
    } catch (error) {
        console.error('No se pudo confirmar el pago con MercadoPago:', error);
        if (req.method === 'POST') return res.sendStatus(200);
        res.redirect('/');
    }
}

module.exports = { crearPreferencia, feedback, productosDelCarrito };
