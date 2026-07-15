// ---------------- PACKAGES ---------------- //
require('dotenv').config();
const dns = require('dns');

// Algunos routers (incluido el GPON local) rechazan consultas SRV de Node.
// Si DNS_SERVERS está configurado, c-ares usa esos resolvedores para Atlas.
const dnsServers = process.env.DNS_SERVERS
    ?.split(',')
    .map((server) => server.trim())
    .filter(Boolean);
if (dnsServers?.length) dns.setServers(dnsServers);

const express = require('express');
require('express-async-errors');
const mongoose = require('mongoose');
const fileUpload = require('express-fileupload');
const session = require('express-session');
const {
    crearConfiguracionSesion,
    inicializarAlmacenSesiones,
} = require('./services/sesiones');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const cors = require('cors');
// ---------------- MODELS ---------------- //
const User = require('./models/User.js');
const path = require('path');




// -------------- MIDDLEWARE -------------- //
function nocache(req, res, next) {
    /// function used to remove cache anywhere needed
    res.header('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.header('Expires', '-1');
    res.header('Pragma', 'no-cache');
    next();
}

// ---------------- APP CONFIG ---------------- //
const app = express();
const appBaseUrl = (process.env.APP_BASE_URL || 'http://localhost:3000').replace(
    /\/+$/,
    ''
);

if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(
    fileUpload({
        abortOnLimit: true,
        limits: { fileSize: 10 * 1024 * 1024 },
    })
);
app.use(cors());
app.set('view engine', 'ejs');
// app.use(expressLayouts)

// -------------- SESSION CONFIG -------------- //
app.use(session(crearConfiguracionSesion({ secret: process.env.SECRET })));

app.use(passport.initialize());
app.use(passport.session());

// roles, loggedIn, IdUsuario y cantidad (carrito) disponibles en todas las vistas
const { localesUsuario, conSesion, conRol } = require('./middleware/auth');
app.use(localesUsuario);
const accesoFacturacion = conRol('admin', 'contador');
const accesoCatalogoInterno = conRol(
    'admin',
    'Cotizacion',
    'Ventas',
    'Proyectos'
);
const edicionMateriales = conRol('admin', 'Cotizacion');
const edicionProductos = conRol('admin', 'Proyectos');

// -------------- PASSPORT CONFIG -------------- //
passport.use(User.createStrategy());
passport.serializeUser(function (user, cb) {
    process.nextTick(function () {
        return cb(null, {
            id: user.id,
            username: user.username,
            role: user.role,
            picture: user.picture,
        });
    });
});

passport.deserializeUser(async function (user, cb) {
    try {
        const usuarioActual = await User.findById(user.id)
            .select('username role')
            .lean();
        if (!usuarioActual) return cb(null, false);

        Object.assign(user, {
            username: usuarioActual.username,
            role: usuarioActual.role,
        });
        return cb(null, user);
    } catch (error) {
        return cb(error);
    }
});

async function completarUsuarioSocial(error, user, profile, campoId, done) {
    if (error) return done(error);
    if (!user) return done(new Error('No se pudo crear el usuario social'));

    try {
        if (user.role === undefined) {
            user.username = profile.displayName;
            user.role = 'costumer';
            await User.updateOne(
                { [campoId]: profile.id },
                { $set: { username: user.username, role: user.role } }
            );
        }
        return done(null, user);
    } catch (actualizacionError) {
        return done(actualizacionError);
    }
}

// - Google OAuth
passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: `${appBaseUrl}/auth/google/welderstone`,
        },
        function (accessToken, refreshToken, profile, cb) {
            User.findOrCreate(
                { googleId: profile.id },
                (error, user) =>
                    completarUsuarioSocial(
                        error,
                        user,
                        profile,
                        'googleId',
                        cb
                    )
            );
        }
    )
);

