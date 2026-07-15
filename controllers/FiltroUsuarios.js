const User = require('../models/User.js');
const { datosVista } = require('../services/facturapiHelpers');

const ROLES_VALIDOS = [
    'admin',
    'Ventas',
    'Proyectos',
    'Cotizacion',
    'costumer',
    'contador',
];

module.exports = async (req, res) => {
    const Filtro = req.body.role || req.query.Filtro;
    if (!ROLES_VALIDOS.includes(Filtro)) return res.redirect('/PanelUsuarios');

    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    try {
        const usuarios = await User.paginate({ role: Filtro }, { page, limit: 50 });
        return res.render('PanelUsuarios', {
            ...datosVista(req),
            usuarios,
            FiltroPaginado: true,
            Filtro,
        });
    } catch (error) {
        console.error('No se pudo filtrar usuarios por rol:', error);
        return res.status(500).send('No se pudo filtrar la lista de usuarios');
    }
};
