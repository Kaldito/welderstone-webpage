const facturapi = require('../services/facturapi');
const {
    requerido,
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const productId = requerido(req.params.id, 'El producto');
        await facturapi.products.del(productId);
        return responderConAlerta(
            res,
            'Producto borrado con éxito',
            '/FacturApiProductos'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiProductos',
            'No se pudo borrar el producto'
        );
    }
};