// - Facebook OAuth
passport.use(
    new FacebookStrategy(
        {
            clientID: process.env.FACEBOOK_APP_ID,
            clientSecret: process.env.FACEBOOK_APP_SECRET,
            callbackURL: `${appBaseUrl}/auth/facebook/welderstone`,
        },
        function (accessToken, refreshToken, profile, cb) {
            User.findOrCreate(
                { facebookId: profile.id },
                (error, user) =>
                    completarUsuarioSocial(
                        error,
                        user,
                        profile,
                        'facebookId',
                        cb
                    )
            );
        }
    )
);

// - Microsoft OAuth
passport.use(
    new MicrosoftStrategy(
        {
            // Standard OAuth2 options
            clientID: process.env.MICROSOFT_APP_ID,
            clientSecret: process.env.MICROSOFT_APP_SECRET,
            callbackURL: `${appBaseUrl}/auth/microsoft/welderstone`,
            scope: ['user.read'],
            // Microsoft specific options

            // [Optional] The tenant for the application. Defaults to 'common'.
            // Used to construct the authorizationURL and tokenURL
            tenant: 'common',

            // [Optional] The authorization URL. Defaults to `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize`
            authorizationURL:
                'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',

            // [Optional] The token URL. Defaults to `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`
            tokenURL:
                'https://login.microsoftonline.com/common/oauth2/v2.0/token',
        },
        function (accessToken, refreshToken, profile, done) {
            User.findOrCreate(
                { microsftId: profile.id },
                (error, user) =>
                    completarUsuarioSocial(
                        error,
                        user,
                        profile,
                        'microsftId',
                        done
                    )
            );
        }
    )
);

// ---------------- DATABASE ---------------- //
mongoose.set('strictQuery', true);

const inicioController = require('./controllers/inicio');
const tiendaController = require('./controllers/tienda');
const loginController = require('./controllers/login');
const logoutController = require('./controllers/logout');
const productosGET = require('./controllers/productosGET');
const materialesGET = require('./controllers/materialesGET');
const materialesEdicionPOST = require('./controllers/materialesEdicionPOST');
const materialesAgregarPOST = require('./controllers/materialesAgregarPOST');
const materialesBusqueda = require('./controllers/materialesBusqueda');
const productosEdicionPOST = require('./controllers/productosEdicionPOST');
const productosAgregarPOST = require('./controllers/productosAgregarPOST');
const materialBorrar = require('./controllers/materialBorrar');
const aboutGET = require('./controllers/about');
const productoGET = require('./controllers/productoGET');
const productoBorrar = require('./controllers/productoBorrar');
const getProducts = require('./controllers/GetProducts');
const getProductsCart = require('./controllers/GetProductsCart');
const addProductCart = require('./controllers/AddProductCart');
const addProductCart2 = require('./controllers/AddProductCart2');
const FiltrosUsuarios = require('./controllers/FiltroUsuarios');
const FiltrosUsuarios2 = require('./controllers/FiltroUsuarios2');
const FamiliaPrecio = require('./controllers/FamiliaPrecio');
const SubFamiliaPrecio = require('./controllers/SubFamiliaPrecio');

const putProduct = require('./controllers/PutProduct');
const cart = require('./controllers/cart');
const HistorialCompras = require('./controllers/HistorialCompras');
const factura = require('./controllers/factura');
const FiltrosCompras = require('./controllers/FiltrosCompras');
const pdfDescargar = require('./controllers/descargar');
const pdfCotizacion = require('./controllers/descargarCotizacion');
const DesplieguePdf = require('./controllers/pdfPost');
const dataFormGET = require('./controllers/data_formGet');
const dataFormPOST = require('./controllers/data_formPost');
const productoEditarGet = require('./controllers/productoEditarGET');
const PanelUsuarios = require('./controllers/PanelUsuarios');
const Roles = require('./controllers/Roles');
const facturaProductos = require('./controllers/facturaProductos');
const cotizacionProductos = require('./controllers/cotizacionProductos');
const envios = require('./controllers/Envios.js');
const infoEnvios = require('./controllers/infoEnvios');
const FiltroEnviosPost = require('./controllers/FiltroEnviosPost');
const FiltroEnvios = require('./controllers/FiltroEnvios');
const cotizacion = require('./controllers/cotizacion');
const CotizacionesHistorial = require('./controllers/CotizacionesHistorial');
const FiltrosCotizaciones = require('./controllers/FiltrosCotizaciones.js');

