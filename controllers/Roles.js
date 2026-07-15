const User = require('../models/User.js');

module.exports = async (req, res) => {
    // Solo un admin puede cambiar roles; antes este POST estaba abierto
    // a cualquier usuario con sesión (o sin ella).
    const role = req.session?.passport?.user?.role;
    if (role !== 'admin') {
        return res.redirect('/');
    }

    await User.updateOne(
        { googleId: req.body.UsuarioId },
        { $set: { role: req.body.Roles } }
    );

    res.redirect('/PanelUsuarios');
};
