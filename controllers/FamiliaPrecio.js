const { ajustarPreciosMateriales } = require('../services/ajusteMateriales');

module.exports = async (req, res) => {
    try {
        await ajustarPreciosMateriales({
            campo: 'Familia',
            grupo: req.body.FamiliaPrecio,
            modo: req.body.FamiliaPrecioEleccion,
            valor: req.body.porcentaje,
            accion: req.body.accion,
        });
        return res.redirect('/materiales/true');
    } catch (error) {
        if (error instanceof TypeError) {
            return res.status(400).send(error.message);
        }
        throw error;
    }
};
