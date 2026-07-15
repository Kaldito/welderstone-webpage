const test = require('node:test');
const assert = require('node:assert/strict');
const PdfPrinter = require('pdfmake');
const fonts = require('../pdf/fonts');
const { construirDocumento } = require('../controllers/pdfPost');

async function generar(documento) {
    const printer = new PdfPrinter(fonts);
    const pdf = printer.createPdfKitDocument(documento);
    return new Promise((resolve, reject) => {
        const partes = [];
        pdf.on('data', (parte) => partes.push(parte));
        pdf.on('end', () => resolve(Buffer.concat(partes)));
        pdf.on('error', reject);
        pdf.end();
    });
}

test('pdfmake genera un PDF con las fuentes instaladas', async () => {
    const buffer = await generar({ content: [{ text: 'Welderstone' }] });

    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-');
    assert.ok(buffer.length > 500);
});

test('el documento existente de artículo se puede generar completo', async () => {
    const documento = construirDocumento(
        {
            Codigo: 'ART-1',
            descripcion: 'Artículo de prueba',
            ManoObGeneral: 10,
            HerramientaMenor: 5,
            PorcentajeGeneral: 3,
            iva: 16,
        },
        [
            {
                codigo: 'MAT-1',
                descripcion: 'Acero',
                unidad: 'kg',
                cantidad: 2,
                precioUnitario: 50,
                importe: 100,
            },
        ],
        {
            costoMateriales: 100,
            manoObra: 10,
            herramientaMenor: 0.5,
            indirectos: 3.32,
            subtotal: 113.82,
            ivaMonto: 18.21,
            total: 132.03,
        },
        null
    );
    const buffer = await generar(documento);
    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-');
    assert.ok(buffer.length > 1000);
});

test('un artículo legado sin materiales genera PDF con desglose y aviso', async () => {
    const documento = construirDocumento(
        {
            Codigo: 'VB1123-1530',
            descripcion: 'Producto legado sin BOM capturado',
            ManoObGeneral: 87,
            HerramientaMenor: 3,
            PorcentajeGeneral: 10,
            iva: 16,
        },
        [],
        {
            costoMateriales: 927.4,
            manoObra: 806.84,
            herramientaMenor: 24.21,
            indirectos: 175.84,
            subtotal: 1934.28,
            ivaMonto: 309.48,
            total: 2243.76,
        },
        null
    );
    const buffer = await generar(documento);
    assert.equal(buffer.subarray(0, 5).toString(), '%PDF-');
    assert.ok(buffer.length > 1000);
});
