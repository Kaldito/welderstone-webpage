const { descargarPdfCotizacion } = require('../services/pdf');

// GET /pdfCotizacion?IdTrans=... — genera el PDF al momento (ya no depende de
// que exista un archivo en el disco local).
module.exports = descargarPdfCotizacion;
