const test = require('node:test');
const assert = require('node:assert/strict');

Object.assign(process.env, {
    SECRET: 'secreto-solo-para-pruebas',
    GOOGLE_CLIENT_ID: 'google-test',
    GOOGLE_CLIENT_SECRET: 'google-secret-test',
    FACEBOOK_APP_ID: 'facebook-test',
    FACEBOOK_APP_SECRET: 'facebook-secret-test',
    MICROSOFT_APP_ID: 'microsoft-test',
    MICROSOFT_APP_SECRET: 'microsoft-secret-test',
    FACTURAPI_KEY: 'facturapi-test',
    MERCADOPAGO_ACCESS_TOKEN: 'mercadopago-test',
});

const { app } = require('../app');

let server;
let baseUrl;

test.before(async () => {
    server = app.listen(0);
    await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(
    () =>
        new Promise((resolve, reject) =>
            server.close((error) => (error ? reject(error) : resolve()))
        )
);

test('una ruta inexistente responde 404', async () => {
    const response = await fetch(`${baseUrl}/ruta-que-no-existe`, {
        redirect: 'manual',
    });
    assert.equal(response.status, 404);
});

test('las rutas de prueba retiradas ya no quedan colgadas', async () => {
    for (const ruta of ['/Email', '/whatsapp', '/notificar']) {
        const response = await fetch(`${baseUrl}${ruta}`, { redirect: 'manual' });
        assert.equal(response.status, 404, ruta);
    }
});

test('las rutas sensibles frenan al visitante antes de tocar la BD', async () => {
    for (const [ruta, metodo] of [
        ['/PanelUsuarios', 'GET'],
        ['/FacturaApi', 'GET'],
        ['/CarruselImagenes/CarruselImagenes', 'GET'],
        ['/material/borrar/507f1f77bcf86cd799439011', 'POST'],
    ]) {
        const response = await fetch(`${baseUrl}${ruta}`, {
            method: metodo,
            redirect: 'manual',
        });
        assert.equal(response.status, 302, `${metodo} ${ruta}`);
    }
});

test('los borrados ya no se pueden ejecutar mediante GET', async () => {
    for (const ruta of [
        '/material/borrar/507f1f77bcf86cd799439011',
        '/productos/borrar/507f1f77bcf86cd799439011',
    ]) {
        const response = await fetch(`${baseUrl}${ruta}`, { redirect: 'manual' });
        assert.equal(response.status, 404, ruta);
    }
});

test('Express captura rechazos de handlers async', async () => {
    const express = require('express');
    const mini = express();
    mini.get('/fallo', async () => {
        const error = new Error('fallo esperado');
        error.status = 503;
        throw error;
    });
    mini.use((error, req, res, next) => res.status(error.status).send('controlado'));
    const temporal = mini.listen(0);
    await new Promise((resolve) => temporal.once('listening', resolve));
    try {
        const response = await fetch(
            `http://127.0.0.1:${temporal.address().port}/fallo`
        );
        assert.equal(response.status, 503);
        assert.equal(await response.text(), 'controlado');
    } finally {
        await new Promise((resolve) => temporal.close(resolve));
    }
});
