const facturapi = require('../services/facturapi');
const { crearProducto } = require('../services/facturapiPayloads');
const {
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        await facturapi.products.create(crearProducto(req.body));
        return responderConAlerta(
            res,
            'Producto creado con éxito',
            '/FacturApiProductos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiProductos',
            'No se pudo crear el producto'
        );
    }
};