const infoCotizaciones = require('./controllers/infoCotizaciones');
const AuthArticulos = require('./controllers/AuthArticulos');
const AuthArticulosPost = require('./controllers/AuthPost');
const FacturaApi = require('./controllers/FacturaApi');
const FacturApiClientes = require('./controllers/FacturApiClientes');
const CrearCliente = require('./controllers/CrearCliente');
const BorrarCliente = require('./controllers/BorrarCliente');
const EditarCliente = require('./controllers/EditarCliente');
const EditarClientePOST = require('./controllers/EditarClientePOST');
const BuscarCliente = require('./controllers/BuscarCliente')
const FacturApiProductos = require('./controllers/FacturApiProductos')
const FacturApiBuscarProducto= require('./controllers/FacturApiBuscarProducto')
const FacturApiCrearProductos = require('./controllers/FacturApiCrearProductos')
const FacturApiEditarProductos = require('./controllers/FacturApiEditarProductos')
const FacturApiEditarProductosPOST = require('./controllers/FacturApiEditarProductosPOST')
const FacturApiBorrarProductos = require('./controllers/FacturApiBorrarProductos')
const FacturApiFactura = require('./controllers/FacturApiFactura')
const FacturApiCrearFactura= require('./controllers/FacturApiCrearFactura')
const FacturApiDescargar = require('./controllers/FacturApiDescargar')
const FacturApiCancelar = require('./controllers/FacturApiCancelar')
const FacturApiCanDown = require('./controllers/FacturApiCanDown')
const FacturApiCorreo = require('./controllers/FacturApiCorreo')
const FacturApiBuscarF = require('./controllers/FacturApiBuscarF')
const RecibosRouter = require('./controllers/RecibosRouter')
const RetencionesRouter = require('./controllers/RetencionesRouter')
const OrganizacionesRouter = require('./controllers/OrganizacionesRouter')
const CarruselImagenes = require('./controllers/CarruselImagenes')
const FacturaVistaPrevia = require('./controllers/FacturaVistaPrevia')
const compras = require('./controllers/compras');


// MercadoPago: usa el carrito y precios actuales de la base de datos.
app.post('/create_preference', conSesion, compras.crearPreferencia);
app.post('/cotizacion', conSesion, cotizacion);

app.get('/feedback', compras.feedback);
app.post('/feedback', compras.feedback);

const tiendaBusqueda = require('./controllers/tiendaBusqueda');
const tiendaFiltros = require('./controllers/tiendaFiltros');

