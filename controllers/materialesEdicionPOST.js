const Material = require('../models/materiales.js');
const { recalcularPorMateriales } = require('../services/precios');

module.exports = async (req, res) => {
    const obj_ids = req.body.id;

    // Actualizar los materiales
    if (obj_ids !== undefined) {
        if (Array.isArray(obj_ids)) {
            // Caso de múltiples materiales con bulkWrite
            const materialBulkOps = obj_ids.map((id, i) => {
                const params = {};
                const precio = req.body.PrecioUnitario ? parseFloat(req.body.PrecioUnitario[i]) : NaN;
                if (req.body.Descripcion && req.body.Descripcion[i] !== '') params.Descripcion = req.body.Descripcion[i];
                if (req.body.Codigo && req.body.Codigo[i] !== '') params.Codigo = req.body.Codigo[i];
                if (req.body.Unidad && req.body.Unidad[i] !== '') params.Unidad = req.body.Unidad[i];
                if (precio >= 0) params.PrecioUnitario = precio; // descarta vacío, NaN y negativos
                if (req.body.Familia && req.body.Familia[i] !== '') params.Familia = req.body.Familia[i];
                if (req.body.SubFam && req.body.SubFam[i] !== '') params.SubFam = req.body.SubFam[i];
                return {
                    updateOne: {
                        filter: { _id: id },
                        update: { $set: params }
                    }
                };
            });
            await Material.bulkWrite(materialBulkOps);
        } else {
            // Caso de un solo material
            const params = {};
            const precio = parseFloat(req.body.PrecioUnitario);
            if (req.body.Descripcion !== '') params.Descripcion = req.body.Descripcion;
            if (req.body.Codigo !== '') params.Codigo = req.body.Codigo;
            if (req.body.Unidad !== '') params.Unidad = req.body.Unidad;
            if (precio >= 0) params.PrecioUnitario = precio; // descarta vacío, NaN y negativos
            if (req.body.Familia !== '') params.Familia = req.body.Familia;
            if (req.body.SubFam !== '') params.SubFam = req.body.SubFam;
            if (Object.keys(params).length > 0) {
                await Material.findByIdAndUpdate(obj_ids, params);
            }
        }
    }

    // Recalcular precios de los productos afectados y sincronizar carritos
    if (obj_ids !== undefined) {
        const updatedMaterialIds = Array.isArray(obj_ids) ? obj_ids : [obj_ids];
        await recalcularPorMateriales(updatedMaterialIds);
    }

    res.redirect('/materiales/true');
};