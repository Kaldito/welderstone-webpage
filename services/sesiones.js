const session = require('express-session');
const Sesion = require('../models/Sesion');

const DURACION_SESION_MS = 14 * 24 * 60 * 60 * 1000;

function fechaExpiracion(datosSesion, duracionMs = DURACION_SESION_MS) {
    const fechaCookie = datosSesion?.cookie?.expires;
    if (fechaCookie) {
        const fecha = new Date(fechaCookie);
        if (!Number.isNaN(fecha.getTime())) return fecha;
    }
    return new Date(Date.now() + duracionMs);
}

function callbackSeguro(callback) {
    return typeof callback === 'function' ? callback : () => {};
}

class AlmacenSesionesMongo extends session.Store {
    constructor({ modelo = Sesion, duracionMs = DURACION_SESION_MS } = {}) {
        super();
        this.modelo = modelo;
        this.duracionMs = duracionMs;
    }

    get(id, callback) {
        const responder = callbackSeguro(callback);

        this.modelo
            .findById(id)
            .lean()
            .exec()
            .then(async (documento) => {
                if (!documento) return null;

                if (new Date(documento.expires).getTime() <= Date.now()) {
                    await this.modelo.deleteOne({ _id: id }).exec();
                    return null;
                }

                try {
                    return JSON.parse(documento.session);
                } catch (error) {
                    // Una sesión dañada no debe autenticar ni romper la petición.
                    await this.modelo.deleteOne({ _id: id }).exec();
                    return null;
                }
            })
            .then(
                (datos) => responder(null, datos),
                (error) => responder(error)
            );
    }

    set(id, datosSesion, callback) {
        const responder = callbackSeguro(callback);
        let serializada;

        try {
            serializada = JSON.stringify(datosSesion);
        } catch (error) {
            responder(error);
            return;
        }

        this.modelo
            .updateOne(
                { _id: id },
                {
                    $set: {
                        session: serializada,
                        expires: fechaExpiracion(
                            datosSesion,
                            this.duracionMs
                        ),
                    },
                },
                { upsert: true }
            )
            .exec()
            .then(
                () => responder(null),
                (error) => responder(error)
            );
    }

    destroy(id, callback) {
        const responder = callbackSeguro(callback);
        this.modelo
            .deleteOne({ _id: id })
            .exec()
            .then(
                () => responder(null),
                (error) => responder(error)
            );
    }

    touch(id, datosSesion, callback) {
        const responder = callbackSeguro(callback);
        this.modelo
            .updateOne(
                { _id: id },
                {
                    $set: {
                        expires: fechaExpiracion(
                            datosSesion,
                            this.duracionMs
                        ),
                    },
                }
            )
            .exec()
            .then(
                () => responder(null),
                (error) => responder(error)
            );
    }
}

function crearConfiguracionSesion({
    secret,
    entorno = process.env.NODE_ENV,
    almacen = new AlmacenSesionesMongo(),
} = {}) {
    if (!secret) {
        throw new Error('Falta la variable de entorno SECRET para las sesiones');
    }

    return {
        secret,
        store: almacen,
        resave: false,
        saveUninitialized: false,
        rolling: true,
        cookie: {
            httpOnly: true,
            sameSite: 'lax',
            secure: entorno === 'production',
            maxAge: DURACION_SESION_MS,
        },
    };
}

async function inicializarAlmacenSesiones() {
    await Sesion.createIndexes();
}

module.exports = {
    AlmacenSesionesMongo,
    DURACION_SESION_MS,
    crearConfiguracionSesion,
    fechaExpiracion,
    inicializarAlmacenSesiones,
};
