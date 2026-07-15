const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const session = require('express-session');
const Sesion = require('../models/Sesion');
const {
    AlmacenSesionesMongo,
    DURACION_SESION_MS,
    crearConfiguracionSesion,
} = require('../services/sesiones');

function consulta(ejecutar) {
    return {
        lean() {
            return this;
        },
        exec() {
            return Promise.resolve().then(ejecutar);
        },
    };
}

class ModeloSesionFalso {
    constructor() {
        this.documentos = new Map();
    }

    findById(id) {
        return consulta(() => {
            const documento = this.documentos.get(id);
            return documento ? structuredClone(documento) : null;
        });
    }

    updateOne(filtro, actualizacion, opciones = {}) {
        return consulta(() => {
            const anterior = this.documentos.get(filtro._id);
            if (!anterior && !opciones.upsert) return { matchedCount: 0 };

            this.documentos.set(filtro._id, {
                _id: filtro._id,
                ...(anterior || {}),
                ...structuredClone(actualizacion.$set),
            });
            return { matchedCount: anterior ? 1 : 0 };
        });
    }

    deleteOne(filtro) {
        return consulta(() => ({
            deletedCount: this.documentos.delete(filtro._id) ? 1 : 0,
        }));
    }
}

function abrirServidor(app) {
    const servidor = app.listen(0);
    return new Promise((resolve, reject) => {
        servidor.once('listening', () => resolve(servidor));
        servidor.once('error', reject);
    });
}

function cerrarServidor(servidor) {
    return new Promise((resolve, reject) =>
        servidor.close((error) => (error ? reject(error) : resolve()))
    );
}

function crearAppPrueba(almacen) {
    const app = express();
    app.use(
        session(
            crearConfiguracionSesion({
                secret: 'secreto-de-prueba-con-suficiente-longitud',
                entorno: 'test',
                almacen,
            })
        )
    );
    app.get('/guardar', (req, res) => {
        req.session.usuario = { id: 'usuario-1', role: 'admin' };
        res.sendStatus(204);
    });
    app.get('/leer', (req, res) => {
        res.json({ usuario: req.session.usuario || null });
    });
    return app;
}

test('la configuración crea una cookie persistente y segura en producción', () => {
    const almacen = new ModeloSesionFalso();
    const configuracion = crearConfiguracionSesion({
        secret: 'secreto',
        entorno: 'production',
        almacen,
    });

    assert.equal(configuracion.store, almacen);
    assert.equal(configuracion.resave, false);
    assert.equal(configuracion.saveUninitialized, false);
    assert.equal(configuracion.rolling, true);
    assert.equal(configuracion.cookie.httpOnly, true);
    assert.equal(configuracion.cookie.sameSite, 'lax');
    assert.equal(configuracion.cookie.secure, true);
    assert.equal(configuracion.cookie.maxAge, DURACION_SESION_MS);
});

test('la sesión sobrevive al reinicio simulado de Express', async () => {
    const modelo = new ModeloSesionFalso();
    const primerAlmacen = new AlmacenSesionesMongo({ modelo });
    const primerServidor = await abrirServidor(crearAppPrueba(primerAlmacen));
    const primeraUrl = `http://127.0.0.1:${primerServidor.address().port}`;

    const guardado = await fetch(`${primeraUrl}/guardar`);
    const cookie = guardado.headers.get('set-cookie').split(';')[0];
    assert.equal(guardado.status, 204);
    assert.equal(modelo.documentos.size, 1);
    await cerrarServidor(primerServidor);

    const segundoAlmacen = new AlmacenSesionesMongo({ modelo });
    const segundoServidor = await abrirServidor(crearAppPrueba(segundoAlmacen));
    const segundaUrl = `http://127.0.0.1:${segundoServidor.address().port}`;

    try {
        const lectura = await fetch(`${segundaUrl}/leer`, {
            headers: { cookie },
        });
        assert.deepEqual(await lectura.json(), {
            usuario: { id: 'usuario-1', role: 'admin' },
        });
    } finally {
        await cerrarServidor(segundoServidor);
    }
});

test('las sesiones vencidas o dañadas dejan de autenticar', async () => {
    const modelo = new ModeloSesionFalso();
    modelo.documentos.set('vencida', {
        _id: 'vencida',
        session: JSON.stringify({ usuario: 'anterior' }),
        expires: new Date(Date.now() - 1000),
    });
    modelo.documentos.set('danada', {
        _id: 'danada',
        session: '{json-invalido',
        expires: new Date(Date.now() + 10000),
    });
    const almacen = new AlmacenSesionesMongo({ modelo });

    const leer = (id) =>
        new Promise((resolve, reject) =>
            almacen.get(id, (error, datos) =>
                error ? reject(error) : resolve(datos)
            )
        );

    assert.equal(await leer('vencida'), null);
    assert.equal(await leer('danada'), null);
    assert.equal(modelo.documentos.size, 0);
});

test('MongoDB tiene un índice TTL para limpiar sesiones vencidas', () => {
    const indice = Sesion.schema
        .indexes()
        .find(([campos]) => campos.expires === 1);

    assert.ok(indice);
    assert.equal(indice[1].expireAfterSeconds, 0);
});
