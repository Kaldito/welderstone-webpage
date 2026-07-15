const Cotizacion = require('../models/cotizaciones.js');
const Anos = require('../models/Años');

async function obtenerAnos() {
    const actual = new Date().getFullYear();
    const registro = await Anos.findOneAndUpdate(
        { valor: 'unico' },
        { $addToSet: { años: { año: actual } } },
        { upsert: true, new: true }
    );
    return registro.años || [];
}

module.exports = async (req, res) => {
    const usuario = req.session.passport.user;
    const page = Math.max(1, Number(req.query.page) || 1);
    const query = {};
    if (usuario.role !== 'admin') query.Id_usuario = usuario.id;

    const [cotizaciones, años] = await Promise.all([
        Cotizacion.paginate(query, {
            page,
            limit: 30,
            sort: { Fecha_compra: -1 },
        }),
        obtenerAnos(),
    ]);

    return res.render('CotizacionesHistorial', {
        IdUsuario: usuario.id,
        cotizaciones,
        años,
        FiltroPaginado: false,
        Filtro: 'ninguno',
        EstadoFijar: 'ninguno',
    });
};

module.exports.obtenerAnos = obtenerAnos;
