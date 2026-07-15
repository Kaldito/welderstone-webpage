const Material = require('../models/materiales.js');
const Producto = require('../models/Productos.js');
const path = require('path');
const { calcularPrecio, sincronizarCarritos } = require('../services/precios');

module.exports = async (req, res) => {
    const materialId = req.params.id;

    // **Paso 1: Eliminar el material**
    await Material.deleteOne({ _id: materialId });

    // **Paso 2: Encontrar productos afectados con selección de campos**
    const productosAfectados = await Producto.find({
        'MaterialesProductos.material': materialId
    }).select('MaterialesProductos nombre ManoObGeneral HerramientaMenor PorcentajeGeneral iva');

    // **Paso 3: Preparar operaciones de actualización**
    const productBulkOps = [];
    const cartUpdatePromises = [];

    for (const producto of productosAfectados) {
        // Filtrar el material eliminado de MaterialesProductos
        const updatedMaterialesProductos = producto.MaterialesProductos.filter(
            mp => mp.material.toString() !== materialId
        );

        // Actualizar MaterialesProductos en el producto
        productBulkOps.push({
            updateOne: {
                filter: { _id: producto._id },
                update: { $set: { MaterialesProductos: updatedMaterialesProductos } }
            }
        });

        // Poblar los materiales restantes para recalcular el precio
        await Producto.populate(producto, {
            path: 'MaterialesProductos.material',
            select: 'PrecioUnitario' // Solo necesitamos PrecioUnitario
        });

        // Precio nuevo con el BOM ya sin el material eliminado
        const precio = calcularPrecio({
            MaterialesProductos: updatedMaterialesProductos,
            ManoObGeneral: producto.ManoObGeneral,
            HerramientaMenor: producto.HerramientaMenor,
            PorcentajeGeneral: producto.PorcentajeGeneral,
            iva: producto.iva,
        });

        // Operación de actualización para el precio del producto
        productBulkOps.push({
            updateOne: {
                filter: { _id: producto._id },
                update: { $set: { precio } }
            }
        });

        // Promesa de actualización para los carritos
        cartUpdatePromises.push(sincronizarCarritos(producto.nombre, precio));
    }

    // **Paso 4: Ejecutar actualizaciones en masa**
    if (productBulkOps.length > 0) {
        await Producto.bulkWrite(productBulkOps);
    }

    // Actualizar carritos en paralelo
    if (cartUpdatePromises.length > 0) {
        await Promise.all(cartUpdatePromises);
    }

    res.redirect('/materiales/true');
};