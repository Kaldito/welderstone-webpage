const {
    ErrorValidacion,
    booleano,
    numero,
    requerido,
    texto,
} = require('./facturapiHelpers');

function asignarSiExiste(objeto, campo, valor) {
    if (valor !== undefined && valor !== '') objeto[campo] = valor;
}

function impuestoFederal(body, nombres) {
    const tipo = texto(body[nombres.tipo]);
    const factor = texto(body[nombres.factor]) || 'Tasa';
    if (!tipo) return null;

    const impuesto = {
        type: tipo,
        factor,
        withholding: booleano(body[nombres.retencion]),
    };
    if (factor === 'Exento') {
        impuesto.rate = 0;
    } else {
        impuesto.rate = numero(body[nombres.tasa], 'La tasa de impuesto', {
            obligatorio: true,
            minimo: 0,
        });
    }
    return impuesto;
}

function impuestoLocal(body, nombres) {
    const tipo = texto(body[nombres.tipo]);
    if (!tipo || tipo.toLowerCase() === 'ninguno') return null;

    const impuesto = {
        type: tipo,
        rate: numero(body[nombres.tasa], 'La tasa de impuesto local', {
            obligatorio: true,
            minimo: 0,
        }),
        withholding: booleano(body[nombres.retencion]),
    };
    return impuesto;
}

function datosComunesProducto(body, nombres) {
    const datos = {
        description: requerido(body[nombres.descripcion], 'La descripción'),
        product_key: requerido(body[nombres.clave], 'La clave de producto'),
        price: numero(body[nombres.precio], 'El precio', { obligatorio: true, minimo: 0 }),
        tax_included: booleano(body[nombres.impuestosIncluidos]),
        taxability: requerido(body[nombres.objetoImpuesto], 'El código de impuestos'),
    };

    if (datos.taxability === '02') {
        const impuesto = impuestoFederal(body, nombres.impuesto);
        if (!impuesto) throw new ErrorValidacion('El impuesto es obligatorio para el código 02');
        datos.taxes = [impuesto];
    } else {
        datos.taxes = [];
    }

    const local = impuestoLocal(body, nombres.impuestoLocal);
    datos.local_taxes = local ? [local] : [];

    asignarSiExiste(datos, 'unit_key', texto(body[nombres.claveUnidad]));
    asignarSiExiste(datos, 'unit_name', texto(body[nombres.nombreUnidad]));
    asignarSiExiste(datos, 'sku', texto(body[nombres.sku]));
    return datos;
}

function crearProducto(body) {
    return datosComunesProducto(body, {
        descripcion: 'descriptionProducto',
        clave: 'keyProducto',
        precio: 'priceProducto',
        impuestosIncluidos: 'taxIncludedProducto',
        objetoImpuesto: 'taxabilityProducto',
        impuesto: {
            tipo: 'taxesType',
            tasa: 'taxesRate',
            factor: 'taxesFactor',
            retencion: 'taxesWithholding',
        },
        impuestoLocal: {
            tipo: 'taxesLocalType',
            tasa: 'taxesLocalRate',
            retencion: 'taxesLocalWithholding',
        },
        claveUnidad: 'unitKey',
        nombreUnidad: 'unitName',
        sku: 'sku',
    });
}

function actualizarProducto(body) {
    return {
        id: requerido(body.product_id, 'El producto'),
        datos: datosComunesProducto(body, {
            descripcion: 'description',
            clave: 'product_key',
            precio: 'price',
            impuestosIncluidos: 'tax_included',
            objetoImpuesto: 'taxability',
            impuesto: {
                tipo: 'tax_type',
                tasa: 'tax_rate',
                factor: 'tax_factor',
                retencion: 'tax_withholding',
            },
            impuestoLocal: {
                tipo: 'local_tax_type',
                tasa: 'local_tax_rate',
                retencion: 'local_tax_withholding',
            },
            claveUnidad: 'unit_key',
            nombreUnidad: 'unit_name',
            sku: 'sku',
        }),
    };
}

function crearFactura(body) {
    const paymentForm = requerido(body.payment_code, 'La forma de pago');
    if (paymentForm.length !== 2) {
        throw new ErrorValidacion('La forma de pago debe tener 2 caracteres');
    }

    const datos = {
        customer: requerido(body.idCustomer, 'El cliente'),
        items: [
            {
                quantity: numero(body.itemQuantity || 1, 'La cantidad', {
                    obligatorio: true,
                    minimo: 0.000001,
                }),
                product: requerido(body.product_id, 'El producto'),
            },
        ],
        payment_form: paymentForm,
    };
    asignarSiExiste(datos, 'use', texto(body.use));
    return datos;
}

function datosCliente(body, { actualizar = false } = {}) {
    const datos = {};
    const direccion = {};

    const campos = [
        ['legal_name', 'nombreCliente'],
        ['tax_id', 'taxIdCliente'],
        ['tax_system', 'taxSystemCliente'],
        ['email', 'emailCliente'],
        ['phone', 'phoneCliente'],
    ];
    for (const [destino, origen] of campos) {
        asignarSiExiste(datos, destino, texto(body[origen]));
    }

    const camposDireccion = [
        ['zip', 'zipCliente'],
        ['street', 'streetCliente'],
        ['exterior', 'exteriorCliente'],
        ['interior', 'interiorCliente'],
        ['neighborhood', 'neighborhoodCliente'],
        ['city', 'cityCliente'],
        ['municipality', 'municipalityCliente'],
        ['state', 'stateCliente'],
        ['country', 'countryCliente'],
    ];
    for (const [destino, origen] of camposDireccion) {
        asignarSiExiste(direccion, destino, texto(body[origen]));
    }

    if (!actualizar) {
        datos.legal_name = requerido(body.nombreCliente, 'El nombre del cliente');
        datos.tax_id = requerido(body.taxIdCliente, 'El RFC');
        datos.tax_system = requerido(body.taxSystemCliente, 'El régimen fiscal');
        direccion.zip = requerido(body.zipCliente, 'El código postal');
    }

    if (Object.keys(direccion).length) datos.address = direccion;
    if (actualizar && !Object.keys(datos).length) {
        throw new ErrorValidacion('No hay cambios para guardar');
    }
    return datos;
}

function crearCliente(body) {
    return datosCliente(body);
}

function actualizarCliente(body) {
    return {
        id: requerido(body.idCustomer, 'El cliente'),
        datos: datosCliente(body, { actualizar: true }),
    };
}

module.exports = {
    actualizarCliente,
    actualizarProducto,
    crearCliente,
    crearFactura,
    crearProducto,
};
