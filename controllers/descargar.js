const { descargarPdfCotizacion } = require('../services/pdf');

// GET /pdfDescargar?IdTrans=... — entrega el PDF de la cotización.
// La versión anterior intentaba bajar de S3 una llave que nunca existió y
// hacía pipe hacia un string: tronaba en todos los casos.
module.exports = descargarPdfCotizacion;
