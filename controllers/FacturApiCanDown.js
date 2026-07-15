const facturapi = require('../services/facturapi');
const {
    enviarStream,
    requerido,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const facturaId = requerido(req.body.facturaID, 'La factura');
        const xmlStream = await facturapi.invoices.downloadCancellationReceiptXml(
            facturaId
        );
        return enviarStream(res, xmlStream, {
            tipo: 'application/xml',
            nombre: `acuse-cancelacion-${facturaId}.xml`,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo descargar el acuse de cancelación'
        );
    }
};
