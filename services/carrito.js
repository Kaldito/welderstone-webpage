const Cart = require('../models/Cart');

// true cuando la petición viene del fetch del carrito y espera JSON en vez
// de una redirección (los formularios sin JavaScript siguen redirigiendo).
function esperaJson(req) {
    return Boolean(
        req.xhr || (req.headers.accept || '').includes('application/json')
    );
}

// Estado resumido del carrito del usuario: renglones (globo del navbar)
// y total en dinero. Se manda en cada respuesta AJAX para que la página
// pinte los números sin recargar.
async function resumenCarrito(usuarioId) {
    const renglones = await Cart.find({ UsuarioId: usuarioId }).lean();
    return {
        lineas: renglones.length,
        total: renglones.reduce(
            (suma, renglon) =>
                suma + (renglon.precio || 0) * (renglon.amount || 0),
            0
        ),
    };
}

module.exports = { esperaJson, resumenCarrito };
