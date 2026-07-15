const facturapi = require('../services/facturapi');
const { datosVista, responderError } = require('../services/facturapiHelpers');

module.exports = async (req, res) => {
    try {
        const product_id = req.params.id;
        const product = await facturapi.products.retrieve(product_id);
        if (!product.taxes?.length) product.taxes = [{}];
        if (!product.local_taxes?.length) product.local_taxes = [{}];
        product.taxes[0].withholding = product.taxes[0].withholding === true;
        product.local_taxes[0].withholding =
            product.local_taxes[0].withholding === true;

        return res.render('FacturApiEditarProductos', {
            ...datosVista(req),
            product_id,
            product,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturApiProductos',
            'No se pudo cargar el producto'
        );
    }
};
