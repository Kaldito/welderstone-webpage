const facturapi = require('../services/facturapi');
const {
    ErrorValidacion,
    requerido,
    responderConAlerta,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const facturaId = requerido(req.body.facturaID, 'La factura');
        const email = requerido(req.body.email, 'El correo');
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            throw new ErrorValidacion('El correo no es válido');
        }

        await facturapi.invoices.sendByEmail(facturaId, { email });
        return responderConAlerta(
            res,
            'Factura enviada al correo',
            '/FacturApiFactura'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo enviar la factura'
        );
    }
};
