const facturapi = require('../services/facturapi');
const { datosVista, responderError, texto } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const searchResult = await facturapi.customers.list({
            q: texto(req.body.NombreABuscar),
            limit: 100,
        });
        return res.render('FacturApiClientes', { ...datosVista(req), searchResult });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo buscar el cliente'
        );
    }
};
