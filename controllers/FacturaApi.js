const { datosVista } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    return res.render('facturaApi', datosVista(req));
};
