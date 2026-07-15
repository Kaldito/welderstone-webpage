const path = require('path');
const axios = require('axios');
const PdfPrinter = require('pdfmake');
const Product = require('../models/Productos');
const fonts = require('../pdf/fonts');
const { desglosarPrecio } = require('../services/precios');
const { nombreArchivoSeguro, subirArchivo } = require('../services/s3');

const formatear = (numero) =>
    new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(numero) || 0);

function fechaIso(fecha) {
    return [
        fecha.getFullYear(),
        String(fecha.getMonth() + 1).padStart(2, '0'),
        String(fecha.getDate()).padStart(2, '0'),
    ].join('-');
}

async function obtenerImagenDataUrl(imageUrl) {
    if (!/^https?:\/\//i.test(String(imageUrl || ''))) return null;

    try {
        const response = await axios.get(imageUrl, {
            responseType: 'arraybuffer',
            timeout: 10000,
            maxContentLength: 10 * 1024 * 1024,
        });
        const contentType = response.headers['content-type'] || 'image/jpeg';
        return `data:${contentType};base64,${Buffer.from(response.data).toString('base64')}`;
    } catch (error) {
        console.error('No se pudo cargar la imagen del artículo:', error.message);
        return null;
    }
}

function construirDocumento(producto, materiales, desglose, imagenDataUrl) {
    const fecha = new Date();
    const vigencia = new Date(fecha);
    vigencia.setMonth(vigencia.getMonth() + 1);

    const columnasEncabezado = [
        {
            image: path.join(
                __dirname,
                '../public/images/productos/welderstone.png'
            ),
            width: 160,
            alignment: 'left',
        },
        { width: '*', text: '' },
    ];
    if (imagenDataUrl) {
        columnasEncabezado.push({
            image: imagenDataUrl,
            width: 80,
            height: 80,
            alignment: 'center',
            fit: [230, 230],
        });
    }
    columnasEncabezado.push({
        text: 'Cotización',
        style: 'header',
        alignment: 'right',
    });

    const filasMateriales = materiales.map((material, indice) => {
        const color = indice % 2 === 0 ? '#FFFFFF' : '#F2F2F2';
        return [
            { fillColor: color, fontSize: 10, text: material.codigo },
            {
                fillColor: color,
                fontSize: 10,
                text: material.descripcion,
                alignment: 'left',
            },
            { fillColor: color, fontSize: 10, text: material.unidad },
            { fillColor: color, fontSize: 10, text: material.cantidad },
            {
                fillColor: color,
                fontSize: 10,
                text: `$${formatear(material.precioUnitario)}`,
            },
            {
                fillColor: color,
                fontSize: 10,
                text: `$${formatear(material.importe)}`,
            },
        ];
    });
    if (filasMateriales.length === 0) {
        filasMateriales.push([
            {
                text: 'Detalle de materiales no disponible para este artículo',
                colSpan: 6,
                fontSize: 10,
                color: '#666666',
                alignment: 'center',
            },
            {},
            {},
            {},
            {},
            {},
        ]);
    }

    const filaTotal = (nombre, porcentaje, base, importe) => [
        ' ',
        ' ',
        { text: nombre, bold: true },
        { text: porcentaje, bold: true },
        { text: base, bold: true },
        { text: importe, bold: true },
    ];

    return {
        content: [
            { columns: columnasEncabezado },
            {
                layout: 'noBorders',
                table: {
                    widths: [90, 100],
                    body: [
                        ['Fecha', fechaIso(fecha)],
                        ['Código', producto.Codigo],
                        ['Válido hasta', fechaIso(vigencia)],
                    ],
                },
                margin: [0, 20, 0, 10],
            },
            {
                text: [
                    'Sitio web: www.Welderstone.com\n',
                    'Teléfono: 87-12-64-69-82\n',
                    'E-mail: Welderstone@outlook.com',
                ],
                margin: [0, 10],
            },
            {
                text: [
                    { text: 'Descripción del producto\n', style: 'redText' },
                    producto.descripcion || '',
                ],
                margin: [0, 10, 0, 20],
            },
            {
                table: {
                    headerRows: 1,
                    widths: ['*', 280, '*', '*', '*', '*'],
                    body: [
                        [
                            'Código',
                            'Material',
                            'Unidad',
                            'Cantidad',
                            'Precio unitario',
                            'Importe',
                        ].map((texto) => ({
                            text: texto,
                            style: 'tableHeader',
                            fillColor: '#000000',
                            color: '#FFFFFF',
                        })),
                        ...filasMateriales,
                        filaTotal(
                            'Material',
                            '',
                            'Suma',
                            `$${formatear(desglose.costoMateriales)}`
                        ),
                        filaTotal(
                            'Mano de obra',
                            `${Number(producto.ManoObGeneral) || 0}%`,
                            `$${formatear(desglose.costoMateriales)}`,
                            `$${formatear(desglose.manoObra)}`
                        ),
                        filaTotal(
                            'Herramienta menor',
                            `${Number(producto.HerramientaMenor) || 0}%`,
                            `$${formatear(desglose.manoObra)}`,
                            `$${formatear(desglose.herramientaMenor)}`
                        ),
                        filaTotal(
                            'Indirectos + honorarios',
                            `${Number(producto.PorcentajeGeneral) || 0}%`,
                            '',
                            `$${formatear(desglose.indirectos)}`
                        ),
                        filaTotal(
                            'Subtotal',
                            '',
                            '',
                            `$${formatear(desglose.subtotal)}`
                        ),
                        filaTotal(
                            'IVA',
                            `${Number(producto.iva) || 0}%`,
                            '',
                            `$${formatear(desglose.ivaMonto)}`
                        ),
                        filaTotal(
                            'Total',
                            '',
                            '',
                            `$${formatear(desglose.total)}`
                        ),
                    ],
                },
            },
        ],
        pageSize: { width: 800, height: 1230 },
        styles: {
            redText: { color: 'red' },
            header: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
            tableHeader: {
                bold: true,
                fontSize: 11,
                alignment: 'center',
            },
        },
        defaultStyle: { columnGap: 15 },
    };
}

async function generarBuffer(documento) {
    const printer = new PdfPrinter(fonts);
    const pdfDoc = printer.createPdfKitDocument(documento);
    return new Promise((resolve, reject) => {
        const chunks = [];
        pdfDoc.on('data', (chunk) => chunks.push(chunk));
        pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
        pdfDoc.on('error', reject);
        pdfDoc.end();
    });
}

module.exports = async (req, res) => {
    const idTransaccion = String(req.query.IdTrans || '').trim();
    const codigo = String(req.query.codigo || '').trim();
    if (!idTransaccion || !codigo) {
        return res.status(400).send('Falta identificar el artículo');
    }

    const producto = await Product.findOne({ Codigo: codigo }).populate(
        'MaterialesProductos.material'
    );
    if (!producto) return res.status(404).send('Producto no encontrado');

    const materiales = producto.MaterialesProductos.filter(
        (renglon) => renglon.material
    ).map((renglon) => ({
        codigo: renglon.material.Codigo,
        descripcion: renglon.material.Descripcion,
        unidad: renglon.material.Unidad,
        cantidad: renglon.cantidad,
        precioUnitario: renglon.material.PrecioUnitario,
        importe: renglon.cantidad * renglon.material.PrecioUnitario,
        familia: renglon.material.Familia,
    }));
    const desglose = desglosarPrecio(producto);
    const imagenDataUrl = await obtenerImagenDataUrl(producto.image);
    const buffer = await generarBuffer(
        construirDocumento(producto, materiales, desglose, imagenDataUrl)
    );

    let pdfUrl;
    try {
        const clave = `pdfs/${nombreArchivoSeguro(idTransaccion)}${nombreArchivoSeguro(codigo)}.pdf`;
        pdfUrl = await subirArchivo(clave, buffer, 'application/pdf');
    } catch (error) {
        console.error('No se pudo subir la cotización del artículo:', error.message);
    }

    return res.render('pdfProducto', {
        IdTransaccion: idTransaccion,
        productodatos: producto,
        materialesFormateados: materiales.map((material) => ({
            ...material,
            precioUnitario: formatear(material.precioUnitario),
            importe: formatear(material.importe),
        })),
        sumaMaterialesFormateado: formatear(desglose.costoMateriales),
        manoObraFormateado: formatear(desglose.manoObra),
        herramientaMenorFormateado: formatear(desglose.herramientaMenor),
        indirectosFormateado: formatear(desglose.indirectos),
        subtotalFormateado: formatear(desglose.subtotal),
        ivaCalculoFormateado: formatear(desglose.ivaMonto),
        totalFinalFormateado: formatear(desglose.total),
        pdfUrl,
    });
};

module.exports.construirDocumento = construirDocumento;
module.exports.fechaIso = fechaIso;
module.exports.formatear = formatear;
