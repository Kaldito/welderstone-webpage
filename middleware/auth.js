const Cart = require('../models/Cart');
const { esperaJson } = require('../services/carrito');

function usuarioActual(req) {
    return req.user || req.session?.passport?.user;
}

// Deja los datos del usuario disponibles en TODAS las vistas (res.locals).
// Sustituye a global.cantidad, que compartía el contador del carrito entre
// todos los usuarios conectados al servidor.
async function localesUsuario(req, res, next) {
    try {
        const user = usuarioActual(req);
        res.locals.roles = user?.role || 'viewer';
        res.locals.loggedIn = Boolean(user);
        res.locals.IdUsuario = user?.id;
        res.locals.cantidad = user
            ? await Cart.countDocuments({ UsuarioId: user.id })
            : 0;
        return next();
    } catch (error) {
        return next(error);
    }
}

// Exige sesión iniciada; si no hay, manda al login. Las peticiones AJAX
// reciben 401 JSON (una redirección devolvería el HTML del login al fetch).
function conSesion(req, res, next) {
    if (usuarioActual(req)) {
        return next();
    }
    if (esperaJson(req)) {
        return res
            .status(401)
            .json({ ok: false, error: 'sesion', login: '/login/welderstone' });
    }
    res.redirect('/login/welderstone');
}

// Exige uno de los roles indicados: conRol('admin', 'Ventas', ...)
function conRol(...rolesPermitidos) {
    return (req, res, next) => {
        const role = usuarioActual(req)?.role;
        if (rolesPermitidos.includes(role)) {
            return next();
        }
        res.redirect('/');
    };
}

module.exports = { conRol, conSesion, localesUsuario, usuarioActual };
