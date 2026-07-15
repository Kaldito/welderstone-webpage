const test = require('node:test');
const assert = require('node:assert/strict');
const { transformarDocumentos } = require('../modificar');

test('prepara enlaces del chatbot para IDs simples y exportados por MongoDB', () => {
    const resultado = transformarDocumentos(
        [{ _id: 'abc' }, { _id: { $oid: 'def' } }, { nombre: 'sin id' }],
        'https://ejemplo.test/'
    );

    assert.deepEqual(resultado, [
        { _id: 'abc', enlace: 'https://ejemplo.test/productos/abc' },
        { _id: 'def', enlace: 'https://ejemplo.test/productos/def' },
        { nombre: 'sin id' },
    ]);
});
