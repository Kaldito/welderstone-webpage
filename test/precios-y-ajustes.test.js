const test = require('node:test');
const assert = require('node:assert/strict');
const { desglosarPrecio } = require('../services/precios');
const { validarAjuste } = require('../services/ajusteMateriales');

test('la fórmula central de precio aplica materiales, cargas e IVA', () => {
    const desglose = desglosarPrecio({
        MaterialesProductos: [
            { cantidad: 2, material: { PrecioUnitario: 100 } },
            { cantidad: 1, material: { PrecioUnitario: 50 } },
        ],
        ManoObGeneral: 20,
        HerramientaMenor: 10,
        PorcentajeGeneral: 5,
        iva: 16,
    });
    assert.equal(desglose.costoMateriales, 250);
    assert.equal(desglose.manoObra, 50);
    assert.equal(desglose.herramientaMenor, 5);
    assert.equal(desglose.subtotal, 320.25);
    assert.equal(desglose.total, 371.49);
});

test('un producto legado sin BOM desglosa desde su precio guardado', () => {
    // Caso real: productos del sistema anterior (p. ej. VB1123-1530) tienen
    // MaterialesProductos vacío pero un precio guardado válido.
    const desglose = desglosarPrecio({
        MaterialesProductos: [],
        precio: 2243.76,
        ManoObGeneral: 87,
        HerramientaMenor: 3,
        PorcentajeGeneral: 10,
        iva: 16,
    });
    assert.equal(desglose.total, 2243.76);
    assert.equal(desglose.subtotal, 1934.28);
    assert.equal(desglose.ivaMonto, 309.48);
    // Las partes reconstruidas deben sumar (±centavos) el subtotal
    const partes =
        desglose.costoMateriales +
        desglose.manoObra +
        desglose.herramientaMenor +
        desglose.indirectos;
    assert.ok(Math.abs(partes - desglose.subtotal) < 0.05);
    // Y ninguna parte sale en cero
    assert.ok(desglose.costoMateriales > 0);
    assert.ok(desglose.manoObra > 0);
    assert.ok(desglose.herramientaMenor > 0);
    assert.ok(desglose.indirectos > 0);
});

test('sin BOM y sin precio guardado el desglose sigue siendo cero', () => {
    const desglose = desglosarPrecio({
        MaterialesProductos: [],
        ManoObGeneral: 20,
        HerramientaMenor: 10,
        PorcentajeGeneral: 5,
        iva: 16,
    });
    assert.equal(desglose.total, 0);
    assert.equal(desglose.costoMateriales, 0);
});

test('los ajustes masivos rechazan entradas peligrosas', () => {
    assert.equal(
        validarAjuste({
            campo: 'Familia',
            grupo: 'Acero',
            modo: 'PorcentajeEleccion',
            valor: '10',
            accion: 'incrementar',
        }),
        10
    );
    assert.throws(
        () =>
            validarAjuste({
                campo: 'Familia',
                grupo: 'Acero',
                modo: 'PorcentajeEleccion',
                valor: '101',
                accion: 'reducir',
            }),
        /100/
    );
});
