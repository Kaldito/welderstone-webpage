const facturapi = require('../services/facturapi');
const { datosVista, responderError, texto } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const [resultado, clientes, productos] = await Promise.all([
            facturapi.invoices.list({ q: texto(req.body.Nombre), limit: 100 }),
            facturapi.customers.list({ q: '', limit: 100 }),
            facturapi.products.list({ q: '', limit: 100 }),
        ]);

        const detalles = await Promise.all(
            (resultado.data || []).map((invoice) =>
                facturapi.invoices.retrieve(invoice.id)
            )
        );
        const invoiceSearch = { ...resultado, data: detalles };

        return res.render('FacturApiFactura', {
            ...datosVista(req),
            invoiceSearch,
            clientes,
            productos,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo buscar la factura'
        );
    }
};
