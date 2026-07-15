const Compra = require('../models/compra');
module.exports = async (req, res) => {
    const permitidos = ['Pendiente', 'Enviado', 'Entregado'];
    if (permitidos.includes(req.body.estatus)) {
        await Compra.updateOne(
            { Id_transaccion: req.body.Busqueda },
            { $set: { EstatusEnvio: req.body.estatus } }
        );
    }
    res.redirect('/envios');
};
