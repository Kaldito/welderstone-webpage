const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');

const LIMITE = 18;
const PROYECCION = {
    MaterialesProductos: 0,
    image2: 0,
    especificacionesDesc: 0,
    especificacionesNombre: 0,
};

const escapeRegex = (texto) =>
    String(texto || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function renderTienda(req, res, opciones = {}) {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const filtro = opciones.filtro || 'all';
        const busqueda = String(opciones.busqueda ?? req.query.busqueda ?? '').trim();
        const query = { Activo: true };

        if (filtro !== 'all') query.familia = filtro;
        if (busqueda) {
            query.nombre = { $regex: escapeRegex(busqueda), $options: 'i' };
        }

        const resultado = await Producto.paginate(query, {
            page,
            limit: LIMITE,
            select: PROYECCION,
            sort: { createdAt: -1, _id: -1 },
            lean: true,
        });

        const usuarioId = req.session?.passport?.user?.id;
        const cart = usuarioId
            ? await Cart.find({ UsuarioId: usuarioId }).lean()
            : [];

        let basePaginacion = filtro === 'all'
            ? '/tienda'
            : `/tienda/busqueda/${encodeURIComponent(filtro)}`;
        if (busqueda) {
            basePaginacion += `?busqueda=${encodeURIComponent(busqueda)}`;
        }

        res.render('tienda', {
            productos: resultado.docs,
            cart,
            filtro,
            busqueda,
            currentPage: resultado.page,
            totalPages: resultado.totalPages,
            basePaginacion,
            HayProductoUsuario: cart.length,
        });
    } catch (error) {
        console.error('Error al cargar la tienda:', error);
        res.status(500).send('Error interno del servidor');
    }
}

module.exports = (req, res) => renderTienda(req, res);
module.exports.renderTienda = renderTienda;
module.exports.escapeRegex = escapeRegex;
module.exports.LIMITE = LIMITE;
