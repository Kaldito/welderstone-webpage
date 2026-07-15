const mongoose = require('mongoose');
const User = require('../models/User.js');

const ROLES_VALIDOS = [
    'admin',
    'Ventas',
    'Proyectos',
    'Cotizacion',
    'costumer',
    'contador',
];

module.exports = async (req, res) => {
    try {
        const usuarioId = req.body.UsuarioId;
        const nuevoRol = req.body.Roles;

        if (
            !mongoose.isValidObjectId(usuarioId) ||
            !ROLES_VALIDOS.includes(nuevoRol)
        ) {
            return res.status(400).send('Usuario o rol no válido');
        }

        const usuario = await User.findByIdAndUpdate(
            usuarioId,
            { $set: { role: nuevoRol } },
            { runValidators: true }
        );

        if (!usuario) return res.status(404).send('Usuario no encontrado');

        if (req.session?.passport?.user?.id === usuarioId) {
            req.session.passport.user.role = nuevoRol;
        }
        return res.redirect('/PanelUsuarios');
    } catch (error) {
        console.error('No se pudo actualizar el rol:', error);
        return res.status(500).send('No se pudo actualizar el rol');
    }
};
