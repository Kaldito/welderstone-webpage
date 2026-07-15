const facturapi = require('../services/facturapi');
const {
    ErrorValidacion,
    requerido,
    responderConAlerta,
    responderError,
    texto,
} = require('../services/facturapiHelpers');

const MOTIVOS_VALIDOS = ['01', '02', '03', '04'];

module.exports = async (req, res) => {
    try {
        const facturaId = requerido(req.body.facturaID, 'La factura');
        const motive = requerido(req.body.motivo, 'El motivo de cancelación');
        if (!MOTIVOS_VALIDOS.includes(motive)) {
            throw new ErrorValidacion('El motivo de cancelación no es válido');
        }

        const parametros = { motive };
        if (motive === '01') {
            parametros.substitution = requerido(
                req.body.substitution,
                'La factura sustituta para el motivo 01'
            );
        }

        const invoice = await facturapi.invoices.cancel(facturaId, parametros);
        const mensaje =
            invoice?.status === 'canceled'
                ? 'Factura cancelada correctamente'
                : `Solicitud de cancelación enviada${
                      texto(invoice?.cancellation_status)
                          ? ` (${invoice.cancellation_status})`
                          : ''
                  }`;
        return responderConAlerta(res, mensaje, '/FacturApiFactura');
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo cancelar la factura'
        );
    }
};
