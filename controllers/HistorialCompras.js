const Compra = require('../models/compra');
const { obtenerAnos } = require('./anos');

module.exports = async (req, res) => {
    const usuario = req.session.passport.user;
    const page = Math.max(1, Number(req.query.page) || 1);
    const query = { status: 'approved' };
    if (usuario.role !== 'admin') query.Id_usuario = usuario.id;

    const [compra, años] = await Promise.all([
        Compra.paginate(query, { page, limit: 30, sort: { Fecha_compra: -1 } }),
        obtenerAnos(),
    ]);

    res.render('HistorialCompras', {
        IdUsuario: usuario.id,
        compra,
        años,
        SubTotal: compra.docs.flatMap((c) =>
            c.ProductosComprados.map((p) => p.precio * p.cantidad)
        ),
        FiltroPaginado: false,
        Filtro: 'ninguno',
        EstadoFijar: 'ninguno',
    });
};

module.exports.obtenerAnos = obtenerAnos;
