const facturapi = require('../services/facturapi');
const { actualizarCliente } = require('../services/facturapiPayloads');
const {
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const { id, datos } = actualizarCliente(req.body);
        await facturapi.customers.update(id, datos);
        return responderConAlerta(
            res,
            'Cambios guardados con éxito',
            '/FacturApiClientes'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo actualizar el cliente'
        );
    }
};
