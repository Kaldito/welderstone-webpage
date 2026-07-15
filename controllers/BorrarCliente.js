const facturapi = require('../services/facturapi');
const {
    requerido,
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const customerId = requerido(req.params.id, 'El cliente');
        const customer = await facturapi.customers.del(customerId);
        const nombre = customer?.legal_name ? ` ${customer.legal_name}` : '';
        return responderConAlerta(
            res,
            `Cliente${nombre} eliminado`,
            '/FacturApiClientes'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo eliminar el cliente'
        );
    }
};