// ---------------- SERVER ---------------- //
// - GET METHOD - //
app.get('/', inicioController);
app.get('/tienda', tiendaController);
app.get('/about', aboutGET);
app.get('/login/:status', loginController);
app.get('/logout', logoutController);
app.get('/productos', accesoCatalogoInterno, nocache, productosGET);
// la ruta específica va antes que la genérica /productos/:id
app.get(
    '/productos/editar/:Id',
    edicionProductos,
    nocache,
    productoEditarGet
);
app.get('/productos/:id', productoGET);
app.get('/materiales/:status', accesoCatalogoInterno, nocache, materialesGET);
app.get('/tienda/busqueda/:filtro', tiendaFiltros);
app.get('/data-form', conSesion, dataFormGET);
app.get('/FacturaApi', accesoFacturacion, FacturaApi)
app.get('/FacturApiClientes', accesoFacturacion, FacturApiClientes)
app.get('/FacturApiProductos', accesoFacturacion, FacturApiProductos)
app.post('/FacturApiBuscarProducto', accesoFacturacion, FacturApiBuscarProducto)
app.post('/FacturApiCrearProductos', accesoFacturacion, FacturApiCrearProductos)
app.get('/FacturApiEditarProductos/:id', accesoFacturacion, FacturApiEditarProductos)
app.use('/CarruselImagenes', conRol('admin'), CarruselImagenes)
app.post('/FacturApiEditarProductosPOST', accesoFacturacion, FacturApiEditarProductosPOST)
app.post('/FacturApiBorrarProductos/:id', accesoFacturacion, FacturApiBorrarProductos)
app.use('/Recibos', accesoFacturacion, RecibosRouter)
app.use('/Retenciones', accesoFacturacion, RetencionesRouter)
app.use('/Organizaciones', accesoFacturacion, OrganizacionesRouter)

app.get('/FacturApiFactura', accesoFacturacion, FacturApiFactura)
app.post('/FacturApiCrearFactura', accesoFacturacion, FacturApiCrearFactura)
app.get('/FacturApiDescargar/:id', accesoFacturacion, FacturApiDescargar)
app.get('/FacturaVistaPrevia/:id', accesoFacturacion, FacturaVistaPrevia)
app.post('/FacturApiCancelar', accesoFacturacion, FacturApiCancelar)
app.post('/FacturApiCanDown', accesoFacturacion, FacturApiCanDown)
app.post('/FacturApiCorreo', accesoFacturacion, FacturApiCorreo)
app.post('/FacturApiBuscarF', accesoFacturacion, FacturApiBuscarF)
// - Google Auth
app.get(
    '/auth/google',
    passport.authenticate('google', { scope: ['profile'] })
);
app.get(
    '/auth/google/welderstone',
    passport.authenticate('google', { failureRedirect: '/login/false' }),
    function (req, res) {
        res.redirect('/');
    }
);

// - Facebook Auth
app.get('/auth/facebook', passport.authenticate('facebook'));
app.get(
    '/auth/facebook/welderstone',
    passport.authenticate('facebook', { failureRedirect: '/login/false' }),
    function (req, res) {
        res.redirect('/');
    }
);

// - Microsoft Auth
app.get(
    '/auth/microsoft',
    passport.authenticate('microsoft', {
        prompt: 'select_account',
    })
);
app.get(
    '/auth/microsoft/welderstone',
    passport.authenticate('microsoft', { failureRedirect: '/login/false' }),
    function (req, res) {
        res.redirect('/');
    }
);

// PDF
app.get('/pdfDescargar', conSesion, pdfDescargar);
app.get('/pdfCotizacion', conSesion, pdfCotizacion);

// - POST METHOD - //
app.post('/data-form', conSesion, dataFormPOST);

// - Materiales
app.post('/materiales/edicion', edicionMateriales, materialesEdicionPOST);
app.post('/materiales/agregar', edicionMateriales, materialesAgregarPOST);
app.post('/materiales/busqueda', accesoCatalogoInterno, materialesBusqueda);
app.post('/material/borrar/:id', edicionMateriales, materialBorrar);
app.post('/FamiliaPrecio', edicionMateriales, FamiliaPrecio);
app.post('/SubFamiliaPrecio', edicionMateriales, SubFamiliaPrecio);

// - Productos
app.post('/productos/edicion', edicionProductos, productosEdicionPOST);
app.post('/productos/agregar', edicionProductos, productosAgregarPOST);
app.post('/productos/borrar/:id', edicionProductos, productoBorrar);
app.get('/AuthArticulos', conRol('admin'), AuthArticulos);
app.post('/AuthArticulosPost', conRol('admin'), AuthArticulosPost);
app.get('/DesplieguePdf', accesoCatalogoInterno, DesplieguePdf);

