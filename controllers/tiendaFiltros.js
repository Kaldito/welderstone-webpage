const { renderTienda } = require('./tienda');

module.exports = (req, res) =>
    renderTienda(req, res, {
        filtro: String(req.params.filtro || 'all').trim(),
        busqueda: req.query.busqueda,
    });
