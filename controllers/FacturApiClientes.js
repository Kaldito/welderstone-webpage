const facturapi = require('../services/facturapi');
const { datosVista, responderError } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const searchResult = await facturapi.customers.list({ q: '', limit: 100 });
        return res.render('FacturApiClientes', { ...datosVista(req), searchResult });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturaApi',
            'No se pudo cargar la lista de clientes de FacturAPI'
        );
    }
};
