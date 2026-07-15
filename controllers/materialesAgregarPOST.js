const material = require('../models/materiales.js');

// Alta de material. Valida lo mínimo indispensable: código único y no vacío,
// descripción presente y precio numérico >= 0. /materiales/false muestra el
// aviso de error en el panel.
module.exports = async (req, res) => {
    const { Descripcion, Unidad, Familia, SubFam } = req.body;
    const Codigo = (req.body.Codigo || '').trim();
    const precio = parseFloat(req.body.PrecioUnitario);

    if (!Codigo || !Descripcion || !(precio >= 0)) {
        return res.redirect('/materiales/false');
    }

    const existe = await material.countDocuments({ Codigo });
    if (existe > 0) {
        return res.redirect('/materiales/false');
    }

    await material.create({
        Descripcion,
        Codigo,
        Unidad,
        PrecioUnitario: Math.round(precio * 100) / 100,
        Familia,
        SubFam,
    });

    res.redirect('/materiales/true');
};
