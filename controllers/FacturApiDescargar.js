const facturapi = require('../services/facturapi');
const fs = require('fs');

module.exports = async (req, res) => {
    try {
        const facturaID = req.params.id;
        console.log(facturaID);

        // Download the PDF stream
        const pdfStream = await facturapi.invoices.downloadPdf(facturaID);
        console.log(pdfStream)

        // Set the content type and attachment headers for the response
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=factura.pdf`);

        // Pipe the PDF stream to the response
        pdfStream.pipe(res);

        console.log("Factura descargada");
    } catch (error) {
        console.error('Error:', error);
        res.status(500).send('Error interno del servidor');
    }
};
