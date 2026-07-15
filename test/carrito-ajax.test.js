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
const { esperaJson } = require('../services/carrito');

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

test('esperaJson distingue fetch del carrito de un formulario clásico', () => {
    assert.equal(
        esperaJson({ headers: { accept: 'application/json' } }),
        true
    );
    assert.equal(esperaJson({ headers: {}, xhr: true }), true);
    assert.equal(
        esperaJson({
            headers: {
                accept: 'text/html,application/xhtml+xml',
            },
        }),
        false
    );
    assert.equal(esperaJson({ headers: {} }), false);
});

test('el carrito por fetch sin sesión responde 401 JSON, no una redirección', async () => {
    for (const [ruta, metodo] of [
        ['/cart', 'GET'],
        ['/products-cart', 'POST'],
        ['/products-cart2', 'POST'],
        ['/products-cart/507f1f77bcf86cd799439011?query=add', 'POST'],
        ['/products-cart/507f1f77bcf86cd799439011?query=delete', 'POST'],
    ]) {
        const response = await fetch(`${baseUrl}${ruta}`, {
            method: metodo,
            redirect: 'manual',
            headers: { Accept: 'application/json' },
        });
        assert.equal(response.status, 401, `${metodo} ${ruta}`);
        const cuerpo = await response.json();
        assert.equal(cuerpo.ok, false, `${metodo} ${ruta}`);
        assert.equal(cuerpo.login, '/login/welderstone', `${metodo} ${ruta}`);
    }
});

test('el carrito sin JavaScript conserva la redirección al login', async () => {
    const response = await fetch(`${baseUrl}/products-cart`, {
        method: 'POST',
        redirect: 'manual',
    });
    assert.equal(response.status, 302);
    assert.equal(
        response.headers.get('location'),
        '/login/welderstone'
    );
});
