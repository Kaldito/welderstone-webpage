const express = require('express');
const router = express.Router();
const { datosVista } = require('../services/facturapiHelpers');

router.get('/Organizaciones', (req, res) => {
    return res.render('Organizaciones', datosVista(req));
});

module.exports = router;
