const Cotizaciones = require('../models/cotizaciones');
const { generarPdfCotizacion } = require('../services/pdf');

// Detalle de una cotización para el panel. Genera/actualiza el PDF de paso
// (la construcción del documento vive en services/pdf.js).
module.exports = async (req, res) => {
    const IdTransaccion = req.query.IdTrans;
    const usuario = req.session.passport.user;
    const filtroAcceso =
        usuario.role === 'admin' ? {} : { Id_usuario: usuario.id };

    const cotizacion = await Cotizaciones.findOne({
        Id_transaccion: IdTransaccion,
        ...filtroAcceso,
    });
    if (!cotizacion) {
        return res.redirect('/CotizacionesHistorial');
    }

    await generarPdfCotizacion(IdTransaccion, filtroAcceso);

    const role = usuario.role;
    const IdUsuario = usuario.id;
    const cotizaciones = await Cotizaciones.find(filtroAcceso);

    res.render('cotizacionProducto', {
        IdUsuario,
        cotizaciones,
        roles: role,
        loggedIn: true,
        IdTransaccion,
        NumeroCliente: cotizacion.Telefono,
        ProductosComprados: cotizacion.ProductosComprados,
    });
};
