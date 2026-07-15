const User = require('../models/User.js');
const { datosVista } = require('../services/facturapiHelpers');

function pagina(value) {
    const numero = Number.parseInt(value, 10);
    return Number.isInteger(numero) && numero > 0 ? numero : 1;
}

module.exports = async (req, res) => {
    try {
        const usuarios = await User.paginate(
            {},
            { page: pagina(req.query.page), limit: 30 }
        );
        return res.render('PanelUsuarios', {
            ...datosVista(req),
            usuarios,
            FiltroPaginado: false,
            Filtro: 'ninguno',
        });
    } catch (error) {
        console.error('No se pudo cargar el panel de usuarios:', error);
        return res.status(500).send('No se pudo cargar el panel de usuarios');
    }
};

module.exports.pagina = pagina;
