const express = require('express');
const router = express.Router();

const facturapi = require('../services/facturapi');
const {
    ErrorValidacion,
    datosVista,
    numero,
    requerido,
    responderConAlerta,
    responderError,
    texto,
} = require('../services/facturapiHelpers');

function enteroEnRango(value, campo, minimo, maximo) {
    const resultado = numero(value, campo, { obligatorio: true });
    if (!Number.isInteger(resultado) || resultado < minimo || resultado > maximo) {
        throw new ErrorValidacion(`${campo} debe estar entre ${minimo} y ${maximo}`);
    }
    return resultado;
}

function agregarSiExiste(objeto, campo, valor) {
    if (valor !== undefined && valor !== '') objeto[campo] = valor;
}

function crearDatosRetencion(body) {
    const impRetenido = {
        monto_ret: numero(body.monto_ret, 'El monto retenido', {
            obligatorio: true,
            minimo: 0,
        }),
        tipo_pago_ret: requerido(body.tipo_pago_ret, 'El tipo de pago retenido'),
        impuesto: requerido(body.impuesto, 'El impuesto retenido'),
    };
    agregarSiExiste(
        impRetenido,
        'base_ret',
        numero(body.base_ret, 'La base retenida', { minimo: 0 })
    );

    const totales = {
        monto_tot_operacion: numero(
            body.monto_tot_operacion,
            'El monto total de la operación',
            { obligatorio: true, minimo: 0 }
        ),
        monto_tot_exent: numero(body.monto_tot_exent, 'El monto total exento', {
            obligatorio: true,
            minimo: 0,
        }),
        imp_retenidos: [impRetenido],
    };
    agregarSiExiste(
        totales,
        'monto_tot_grav',
        numero(body.monto_tot_grav, 'El monto total gravado', { minimo: 0 })
    );
    agregarSiExiste(
        totales,
        'monto_tot_ret',
        numero(body.monto_tot_ret, 'El monto total retenido', { minimo: 0 })
    );

    const datos = {
        customer: requerido(body.idCustomer, 'El cliente'),
        cve_retenc: requerido(body.cve_retenc, 'La clave de retención'),
        periodo: {
            mes_ini: enteroEnRango(body.mes_ini, 'El mes inicial', 1, 12),
            mes_fin: enteroEnRango(body.mes_fin, 'El mes final', 1, 12),
            ejerc: enteroEnRango(body.ejerc, 'El ejercicio', 2000, 2100),
        },
        totales,
    };

    if (datos.periodo.mes_fin < datos.periodo.mes_ini) {
        throw new ErrorValidacion('El mes final no puede ser menor al mes inicial');
    }

    const opcionales = [
        ['fecha_exp', 'fecha_exp'],
        ['desc_retenc', 'desc_retenc'],
        ['folio_int', 'folio_int'],
        ['external_id', 'external_id'],
        ['idempotency_key', 'idempotency_key'],
    ];
    for (const [destino, origen] of opcionales) {
        agregarSiExiste(datos, destino, texto(body[origen]));
    }
    return datos;
}

router.get('/Retenciones', async (req, res) => {
    try {
        const [clientes, retentionSearch] = await Promise.all([
            facturapi.customers.list({ q: '', limit: 100 }),
            facturapi.retentions.list({ limit: 100 }),
        ]);
        const clientesPorId = new Map(
            (clientes.data || []).map((cliente) => [cliente.id, cliente])
        );

        for (const retention of retentionSearch.data || []) {
            const cliente =
                typeof retention.customer === 'string'
                    ? clientesPorId.get(retention.customer)
                    : retention.customer;
            retention.legal_name = cliente?.legal_name || '';
            retention.email = cliente?.email || '';
        }

        return res.render('Retenciones', {
            ...datosVista(req),
            clientes,
            retentionSearch,
        });
    } catch (error) {
        return responderError(
            res,
            error,
            '/FacturaApi',
            'No se pudo cargar la lista de retenciones'
        );
    }
});

router.post('/CrearRetencion', async (req, res) => {
    try {
        await facturapi.retentions.create(crearDatosRetencion(req.body));
        return responderConAlerta(
            res,
            'Retención creada correctamente',
            '/Retenciones/Retenciones'
        );
    } catch (error) {
        return responderError(
            res,
            error,
            '/Retenciones/Retenciones',
            'No se pudo crear la retención'
        );
    }
});

module.exports = router;
module.exports.crearDatosRetencion = crearDatosRetencion;
