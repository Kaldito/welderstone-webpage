const express = require('express');
const CarruselImagenes = require('../models/CarruselImagenes');
const { subirArchivo } = require('../services/s3');

const router = express.Router();

router.get('/CarruselImagenes', async (req, res) => {
    const Carrusel = await CarruselImagenes.find({});
    return res.render('CarruselImagenes', { Carrusel });
});

router.post('/CarruselAgregar', async (req, res) => {
    const archivos = req.files || {};
    const campos = Array.from({ length: 12 }, (_, indice) =>
        indice === 0 ? 'image' : `image${indice + 1}`
    );
    const cambios = {};

    for (const [indice, campo] of campos.entries()) {
        const archivo = archivos[campo];
        if (!archivo?.data) continue;

        const clave = `Imagenes/carrusel${indice + 1}`;
        cambios[campo] = await subirArchivo(
            clave,
            archivo.data,
            archivo.mimetype
        );
    }

    if (Object.keys(cambios).length > 0) {
        await CarruselImagenes.updateOne(
            { carrusel: 'aaron' },
            { $set: cambios },
            { upsert: true }
        );
    }

    return res.redirect('/CarruselImagenes/CarruselImagenes');
});

module.exports = router;
