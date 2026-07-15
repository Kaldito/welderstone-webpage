const facturapi = require('../services/facturapi');
const { datosVista, responderError } = require('../services/facturapiHelpers');

async function cargarCatalogos() {
    return Promise.all([
        facturapi.customers.list({ q: '', limit: 100 }),
        facturapi.products.list({ q: '', limit: 100 }),
    ]);
}

module.exports = async (req, res) => {
    try {
        const [invoiceSearch, [clientes, productos]] = await Promise.all([
            facturapi.invoices.list({ limit: 100 }),
            cargarCatalogos(),
        ]);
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
            '/FacturaApi',
            'No se pudo cargar la lista de facturas de FacturAPI'
        );
    }
};

module.exports.cargarCatalogos = cargarCatalogos;
