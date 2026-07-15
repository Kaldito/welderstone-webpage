const facturapi = require('../services/facturapi');
const { crearCliente } = require('../services/facturapiPayloads');
const {
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        await facturapi.customers.create(crearCliente(req.body));
        return responderConAlerta(
            res,
            'Cliente creado correctamente',
            '/FacturApiClientes'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo crear el cliente'
        );
    }
};
