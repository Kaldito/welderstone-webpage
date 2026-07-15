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
