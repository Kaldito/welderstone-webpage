const mongoose = require('mongoose');
const User = require('../models/User.js');
const { datosVista } = require('../services/facturapiHelpers');

function escaparRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = async (req, res) => {
    const Filtro = req.body.Tipo || req.query.Filtro;
    const consulta = String(req.body.busqueda ?? req.query.consulta ?? '').trim();
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);

    let filtroMongo;
    if (Filtro === 'Nombre') {
        filtroMongo = { username: { $regex: escaparRegex(consulta), $options: 'i' } };
    } else if (Filtro === 'Id' && mongoose.isValidObjectId(consulta)) {
        filtroMongo = { _id: consulta };
    } else if (Filtro === 'Id') {
        filtroMongo = { _id: null };
    } else {
        return res.redirect('/PanelUsuarios');
    }

    try {
        const usuarios = await User.paginate(filtroMongo, { page, limit: 50 });
        return res.render('PanelUsuarios', {
            ...datosVista(req),
            usuarios,
            FiltroPaginado: true,
            Filtro,
            consulta,
        });
    } catch (error) {
        console.error('No se pudo buscar el usuario:', error);
        return res.status(500).send('No se pudo buscar el usuario');
    }
};

module.exports.escaparRegex = escaparRegex;
