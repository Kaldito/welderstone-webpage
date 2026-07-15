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
//
// Excepción legado: los productos creados en el sistema anterior guardaron su
// BOM en campos "MaterialesProductos[...]" con las cantidades en 0, así que el
// arreglo MaterialesProductos real está vacío y la fórmula daría $0.00 aunque
// el producto sí tiene un precio guardado. Para esos casos el desglose se
// deriva hacia atrás del precio guardado con los mismos porcentajes
// (desglosarDesdePrecio), de modo que cotizaciones y PDFs no salgan en cero y
// una edición del producto no le borre el precio.

const redondear = (numero) => Number(numero.toFixed(2));

function desglosarDesdePrecio(producto) {
    const total = redondear(Number(producto.precio));
    const subtotal = redondear(total / (1 + (producto.iva || 0) / 100));
    const ivaMonto = redondear(total - subtotal);
    const base = subtotal / (1 + (producto.PorcentajeGeneral || 0) / 100);
    const indirectos = redondear(subtotal - base);
    const factorManoObra = (producto.ManoObGeneral || 0) / 100;
    const factorHerramienta = (producto.HerramientaMenor || 0) / 100;
    const costoMateriales = redondear(
        base / (1 + factorManoObra * (1 + factorHerramienta))
    );
    const manoObra = redondear(costoMateriales * factorManoObra);
    const herramientaMenor = redondear(manoObra * factorHerramienta);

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

    if (total === 0 && Number(producto.precio) > 0) {
        return desglosarDesdePrecio(producto);
    }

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

// Refleja un precio nuevo en los carritos activos (match por idProducto).
async function sincronizarCarritos(producto, precio) {
    await Cart.updateMany(
        { idProducto: String(producto._id) },
        { $set: { precio } }
    );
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
        cartUpdatePromises.push(sincronizarCarritos(producto, precio));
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