// - Tienda
app.post('/tienda/busqueda', tiendaBusqueda);

// carrito (todas requieren sesión: operan sobre el carrito del usuario)
app.get('/products', getProducts);
app.get('/cart', conSesion, cart);
app.get('/products-cart', conSesion, getProductsCart);
app.post('/products-cart', conSesion, addProductCart);
app.post('/products-cart/:productId', conSesion, putProduct);

app.post('/products-cart2', conSesion, addProductCart2);

// compras
app.get('/HistorialCompras', conSesion, HistorialCompras);
app.get('/factura', conSesion, factura);
app.get('/FiltrosCompras', conSesion, FiltrosCompras);
app.post('/FiltrosCompras', conSesion, FiltrosCompras);
app.get('/FiltrosCompras2', conSesion, FiltrosCompras);
app.post('/FiltrosCompras2', conSesion, FiltrosCompras);
app.get('/facturaProductos', conSesion, facturaProductos);

// cotizaciones
app.get('/cotizacionProductos', conSesion, cotizacionProductos);
app.get('/CotizacionesHistorial', conSesion, CotizacionesHistorial);
// ambos endpoints van al mismo controller unificado (fechas y búsquedas)
app.get('/FiltrosCotizaciones', conSesion, FiltrosCotizaciones);
app.post('/FiltrosCotizaciones', conSesion, FiltrosCotizaciones);
app.get('/FiltrosCotizaciones2', conSesion, FiltrosCotizaciones);
app.post('/FiltrosCotizaciones2', conSesion, FiltrosCotizaciones);

// usuarios
app.get('/PanelUsuarios', conRol('admin'), PanelUsuarios);
app.post('/Roles', conRol('admin'), Roles);

// panelusuarios
app.get('/FiltrosUsuarios', conRol('admin'), FiltrosUsuarios);
app.post('/FiltrosUsuarios', conRol('admin'), FiltrosUsuarios);
app.get('/FiltrosUsuarios2', conRol('admin'), FiltrosUsuarios2);
app.post('/FiltrosUsuarios2', conRol('admin'), FiltrosUsuarios2);
// envios
app.get('/envios', conRol('admin', 'Ventas'), envios);
app.get('/FiltroEnvios', conRol('admin', 'Ventas'), FiltroEnvios);
app.post('/FiltroEnvios', conRol('admin', 'Ventas'), FiltroEnvios);
app.post('/infoEnvios', conSesion, infoEnvios);
app.post('/infoCotizaciones', conRol('admin', 'Cotizacion', 'Ventas'), infoCotizaciones);

app.post('/FiltroEnviosPost', conRol('admin', 'Ventas'), FiltroEnviosPost);
//FacturAPI
app.post('/CrearCliente', accesoFacturacion, CrearCliente)
app.post('/BorrarCliente/:id', accesoFacturacion, BorrarCliente);
app.get('/EditarCliente/FacturApi/:id', accesoFacturacion, EditarCliente)
app.post('/EditarClientePOST', accesoFacturacion, EditarClientePOST)
app.post('/BuscarCliente', accesoFacturacion, BuscarCliente)
app.get('/popup/:id', conSesion, async (req, res) => {
    const compra = require('./models/compra');
    let role = 'viewer';
    let logged = false;
    if (req.session?.passport?.user != undefined) {
        role = req.session.passport.user.role;
        logged = true;
    }
    const id = req.params.id;
    const filtro = { Id_transaccion: id };
    if (role !== 'admin' && role !== 'Ventas') {
        filtro.Id_usuario = req.session.passport.user.id;
    }
    const Compra = await compra.find(filtro);
    if (!Compra.length) return res.status(404).send('Compra no encontrada');
    const EstadoFijar = Compra[0].Estado;
    const title = `${id}`;
    const content = `This is popup ${id}`;
    res.render('popup', {
        title,
        content,
        EstadoFijar,
        Compra,
        roles: role,
        loggedIn: logged,
    });
});

