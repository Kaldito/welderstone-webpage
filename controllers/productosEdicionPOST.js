const Producto = require('../models/Productos.js');
const Cart = require('../models/Cart');
const AWS = require('aws-sdk');
const { calcularPrecio, sincronizarCarritos } = require('../services/precios');

// Junta las especificaciones fijas del formulario con las agregadas
// dinámicamente (hiddenEspecificacionesNombre[i]/Desc[i]) en arrays paralelos.
function unirEspecificaciones(body) {
    const normalizar = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
    const nombres = normalizar(body.especificacionesNombre);
    const descs = normalizar(body.especificacionesDesc);

    const dinNombres = {};
    const dinDescs = {};
    Object.keys(body).forEach((key) => {
        const m = key.match(/^hiddenEspecificaciones(Nombre|Desc)\[(.*?)\]$/);
        if (m) {
            (m[1] === 'Nombre' ? dinNombres : dinDescs)[m[2]] = body[key];
        }
    });

    Object.keys(dinNombres)
        .sort((a, b) => a - b)
        .forEach((i) => {
            if (dinNombres[i] && dinDescs[i]) {
                nombres.push(dinNombres[i]);
                descs.push(dinDescs[i]);
            }
        });

    return { nombres, descs };
}

module.exports = async (req, res) => {
    try {
        const id = req.body.id;
        const numero = (v) => {
            const n = parseFloat(v);
            return isNaN(n) ? undefined : n;
        };

        // --- 1. Todos los campos simples en UN solo update (antes ~10 updateOne) ---
        const set = {};
        if (req.body.Familia) set.Familia = req.body.Familia;
        if (req.body.descripcion !== '') set.descripcion = req.body.descripcion;
        if (req.body.Codigo !== '') set.Codigo = req.body.Codigo;
        if (req.body.unidad !== '') set.unidad = req.body.unidad;
        if (req.body.nombre !== '') set.nombre = req.body.nombre;
        if (numero(req.body.ManoObGeneral) !== undefined) set.ManoObGeneral = numero(req.body.ManoObGeneral);
        if (numero(req.body.HerramientaMenor) !== undefined) set.HerramientaMenor = numero(req.body.HerramientaMenor);
        if (numero(req.body.PorcentajeGeneral) !== undefined) set.PorcentajeGeneral = numero(req.body.PorcentajeGeneral);
        if (numero(req.body.Iva) !== undefined) set.iva = numero(req.body.Iva);
        set.Activo = req.body.Activo === 'true';

        const especificaciones = unirEspecificaciones(req.body);
        set.especificacionesNombre = especificaciones.nombres;
        set.especificacionesDesc = especificaciones.descs;

        // BOM nuevo desde el formulario (solo cantidades > 0)
        const materialIds = [].concat(req.body['MaterialesProductos[_id][]'] || []);
        const cantidades = [].concat(req.body['MaterialesProductos[cantidad][]'] || []);
        const nuevosMateriales = [];
        for (let i = 0; i < materialIds.length; i++) {
            const cantidad = parseFloat(cantidades[i]) || 0;
            if (cantidad > 0) {
                nuevosMateriales.push({ material: materialIds[i], cantidad });
            }
        }
        set.MaterialesProductos = nuevosMateriales;

        await Producto.updateOne({ _id: id }, { $set: set });

        // --- 2. Recalcular precio con el BOM/porcentajes ya guardados y
        //        reflejarlo en carritos (nombre incluido) ---
        const producto = await Producto.findOne({ _id: id }).populate(
            'MaterialesProductos.material',
            'PrecioUnitario'
        );
        const precioFinal = calcularPrecio(producto);
        await Producto.updateOne({ _id: id }, { $set: { precio: precioFinal } });
        await sincronizarCarritos(producto, precioFinal);
        await Cart.updateMany(
            { idProducto: id },
            { $set: { nombre: producto.nombre } }
        );

        // --- 3. Imágenes ---
        AWS.config.update({
            accessKeyId: process.env.accessKeyId,
            secretAccessKey: process.env.secretAccessKey,
        });
        const s3 = new AWS.S3();
        const subirImagen = async (image, key) => {
            const uploadParams = {
                Bucket: 'welderstonebucket',
                Key: 'Imagenes/' + key,
                Body: image.data,
            };
            await s3.upload(uploadParams).promise();
            return 'https://welderstonebucket.s3.us-west-1.amazonaws.com/Imagenes/' + key;
        };

        // Imagen principal nueva (si se subió)
        if (req.files && req.files.image) {
            try {
                const url = await subirImagen(req.files.image, id + req.files.image.name);
                await Producto.updateOne({ _id: id }, { $set: { image: url } });
                await Cart.updateMany({ idProducto: id }, { $set: { image: url } });
            } catch (error) {
                console.error('Error subiendo imagen principal a S3:', error);
            }
        }

        // Imágenes adicionales: se reconstruye image2 con las conservadas
        // (hidden inputs) más las recién subidas
        try {
            const conservadas = [].concat(req.body.image2 || []);
            await Producto.updateOne({ _id: id }, { $set: { image2: conservadas } });

            if (req.files && req.files.image2) {
                const archivos = [].concat(req.files.image2);
                const nuevas = [];
                for (const image of archivos) {
                    if (image && image.data) {
                        nuevas.push(await subirImagen(image, id + image.name));
                    }
                }
                if (nuevas.length > 0) {
                    await Producto.updateOne(
                        { _id: id },
                        { $push: { image2: { $each: nuevas } } }
                    );
                }
            }
        } catch (error) {
            console.error('Error subiendo imágenes adicionales a S3:', error);
        }

        res.redirect('/productos');
    } catch (error) {
        console.error('Error al editar producto:', error);
        res.redirect('/productos');
    }
};
