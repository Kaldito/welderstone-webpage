const facturapi = require('../services/facturapi');
const { datosVista, responderError } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const idCustomer = req.params.id;
        const customer = await facturapi.customers.retrieve(idCustomer);
        customer.address ||= {};
        return res.render('EditarCliente', {
            ...datosVista(req),
            idCustomer,
            customer,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo cargar el cliente'
        );
    }
};
