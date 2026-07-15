const PdfPrinter = require('pdfmake');
const fs = require('fs');
const path = require('path');
const AWS = require('aws-sdk');
const fonts = require('../pdf/fonts');
const Cotizaciones = require('../models/cotizaciones.js');

// Generación del PDF de cotización (antes vivía dentro de cotizacionProductos
// y solo existía si el admin visitaba la página de detalle). Devuelve el PDF
// como Buffer; además deja copia local en pdfs/ (compatibilidad) y lo sube a
// S3 (fuente durable: el disco de Render es efímero).

function construirDocCotizacion(cotizacion) {
    const body = cotizacion.ProductosComprados.map((producto) => [
        { text: producto.codigo, fontSize: 11 },
        { text: producto.nombre, fontSize: 11 },
        { text: producto.unidad, fontSize: 11 },
        { text: (producto.precio || 0).toLocaleString(), fontSize: 11 },
        { text: String(producto.cantidad), fontSize: 11 },
        { text: ((producto.precio || 0) * producto.cantidad).toLocaleString(), fontSize: 11 },
    ]);

    const FechaCompra = cotizacion.Fecha_compra || new Date();
    const date =
        FechaCompra.getFullYear() + '-' + (FechaCompra.getMonth() + 1) + '-' + FechaCompra.getDate();

    const rellenos = Array.from({ length: 35 }, () => [' ', ' ', ' ', ' ', ' ', ' ']);

    return {
        content: [
            {
                columns: [
                    {
                        image: './public/images/productos/welderstone2.png',
                        width: 450,
                        heigth: 30,
                        absolutePosition: { x: 45, y: 30 },
                    },
                ],
            },
            {
                style: 'tableExample',
                layout: 'noBorders',
                table: {
                    widths: [70, 70],
                    body: [
                        [
                            { text: 'Fecha: ', style: ['tableHeader', 'redText'], alignment: 'left', fontSize: 14 },
                            { text: date, alignment: 'left', fontSize: 14 },
                        ],
                    ],
                },
                absolutePosition: { x: 619, y: 90 },
            },
            { text: '\n' },
            { alignment: 'center', columns: [{ width: 300, text: '', alignment: 'center' }] },
            { text: '\n' },
            { text: '\n' },
            { text: '\n' },
            { text: '\n' },
            { text: '\n' },
            {
                style: 'tableExample',
                alignment: 'center',
                table: {
                    headerRows: 1,
                    alignment: 'center',
                    widths: ['*', '*', '*', '*', '*', '*'],
                    body: [
                        [
                            { text: 'Codigo', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                            { text: 'Material', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                            { text: 'Unidad', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                            { text: 'Cantidad', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                            { text: 'Precio Unitario', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                            { text: 'importe', style: 'tableHeader', fillColor: '#000000', color: '#FFFFFF' },
                        ],
                        ...body,
                        ...rellenos,
                    ],
                },
                layout: {
                    hLineWidth: (i, node) => (i === 0 || i === node.table.body.length ? 2 : 1),
                    vLineWidth: (i, node) => (i === 0 || i === node.table.widths.length ? 2 : 1),
                    hLineColor: (i, node) => (i === 0 || i === node.table.body.length ? 'black' : 'gray'),
                    vLineColor: (i, node) => (i === 0 || i === node.table.widths.length ? 'black' : 'gray'),
                },
            },
            { text: '\n' },
            { text: '\n' },
            { text: '\n' },
            {
                fontSize: 11,
                text: ['Arq. José Ángel Aguiler \n', 'Cel: 871-131-01-92 \n'],
                margin: [0, 20, 0, 8],
            },
            {
                fontSize: 11,
                text: [
                    'Si usted tiene alguna pregunta sobre esta cotización, por favor, póngase en contacto con nosotros \n',
                    'Sitio web: www.Welderstone.com | Teléfono: 87-12-64-69-82 | E-mail: Welderstone@outlook.com \n',
                ],
                alignment: 'center',
            },
        ],
        pageSize: { width: 800, height: 1230 },
        styles: {
            redText: { color: 'red' },
            header: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
            subheader: { fontSize: 16, bold: true, margin: [0, 10, 0, 5] },
            tableExample: { margin: [0, 5, 0, 15], alignment: 'center' },
            tableHeader: { bold: true, fontSize: 13, color: 'black', alignment: 'center' },
            defaultStyle: { columnGap: 15 },
        },
        defaultStyle: {},
    };
}

// Genera el PDF de una cotización por Id_transaccion. Devuelve el Buffer,
// o null si la cotización no existe.
async function generarPdfCotizacion(idTransaccion) {
    const cotizacion = await Cotizaciones.findOne({ Id_transaccion: idTransaccion });
    if (!cotizacion) {
        return null;
    }

    const printer = new PdfPrinter(fonts);
    const pdfDoc = printer.createPdfKitDocument(construirDocCotizacion(cotizacion));
    const buffer = await new Promise((resolve, reject) => {
        const chunks = [];
        pdfDoc.on('data', (c) => chunks.push(c));
        pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
        pdfDoc.on('error', reject);
        pdfDoc.end();
    });

    // Copia local (compatibilidad con el flujo actual)
    try {
        fs.writeFileSync(path.join('pdfs', `${idTransaccion}.pdf`), buffer);
    } catch (error) {
        console.error('No se pudo escribir el PDF local:', error.message);
    }

    // Copia durable en S3
    try {
        const s3 = new AWS.S3({
            accessKeyId: process.env.accessKeyId,
            secretAccessKey: process.env.secretAccessKey,
        });
        await s3
            .upload({
                Bucket: 'welderstonebucket',
                Key: `pdfs/${idTransaccion}.pdf`,
                Body: buffer,
            })
            .promise();
    } catch (error) {
        console.error('No se pudo subir el PDF de cotización a S3:', error.message);
    }

    return buffer;
}

// Entrega un PDF de cotización como descarga en la respuesta HTTP.
async function descargarPdfCotizacion(req, res) {
    try {
        const idTransaccion = req.query.IdTrans;
        const buffer = await generarPdfCotizacion(idTransaccion);
        if (!buffer) {
            return res.status(404).send('Cotización no encontrada');
        }
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename=cotizacion-${idTransaccion}.pdf`
        );
        res.send(buffer);
    } catch (error) {
        console.error('Error generando el PDF de cotización:', error);
        res.status(500).send('Error generando el PDF');
    }
}

module.exports = { generarPdfCotizacion, descargarPdfCotizacion };
