const Compra = require('../models/compra');
const { obtenerAnos } = require('./HistorialCompras');

const escapeRegex = (texto) =>
    String(texto || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function construirQuery(filtro, consulta, consulta2) {
    const haceDias = (dias) => {
        const fecha = new Date();
        fecha.setDate(fecha.getDate() - dias);
        return fecha;
    };
    switch (filtro) {
        case '1mes': return { Fecha_compra: { $gt: haceDias(30) } };
        case '2meses': return { Fecha_compra: { $gt: haceDias(60), $lt: haceDias(30) } };
        case '3meses': return { Fecha_compra: { $gt: haceDias(90), $lt: haceDias(60) } };
        case 'NombreProducto': return { ProductosComprados: { $elemMatch: { nombre: { $regex: escapeRegex(consulta), $options: 'i' } } } };
        case 'NombreCliente': return { Nombre_comprador: { $regex: escapeRegex(consulta), $options: 'i' } };
        case 'IdTrans': return { Id_transaccion: { $regex: escapeRegex(consulta) } };
        case 'Precio': return { ProductosComprados: { $elemMatch: { precio: { $gte: Number(consulta), $lte: Number(consulta2) } } } };
        case 'SubTotal': return { PrecioTotal: { $gte: Number(consulta), $lte: Number(consulta2) } };
        default: return { $expr: { $eq: [{ $year: '$Fecha_compra' }, Number(filtro)] } };
    }
}

module.exports = async (req, res) => {
    const usuario = req.session.passport.user;
    const Filtro = req.body.FiltroHistorial || req.body.Filtro2 || req.query.Filtro;
    const consulta = req.body.busqueda ?? req.body.BusquedaPrecios ?? req.query.consulta;
    const consulta2 = req.body.BusquedaPrecios2 ?? req.query.consulta2;
    const condiciones = [construirQuery(Filtro, consulta, consulta2), { status: 'approved' }];
    if (usuario.role !== 'admin') condiciones.push({ Id_usuario: usuario.id });

    const [compra, años] = await Promise.all([
        Compra.paginate({ $and: condiciones }, {
            page: Math.max(1, Number(req.query.page) || 1),
            limit: 30,
            sort: { Fecha_compra: -1 },
        }),
        obtenerAnos(),
    ]);

    res.render('HistorialCompras', {
        IdUsuario: usuario.id,
        compra,
        años,
        SubTotal: compra.docs.flatMap((c) => c.ProductosComprados.map((p) => p.precio * p.cantidad)),
        FiltroPaginado: true,
        Filtro,
        consulta,
        consulta2,
        EstadoFijar: 'ninguno',
    });
};

module.exports.construirQuery = construirQuery;
