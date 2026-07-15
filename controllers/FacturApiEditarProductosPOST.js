const facturapi = require('../services/facturapi');
const { actualizarProducto } = require('../services/facturapiPayloads');
const {
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const { id, datos } = actualizarProducto(req.body);
        await facturapi.products.update(id, datos);
        return responderConAlerta(
            res,
            'Cambios guardados con éxito',
            '/FacturApiProductos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiProductos',
            'No se pudo actualizar el producto'
        );
    }
};
