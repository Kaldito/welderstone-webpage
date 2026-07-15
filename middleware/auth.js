const Cart = require('../models/Cart');

// Deja los datos del usuario disponibles en TODAS las vistas (res.locals).
// Sustituye a global.cantidad, que compartía el contador del carrito entre
// todos los usuarios conectados al servidor.
async function localesUsuario(req, res, next) {
    const user = req.session?.passport?.user;
    res.locals.roles = user?.role || 'viewer';
    res.locals.loggedIn = user !== undefined;
    res.locals.IdUsuario = user?.id;
    res.locals.cantidad = user
        ? await Cart.countDocuments({ UsuarioId: user.id })
        : 0;
    next();
}

// Exige sesión iniciada; si no hay, manda al login.
function conSesion(req, res, next) {
    if (req.session?.passport?.user !== undefined) {
        return next();
    }
    res.redirect('/login/welderstone');
}

// Exige uno de los roles indicados: conRol('admin', 'Ventas', ...)
function conRol(...rolesPermitidos) {
    return (req, res, next) => {
        const role = req.session?.passport?.user?.role;
        if (rolesPermitidos.includes(role)) {
            return next();
        }
        res.redirect('/');
    };
}

module.exports = { localesUsuario, conSesion, conRol };