app.get('/popup3/:id', conSesion, async (req, res) => {
    const Cotizacion = require('./models/cotizaciones.js');
    const usuario = req.session.passport.user;
    const filtro = { Id_transaccion: req.params.id };
    if (usuario.role !== 'admin') filtro.Id_usuario = usuario.id;

    const cotizaciones = await Cotizacion.find(filtro);
    if (!cotizaciones.length) {
        return res.status(404).send('Cotización no encontrada');
    }
    return res.render('popup3', { cotizaciones });
});
app.get('/popup4/:id', accesoFacturacion, async (req, res) => {
    const facturapi = require('./services/facturapi');
    try {
        const searchResult = await facturapi.customers.retrieve(req.params.id);
        return res.render('popup4', { searchResult });
    } catch (error) {
        const { responderError } = require('./services/facturapiHelpers');
        return responderError(
            res,
            error,
            '/FacturApiClientes',
            'No se pudo cargar el cliente'
        );
    }
});
app.get('/popup5/:id', accesoFacturacion, (req, res) => {
    return res.render('popup5', { id: req.params.id });
});
app.get('/popup6/:id', accesoFacturacion, (req, res) => {
    return res.render('popup6', { id: req.params.id });
});





app.use((req, res) => res.status(404).render('notfound'));

app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    const candidato = Number(error.status || error.statusCode);
    const status = candidato >= 400 && candidato < 600 ? candidato : 500;
    console.error('Error HTTP no controlado:', error.message || 'sin detalle');
    return res
        .status(status)
        .send(
            status === 500
                ? 'Ocurrió un error al procesar la solicitud'
                : error.message
        );
});

const PORT = process.env.PORT || 3000;
let server;

// No abrir el puerto hasta confirmar que MongoDB está disponible. Antes la
// app anunciaba que estaba lista y después caía por una promesa rechazada.
async function iniciarServidor({
    mongoUrl = process.env.MONGO_URL,
    port = PORT,
} = {}) {
    if (server) return server;
    if (!mongoUrl) throw new Error('Falta la variable de entorno MONGO_URL');

    try {
        await mongoose.connect(mongoUrl);
        await inicializarAlmacenSesiones();
    } catch (error) {
        if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
        throw error;
    }
    server = app.listen(port);

    try {
        await new Promise((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });
    } catch (error) {
        server = undefined;
        await mongoose.disconnect();
        throw error;
    }

    console.log(`App listening on port ${server.address().port}`);
    return server;
}

async function cerrarServidor() {
    const servidorActual = server;
    server = undefined;

    if (servidorActual) {
        await new Promise((resolve, reject) =>
            servidorActual.close((error) => (error ? reject(error) : resolve()))
        );
    }
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

if (require.main === module) {
    // Una promesa rechazada fuera de una ruta (tareas en segundo plano,
    // callbacks sueltos) tiraba el proceso completo: nginx respondía
    // 502 a todos los usuarios. Se registra el error y se sigue operando.
    process.on('unhandledRejection', (error) => {
        console.error('Promesa rechazada sin manejar:', error);
    });

    iniciarServidor().catch((error) => {
        console.error('No se pudo conectar con MongoDB:', error.message);
        process.exitCode = 1;
    });

    let cerrando = false;
    const cerrarConSenal = async (senal) => {
        if (cerrando) return;
        cerrando = true;
        try {
            await cerrarServidor();
            console.log(`Servidor cerrado por ${senal}`);
        } catch (error) {
            console.error('No se pudo cerrar el servidor:', error.message);
            process.exitCode = 1;
        }
    };
    process.once('SIGINT', () => cerrarConSenal('SIGINT'));
    process.once('SIGTERM', () => cerrarConSenal('SIGTERM'));
}

module.exports = { app, cerrarServidor, iniciarServidor };
