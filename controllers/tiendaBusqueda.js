module.exports = (req, res) => {
    const busqueda = String(req.body.busqueda || '').trim();
    const destino = busqueda
        ? `/tienda?busqueda=${encodeURIComponent(busqueda)}`
        : '/tienda';
    res.redirect(destino);
};
