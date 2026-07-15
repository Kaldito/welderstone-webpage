const paqueteFuentes = require('pdfmake/build/vfs_fonts.js');
const vfs = paqueteFuentes.pdfMake?.vfs || paqueteFuentes.vfs || paqueteFuentes;

module.exports = {
    Roboto: {
        normal: Buffer.from(vfs['Roboto-Regular.ttf'], 'base64'),
        bold: Buffer.from(vfs['Roboto-Medium.ttf'], 'base64'),
    },
};
