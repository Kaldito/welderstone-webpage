const Material = require('../models/materiales.js');
const { recalcularPorMateriales } = require('./precios');

const CAMPOS_VALIDOS = new Set(['Familia', 'SubFam']);
const MODOS_VALIDOS = new Set(['PorcentajeEleccion', 'FijoEleccion']);
const ACCIONES_VALIDAS = new Set(['incrementar', 'reducir']);

function validarAjuste({ campo, grupo, modo, valor, accion }) {
    const numero = Number(valor);
    if (!CAMPOS_VALIDOS.has(campo) || !String(grupo || '').trim()) {
        throw new TypeError('El grupo de materiales no es válido');
    }
    if (!MODOS_VALIDOS.has(modo) || !ACCIONES_VALIDAS.has(accion)) {
        throw new TypeError('El tipo de ajuste no es válido');
    }
    if (!Number.isFinite(numero) || numero <= 0) {
        throw new TypeError('El valor del ajuste debe ser mayor que cero');
    }
    if (modo === 'PorcentajeEleccion' && accion === 'reducir' && numero > 100) {
        throw new TypeError('La reducción porcentual no puede superar 100');
    }
    return numero;
}

async function ajustarPreciosMateriales(datos) {
    const valor = validarAjuste(datos);
    const filtro = { [datos.campo]: String(datos.grupo).trim() };
    const operacion =
        datos.modo === 'PorcentajeEleccion'
            ? {
                $mul: {
                    PrecioUnitario:
                        datos.accion === 'incrementar'
                            ? 1 + valor / 100
                            : 1 - valor / 100,
                },
            }
            : {
                $inc: {
                    PrecioUnitario:
                        datos.accion === 'incrementar' ? valor : -valor,
                },
            };

    await Material.updateMany(filtro, operacion);
    const materiales = await Material.find(filtro).select('_id PrecioUnitario');
    if (!materiales.length) return 0;

    await Material.bulkWrite(
        materiales.map((material) => ({
            updateOne: {
                filter: { _id: material._id },
                update: {
                    $set: {
                        PrecioUnitario: Math.max(
                            0,
                            Math.round(Number(material.PrecioUnitario) * 100) /
                                100
                        ),
                    },
                },
            },
        }))
    );
    await recalcularPorMateriales(materiales.map((material) => material._id));
    return materiales.length;
}

module.exports = { ajustarPreciosMateriales, validarAjuste };
