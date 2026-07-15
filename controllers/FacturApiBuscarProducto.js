const facturapi = require('../services/facturapi');
const { datosVista, responderError, texto } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const searchResult = await facturapi.products.list({
            q: texto(req.body.NombreABuscar),
            limit: 100,
        });
        return res.render('FacturApiProductos', { ...datosVista(req), searchResult });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiProductos',
            'No se pudo buscar el producto'
        );
    }
};
