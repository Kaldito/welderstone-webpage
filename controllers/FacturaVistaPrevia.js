const facturapi = require('../services/facturapi');
const {
    enviarStream,
    requerido,
    responderError,
} = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const facturaId = requerido(req.params.id, 'La factura');
        const pdfStream = await facturapi.invoices.downloadPdf(facturaId);
        return enviarStream(res, pdfStream, {
            tipo: 'application/pdf',
            nombre: `factura-${facturaId}.pdf`,
            disposition: 'inline',
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiFactura',
            'No se pudo abrir la vista previa de la factura'
        );
    }
};
