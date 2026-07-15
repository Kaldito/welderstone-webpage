const Cotizaciones = require('../models/cotizaciones');
const { generarPdfCotizacion } = require('../services/pdf');

// Detalle de una cotización para el panel. Genera/actualiza el PDF de paso
// (la construcción del documento vive en services/pdf.js).
module.exports = async (req, res) => {
    const IdTransaccion = req.query.IdTrans;

    const cotizacion = await Cotizaciones.findOne({
        Id_transaccion: IdTransaccion,
    });
    if (!cotizacion) {
        return res.redirect('/CotizacionesHistorial');
    }

    await generarPdfCotizacion(IdTransaccion);

    const role = req.session.passport.user.role;
    const IdUsuario = req.session.passport.user.id;
    const cotizaciones = await Cotizaciones.find({});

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
