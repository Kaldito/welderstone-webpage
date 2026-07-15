require('dotenv').config();
const Facturapi = require('facturapi');

// Instancia única de FacturAPI. La key vive en .env (FACTURAPI_KEY),
// antes estaba hardcodeada en cada controller.
const facturapi = new Facturapi(process.env.FACTURAPI_KEY);

module.exports = facturapi;
