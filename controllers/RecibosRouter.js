const express = require('express');
const router = express.Router();

const facturapi = require('../services/facturapi');
const {
    ErrorValidacion,
    datosVista,
    enviarStream,
    numero,
    requerido,
    responderConAlerta,
    responderError,
    texto,
} = require('../services/facturapiHelpers');

async function cargarRecibos(q = '') {
    return Promise.all([
        facturapi.receipts.list({ q, limit: 100 }),
        facturapi.customers.list({ q: '', limit: 100 }),
        facturapi.products.list({ q: '', limit: 100 }),
    ]);
}

async function renderRecibos(req, res, q = '') {
    try {
        const [invoiceSearch, clientes, productos] = await cargarRecibos(q);
        return res.render('Recibos', {
            ...datosVista(req),
            invoiceSearch,
            clientes,
            productos,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturaApi',
            'No se pudo cargar la lista de recibos'
        );
    }
}

function productoParaRecibo(product) {
    const campos = [
        'description',
        'product_key',
        'price',
        'tax_included',
        'taxability',
        'taxes',
        'local_taxes',
        'unit_key',
        'unit_name',
        'sku',
    ];
    return Object.fromEntries(
        campos
            .filter((campo) => product[campo] !== undefined)
            .map((campo) => [campo, product[campo]])
    );
}

router.get('/Recibos', (req, res) => renderRecibos(req, res));

router.post('/CrearRecibo', async (req, res) => {
    try {
        const productId = requerido(req.body.product_id, 'El producto');
        const paymentForm = requerido(req.body.payment_form, 'La forma de pago');
        if (paymentForm.length !== 2) {
            throw new ErrorValidacion('La forma de pago debe tener 2 caracteres');
        }

        const product = await facturapi.products.retrieve(productId);
        await facturapi.receipts.create({
            folio_number: numero(req.body.folio_number, 'El folio', {
                obligatorio: true,
                minimo: 1,
            }),
            payment_form: paymentForm,
            branch: requerido(req.body.branch, 'La sucursal'),
            items: [
                {
                    quantity: numero(req.body.quantity, 'La cantidad', {
                        obligatorio: true,
                        minimo: 0.000001,
                    }),
                    product: productoParaRecibo(product),
                },
            ],
        });

        return responderConAlerta(
            res,
            'Recibo creado correctamente',
            '/Recibos/Recibos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo crear el recibo'
        );
    }
});

router.post('/CancelarRecibo/:id', async (req, res) => {
    try {
        await facturapi.receipts.cancel(requerido(req.params.id, 'El recibo'));
        return responderConAlerta(res, 'Recibo cancelado', '/Recibos/Recibos');
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo cancelar el recibo'
        );
    }
});

router.get('/DescargarRecibo/:id', async (req, res) => {
    try {
        const reciboId = requerido(req.params.id, 'El recibo');
        const pdfStream = await facturapi.receipts.downloadPdf(reciboId);
        return enviarStream(res, pdfStream, {
            tipo: 'application/pdf',
            nombre: `recibo-${reciboId}.pdf`,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo descargar el recibo'
        );
    }
});

router.get('/popup7/:id', (req, res) => {
    return res.render('popup7', {
        ...datosVista(req),
        id: req.params.id,
    });
});

router.post('/CorreoRecibos', async (req, res) => {
    try {
        const reciboId = requerido(req.body.reciboID, 'El recibo');
        const email = requerido(req.body.email, 'El correo');
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            throw new ErrorValidacion('El correo no es válido');
        }
        await facturapi.receipts.sendByEmail(reciboId, { email });
        return responderConAlerta(
            res,
            'Recibo enviado al correo',
            '/Recibos/Recibos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo enviar el recibo'
        );
    }
});

router.post('/FacturarRecibo', async (req, res) => {
    try {
        const reciboId = requerido(req.body.id, 'El recibo');
        const datos = { customer: requerido(req.body.cliente, 'El cliente') };
        const folio = numero(req.body.folio, 'El folio', { minimo: 1 });
        if (folio !== undefined) datos.folio_number = folio;
        if (texto(req.body.series)) datos.series = texto(req.body.series);
        if (texto(req.body.uso)) datos.use = texto(req.body.uso);
        if (texto(req.body.conditions)) datos.conditions = texto(req.body.conditions);

        await facturapi.receipts.invoice(reciboId, datos);
        return responderConAlerta(
            res,
            'Factura creada con éxito',
            '/Recibos/Recibos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo facturar el recibo'
        );
    }
});

router.get('/popup8/:id', async (req, res) => {
    try {
        const clientes = await facturapi.customers.list({ q: '', limit: 100 });
        return res.render('popup8', {
            ...datosVista(req),
            id: req.params.id,
            clientes,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/Recibos/Recibos',
            'No se pudo cargar la lista de clientes'
        );
    }
});

router.post('/BuscarRecibo', (req, res) =>
    renderRecibos(req, res, texto(req.body.Nombre))
);

module.exports = router;
module.exports.productoParaRecibo = productoParaRecibo;
