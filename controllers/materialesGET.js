const Material = require('../models/materiales.js');

module.exports = async (req, res) => {
    const materiales = await Material.find({}).sort({ Familia: 1 });
    const unicos = [...new Set(materiales.map((material) => material.Familia))];
    const unicos2 = [...new Set(materiales.map((material) => material.SubFam))];

    return res.render('materiales', {
        unicos,
        unicos2,
        materiales,
        status: req.params.status,
    });
};
