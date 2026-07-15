const Producto = require('../models/Productos.js');
const Material = require('../models/materiales.js');
const { calcularPrecio } = require('../services/precios');
const { subirImagen } = require('../services/s3');

module.exports = async (req, res) => {
    try {
        // Nombre y código son obligatorios
        if (!req.body.nombre || !req.body.Codigo) {
            return res.send(
                `<script>alert('El nombre y el código del artículo son obligatorios');window.location.href='/productos';</script>`
            );
        }

        // Validar si el nombre o Código ya existen en una sola consulta
        const existeProducto = await Producto.findOne({
            $or: [{ nombre: req.body.nombre }, { Codigo: req.body.Codigo }],
        });

        if (existeProducto) {
            return res.send(
                `<script>alert('¡Este código o nombre ya está en uso!');window.location.href='/productos';</script>`
            );
        }

        // Preparar los materiales del producto usando referencias por _id
        // ([].concat: con un solo renglón el form manda string, no array)
        const MaterialesProductos = [];
        const idsMateriales = [].concat(req.body['MaterialesProductos[_id]'] || []);
        const cantidades = [].concat(req.body['MaterialesProductos[cantidad]'] || []);

        for (let i = 0; i < idsMateriales.length; i++) {
            const cantidad = Number(cantidades[i]);
            if (cantidad > 0) {
                const material = await Material.findById(idsMateriales[i]);
                if (material) {
                    MaterialesProductos.push({
                        material: material._id, // Referencia al ID del material
                        cantidad: cantidad,
                    });
                } else {
                    console.log(`Material con _id ${idsMateriales[i]} no encontrado.`);
                }
            }
        }

        // Crear el producto con los datos iniciales
        const nuevoProducto = new Producto({
            IdProducto: req.body.IdProducto || req.body.Codigo, // Usa Codigo como fallback
            nombre: req.body.nombre,
            Codigo: req.body.Codigo,
            descripcion: req.body.descripcion,
            unidad: req.body.unidad,
            MaterialesProductos: MaterialesProductos, // Asegúrate de que sea 'materialesProductos'
            familia: req.body.familia || [],
            ManoObGeneral: Number(req.body.ManoObGeneral) || 0,
            HerramientaMenor: Number(req.body.HerramientaMenor) || 0,
            PorcentajeGeneral: Number(req.body.PorcentajeGeneral) || 0,
            especificacionesNombre: req.body.especificacionesNombre || [],
            especificacionesDesc: req.body.especificacionesDesc || [],
            iva: Number(req.body.iva) || 0,
            Activo: false, // Cambia a true si deseas que esté activo por defecto
        });

        // Calcular el precio del producto
        const productoConMateriales = await nuevoProducto.populate('MaterialesProductos.material');
        nuevoProducto.precio = calcularPrecio(productoConMateriales);

        // Guardar el producto en la base de datos
        await nuevoProducto.save();

        if (req.files && req.files.image) {
            const mainImage = req.files.image;
            nuevoProducto.image = await subirImagen(
                req.body.Codigo,
                mainImage
            );
        }

        const additionalImages = [];
        const keys = Object.keys(req.files || {}).filter((key) =>
            /^image\d+$/.test(key)
        );
        for (const imageKey of keys) {
            const archivos = [].concat(req.files[imageKey]);
            for (const image of archivos) {
                additionalImages.push(
                    await subirImagen(req.body.Codigo, image)
                );
            }
        }
        nuevoProducto.image2 = additionalImages;

        // Actualizar el producto con las imágenes
        await nuevoProducto.save();

        res.redirect('/productos');
    } catch (error) {
        console.error('Error al agregar producto:', error);
        res.status(500).send('Error al procesar la solicitud');
    }
};
