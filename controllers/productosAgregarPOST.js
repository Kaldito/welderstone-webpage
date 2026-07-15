const Producto = require('../models/Productos.js');
const Material = require('../models/materiales.js');
const path = require('path');
const AWS = require('aws-sdk');
const { calcularPrecio } = require('../services/precios');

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

        // Configurar y subir imágenes a AWS S3
        AWS.config.update({
            accessKeyId: process.env.accessKeyId,
            secretAccessKey: process.env.secretAccessKey,
        });
        const s3 = new AWS.S3();

        const uploadImage = async (image, key) => {
            const uploadParams = {
                Bucket: 'welderstonebucket',
                Key: 'Imagenes/' + key,
                Body: image.data,
            };
            return s3.upload(uploadParams).promise();
        };

        if (req.files && req.files.image) {
            const mainImage = req.files.image;
            const mainImageKey = `${req.body.Codigo}${mainImage.name}`;
            await uploadImage(mainImage, mainImageKey);
            nuevoProducto.image = `https://welderstonebucket.s3.us-west-1.amazonaws.com/Imagenes/${mainImageKey}`;
        }

        const additionalImages = [];
        const keys = Object.keys(req.files || {});
        for (let i = 2; i <= keys.length; i++) {
            const imageKey = `image${i}`;
            if (req.files[imageKey]) {
                const image = req.files[imageKey];
                const imageName = `${req.body.Codigo}${image.name}`;
                await uploadImage(image, imageName);
                additionalImages.push(`https://welderstonebucket.s3.us-west-1.amazonaws.com/Imagenes/${imageName}`);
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

