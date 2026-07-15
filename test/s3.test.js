const test = require('node:test');
const assert = require('node:assert/strict');
const {
    nombreArchivoSeguro,
    subirArchivo,
    urlPublica,
} = require('../services/s3');

test('subirArchivo usa PutObject sin hacer una llamada real', async () => {
    let comando;
    const cliente = {
        async send(recibido) {
            comando = recibido;
            return {};
        },
    };
    const contenido = Buffer.from('pdf de prueba');
    const url = await subirArchivo(
        'pdfs/prueba 1.pdf',
        contenido,
        'application/pdf',
        cliente
    );

    assert.equal(comando.constructor.name, 'PutObjectCommand');
    assert.equal(comando.input.Key, 'pdfs/prueba 1.pdf');
    assert.equal(comando.input.ContentType, 'application/pdf');
    assert.strictEqual(comando.input.Body, contenido);
    assert.match(url, /pdfs\/prueba%201\.pdf$/);
});

test('normaliza nombres y construye URLs públicas', () => {
    assert.equal(nombreArchivoSeguro('../Mi foto á.png'), 'Mi_foto_a.png');
    assert.match(urlPublica('Imagenes/a b.png'), /Imagenes\/a%20b\.png$/);
});
