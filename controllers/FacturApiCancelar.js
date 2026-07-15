const facturapi = require('../services/facturapi');

module.exports =async (req,res)=>{

    const invoice = await facturapi.invoices.cancel(req.body.facturaID,{ motive:req.body.motivo  });
    res.send(`<script>alert("¡Factura cancelada con éxito!"); window.location.href="/FacturApiFactura";</script>`);
}
