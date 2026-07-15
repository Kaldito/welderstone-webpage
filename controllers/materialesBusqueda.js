const Material = require('../models/materiales.js');

const CAMPOS_BUSQUEDA = new Set(['Descripcion', 'Familia', 'SubFam']);
const escaparRegex = (texto) =>
    String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = async (req, res) => {
    const texto = String(req.body.busqueda || '').trim();
    const campo = CAMPOS_BUSQUEDA.has(req.body.filtro)
        ? req.body.filtro
        : 'Descripcion';
    const filtro = texto
        ? { [campo]: { $regex: escaparRegex(texto), $options: 'i' } }
        : {};
    const materiales = await Material.find(filtro).sort({ Familia: 1 });

    return res.render('materiales', {
        unicos: [...new Set(materiales.map((material) => material.Familia))],
        unicos2: [...new Set(materiales.map((material) => material.SubFam))],
        materiales,
        status: true,
    });
};

module.exports.escaparRegex = escaparRegex;
