const test = require('node:test');
const assert = require('node:assert/strict');
const {
    actualizarCliente,
    crearCliente,
    crearFactura,
    crearProducto,
} = require('../services/facturapiPayloads');

test('crearProducto conserva números, booleanos e impuestos elegidos', () => {
    const producto = crearProducto({
        descriptionProducto: 'Mesa de acero',
        keyProducto: '31161500',
        priceProducto: '1250.50',
        taxIncludedProducto: 'on',
        taxabilityProducto: '02',
        taxesType: 'IVA',
        taxesRate: '0.16',
        taxesFactor: 'Tasa',
        taxesWithholding: 'false',
        unitKey: 'H87',
    });

    assert.equal(producto.price, 1250.5);
    assert.equal(producto.tax_included, true);
    assert.deepEqual(producto.taxes, [
        { type: 'IVA', factor: 'Tasa', withholding: false, rate: 0.16 },
    ]);
});

test('producto no objeto de impuesto no envía impuestos federales', () => {
    const producto = crearProducto({
        descriptionProducto: 'Servicio',
        keyProducto: '01010101',
        priceProducto: '10',
        taxabilityProducto: '01',
    });
    assert.deepEqual(producto.taxes, []);
});

test('crearFactura valida cantidad y conserva use', () => {
    const factura = crearFactura({
        payment_code: '03',
        idCustomer: 'cus_1',
        product_id: 'prod_1',
        itemQuantity: '2.5',
        use: 'G03',
    });
    assert.equal(factura.items[0].quantity, 2.5);
    assert.equal(factura.use, 'G03');
    assert.throws(
        () => crearFactura({ payment_code: '3', idCustomer: 'x', product_id: 'y' }),
        /2 caracteres/
    );
});

test('clientes conservan código postal como texto', () => {
    const cliente = crearCliente({
        nombreCliente: 'Cliente SA de CV',
        taxIdCliente: 'AAA010101AAA',
        taxSystemCliente: '601',
        zipCliente: '01234',
    });
    assert.equal(cliente.address.zip, '01234');
    assert.throws(
        () => actualizarCliente({ idCustomer: 'cus_1' }),
        /No hay cambios/
    );
});
