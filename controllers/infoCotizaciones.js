const Cotizacion = require('../models/cotizaciones');

// Actualiza los datos de contacto de una cotización desde el popup del
// historial. Solo campos permitidos (antes hacía $set de todo req.body,
// sin autenticación: cualquiera podía reescribir precios o dueño).
const CAMPOS_PERMITIDOS = [
    'NombreYApellidos',
    'Direccion',
    'Departamento',
    'Ciudad',
    'Estado',
    'Telefono',
    'CodigoPostal',
    'Extra',
    'EstatusEnvio',
];

module.exports = async (req, res) => {
    const set = {};
    for (const campo of CAMPOS_PERMITIDOS) {
        if (req.body[campo] !== undefined && req.body[campo] !== '') {
            set[campo] = req.body[campo];
        }
    }

    if (req.body.Busqueda && Object.keys(set).length > 0) {
        await Cotizacion.updateOne(
            { Id_transaccion: req.body.Busqueda },
            { $set: set }
        );
    }

    res.redirect('/CotizacionesHistorial');
};
