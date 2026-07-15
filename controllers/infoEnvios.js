const Compra = require('../models/compra');

module.exports = async (req, res) => {
    const usuario = req.session.passport.user;
    const esStaff = usuario.role === 'admin' || usuario.role === 'Ventas';
    const permitidos = [
        'NombreYApellidos', 'Direccion', 'Departamento', 'Ciudad', 'Estado',
        'Telefono', 'CodigoPostal', 'Extra',
        ...(esStaff ? ['EstatusEnvio'] : []),
    ];
    const cambios = {};
    for (const campo of permitidos) {
        if (req.body[campo] !== undefined) cambios[campo] = req.body[campo];
    }
    const filtro = { Id_transaccion: req.body.Busqueda };
    if (!esStaff) filtro.Id_usuario = usuario.id;
    await Compra.updateOne(
        filtro,
        { $set: cambios }
    );
    res.redirect('/HistorialCompras');
};
