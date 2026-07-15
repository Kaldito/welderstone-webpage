const facturapi = require('../services/facturapi');
const { crearFactura } = require('../services/facturapiPayloads');
const {
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        await facturapi.invoices.create(crearFactura(req.body));
        return responderConAlerta(
            res,
            'Factura creada correctamente',
            '/FacturApiFactura'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo crear la factura'
        );
    }
};
