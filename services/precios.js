const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');

// Fórmula ÚNICA de precio de un artículo (antes duplicada en 6 controllers):
//
//   costoMateriales  = Σ (cantidad × material.PrecioUnitario)
//   manoObra         = costoMateriales × ManoObGeneral%
//   herramientaMenor = manoObra × HerramientaMenor%   (sobre la mano de obra)
//   indirectos       = (costo + manoObra + herrMenor) × PorcentajeGeneral%
//   subtotal         = redondeo a 2 decimales
//   total            = subtotal × (1 + iva%)  → redondeo a 2 decimales
//
// El producto debe venir con MaterialesProductos.material poblado
// (al menos el campo PrecioUnitario).

function desglosarPrecio(producto) {
    let costoMateriales = 0;
    for (const mp of producto.MaterialesProductos || []) {
        const material = mp.material;
        if (material && material.PrecioUnitario >= 0) {
            costoMateriales += (mp.cantidad || 0) * material.PrecioUnitario;
        }
    }

    const manoObra = (costoMateriales * (producto.ManoObGeneral || 0)) / 100;
    const herramientaMenor = (manoObra * (producto.HerramientaMenor || 0)) / 100;
    const base = costoMateriales + manoObra + herramientaMenor;
    const indirectos = (base * (producto.PorcentajeGeneral || 0)) / 100;
    const subtotal = Number((base + indirectos).toFixed(2));
    const ivaMonto = (subtotal * (producto.iva || 0)) / 100;
    const total = Number((subtotal + ivaMonto).toFixed(2));

    return {
        costoMateriales,
        manoObra,
        herramientaMenor,
        indirectos,
        subtotal,
        ivaMonto,
        total,
    };
}

// Precio final del artículo, siempre Number con 2 decimales.
function calcularPrecio(producto) {
    return desglosarPrecio(producto).total;
}

// Refleja un precio nuevo en los carritos activos. El match es por nombre
// porque así funciona todo el sistema hoy (Fase 2 lo cambiará a idProducto).
async function sincronizarCarritos(nombreProducto, precio) {
    await Cart.updateMany({ nombre: nombreProducto }, { $set: { precio } });
}

// Recalcula y guarda el precio de todos los productos que usan los materiales
// dados, y sincroniza los carritos. Devuelve cuántos productos se actualizaron.
async function recalcularPorMateriales(materialIds) {
    const ids = Array.isArray(materialIds) ? materialIds : [materialIds];

    const productosAfectados = await Producto.find({
        'MaterialesProductos.material': { $in: ids },
    }).populate('MaterialesProductos.material', 'PrecioUnitario');

    const productBulkOps = [];
    const cartUpdatePromises = [];

    for (const producto of productosAfectados) {
        const precio = calcularPrecio(producto);
        productBulkOps.push({
            updateOne: {
                filter: { _id: producto._id },
                update: { $set: { precio } },
            },
        });
        cartUpdatePromises.push(sincronizarCarritos(producto.nombre, precio));
    }

    if (productBulkOps.length > 0) {
        await Producto.bulkWrite(productBulkOps);
    }
    if (cartUpdatePromises.length > 0) {
        await Promise.all(cartUpdatePromises);
    }

    return productosAfectados.length;
}

module.exports = {
    calcularPrecio,
    desglosarPrecio,
    sincronizarCarritos,
    recalcularPorMateriales,
};
