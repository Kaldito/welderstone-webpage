const Cotizacion = require('../models/cotizaciones.js');
const Años = require('../models/Años');

// Filtros del historial de cotizaciones. Unifica los antiguos
// FiltrosCotizaciones (fechas) y FiltrosCotizaciones2 (búsquedas), que eran
// ~500 líneas de copy-paste con bugs (SubTotal no pasaba `cotizaciones` a la
// vista, la paginación por año renderizaba la vista equivocada y el filtro
// por año comparaba número contra string).
// Atiende el POST inicial de los formularios y el GET de paginación.

const escapeRegex = (texto) =>
    String(texto).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function construirQuery(Filtro, consulta, consulta2) {
    const haceDias = (n) => {
        const d = new Date();
        d.setDate(d.getDate() - n);
        return d;
    };

    switch (Filtro) {
        case '1mes':
            return { Fecha_compra: { $gt: haceDias(30) } };
        case '2meses':
            return { Fecha_compra: { $gt: haceDias(60), $lt: haceDias(30) } };
        case '3meses':
            return { Fecha_compra: { $gt: haceDias(90), $lt: haceDias(60) } };
        case 'NombreProducto':
            return {
                ProductosComprados: {
                    $elemMatch: { nombre: { $regex: escapeRegex(consulta) } },
                },
            };
        case 'IdTrans':
            return { Id_transaccion: { $regex: escapeRegex(consulta) } };
        case 'NombreCliente':
            return { NombreYApellidos: { $regex: escapeRegex(consulta) } };
        case 'Precio':
            return {
                ProductosComprados: {
                    $elemMatch: {
                        precio: { $gt: Number(consulta), $lt: Number(consulta2) },
                    },
                },
            };
        case 'SubTotal':
            return {
                PrecioTotal: { $gt: Number(consulta), $lt: Number(consulta2) },
            };
        default:
            // Filtro por año (llega como string desde el form)
            return {
                $expr: { $eq: [{ $year: '$Fecha_compra' }, Number(Filtro)] },
            };
    }
}

module.exports = async (req, res) => {
    if (req.session?.passport?.user === undefined) {
        return res.redirect('/');
    }

    const role = req.session.passport.user.role;
    const IdUsuario = req.session.passport.user.id;
    const page = req.query.page || 1;

    // POST inicial (formularios) o GET de paginación (query params)
    const Filtro =
        req.body.FiltroHistorial || req.body.Filtro2 || req.query.Filtro;
    const consulta =
        req.body.busqueda ?? req.body.BusquedaPrecios ?? req.query.consulta;
    const consulta2 = req.body.BusquedaPrecios2 ?? req.query.consulta2;

    const añocreado = await Años.find({});
    const { años } = añocreado[0];

    const cotizaciones = await Cotizacion.paginate(
        construirQuery(Filtro, consulta, consulta2),
        { page, limit: 30 }
    );

    res.render('CotizacionesHistorial', {
        IdUsuario,
        cotizaciones,
        roles: role,
        loggedIn: true,
        años,
        FiltroPaginado: true,
        Filtro,
        consulta,
        consulta2,
    });
};
