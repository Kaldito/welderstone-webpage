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
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const fileUpload = require('express-fileupload');
const session = require('express-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const cors = require('cors');
const fs = require('fs');
const nodemailer = require('nodemailer');
const axios = require('axios');
// ---------------- MODELS ---------------- //
const User = require('./models/User.js');
const Cart = require('./models/Cart.js');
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
const app = new express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));
app.use(fileUpload());
app.use(cors());
app.set('view engine', 'ejs');
// app.use(expressLayouts)

// -------------- SESSION CONFIG -------------- //
app.use(
    session({
        secret: process.env.SECRET,
        resave: false,
        saveUninitialized: false,
    })
);

app.use(passport.initialize());
app.use(passport.session());

// roles, loggedIn, IdUsuario y cantidad (carrito) disponibles en todas las vistas
const { localesUsuario, conSesion, conRol } = require('./middleware/auth');
app.use(localesUsuario);
const accesoFacturacion = conRol('admin', 'contador');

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

// - Google OAuth
passport.use(
    new GoogleStrategy(
        {
            clientID: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            callbackURL: 'https://welderstone.com/auth/google/welderstone',
        },
        //https://welderstone.com/auth/google/welderstone
        //http://localhost:3000/auth/google/welderstone
        // http://welderstone.com/auth/google/welderstone
        // http://localhost:3000/auth/google/welderstone
        // https://welderstoneprueba.onrender.com/auth/google/welderstone
        function (accessToken, refreshToken, profile, cb) {
            User.findOrCreate(
                { googleId: profile.id },
                async function (err, user) {
                    if (user?.role == undefined) {
                        await User.updateMany(
                            { googleId: user.googleId },
                            { username: profile.displayName, role: 'costumer' }
                        );
                    }

                    return cb(err, user);
                }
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
            callbackURL: 'http://welderstone/auth/facebook/welderstone',
        },
        function (accessToken, refreshToken, profile, cb) {
            User.findOrCreate(
                { facebookId: profile.id },
                async function (err, user) {
                    if (user?.role == undefined) {
                        await User.updateMany(
                            { facebookId: profile.id },
                            { username: profile.displayName, role: 'costumer' }
                        );
                    }

                    return cb(err, user);
                }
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
            callbackURL: 'ttp://welderstone/auth/microsoft/welderstone',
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
                async function (err, user) {
                    if (user?.role == undefined) {
                        await User.updateMany(
                            { microsftId: profile.id },
                            { username: profile.displayName, role: 'costumer' }
                        );
                    }

                    return done(err, user);
                }
            );
        }
    )
);

// ---------------- DATABASE ---------------- //
mongoose.set('strictQuery', true);

// mongodb://localhost:27017/Woolderstone
/// /mongodb+srv://NoLeDeboANadie:rickygei@noledeboanadie.i6p3wc9.mongodb.net/Woolderstone

// mongoose.connect('mongodb://localhost:27017/Woolderstone', {useNewUrlParser: true});
// mongoose.connect("mongodb://0.0.0.0:27017/welderstoneDB");
// mongodb+srv://Aaron:tamales@aaronproyecto.sfdk1.mongodb.net/Woolderstone,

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
const url = require('url');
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

app.use('/whatsapp', async (req, res) => {
    //console.log(req.query.Numero);
    const accountSid = process.env.accountSid;
    const authToken = process.env.authToken;
    const client = require('twilio')(accountSid, authToken);
    const AWS = require('aws-sdk');
    const s3 = new AWS.S3({
        accessKeyId: process.env.accessKeyId,
        secretAccessKey: process.env.secretAccessKey,
    });
    const NombreLlave = req.query.Codigo;
    const fileContent = fs.readFileSync(
        './pdfs/' + `${req.query.IdTrans}` + `${req.query.Codigo}` + '.pdf'
    );

    const params = {
        Bucket: 'welderstonebucket',
        Key: NombreLlave + '.pdf',
        Body: fileContent,
    };

    s3.putObject(params, function (err, data) {
        if (err) {
            console.error(err);
        } else {
            const url = s3.getSignedUrl('getObject', {
                Bucket: 'welderstonebucket',
                Key: NombreLlave + '.pdf',
                Expires: 120,
            });

            //console.log(` ${url}`);

            client.messages
                .create({
                    from: 'whatsapp:+14155238886',
                    body:
                        'Pdf de la cotización de tu producto solicitado  ' +
                        `${url}`,
                    to: 'whatsapp:+5218715634557',
                })
                .then((message) => console.log(message.sid))
                .catch((error) => console.log(error));
        }


        /*
        res.redirect(
            '/pdfDescargar?codigo=' +
                `${req.query.Codigo}` +
                '&IdTrans=' +
                `${req.query.IdTrans}`
        );
        */
    });
});





app.post('/cotizacion', conSesion, cotizacion);

app.get('/feedback', compras.feedback);
app.post('/feedback', compras.feedback);

app.use('/notificar', (req, res) => {
    console.log('notificar');
});

const tiendaBusqueda = require('./controllers/tiendaBusqueda');
const tiendaFiltros = require('./controllers/tiendaFiltros');

// ---------------- SERVER ---------------- //
// - GET METHOD - //
app.get('/', inicioController);
app.get('/tienda', tiendaController);
app.get('/about', aboutGET);
app.get('/login/:status', loginController);
app.get('/logout', logoutController);
app.get('/productos', nocache, productosGET);
// la ruta específica va antes que la genérica /productos/:id
app.get('/productos/editar/:Id', nocache, productoEditarGet);
app.get('/productos/:id', productoGET);
app.get('/materiales/:status', nocache, materialesGET);
app.get('/tienda/busqueda/:filtro', tiendaFiltros);
app.get('/data-form', dataFormGET);
app.get('/FacturaApi', accesoFacturacion, FacturaApi)
app.get('/FacturApiClientes', accesoFacturacion, FacturApiClientes)
app.get('/FacturApiProductos', accesoFacturacion, FacturApiProductos)
app.post('/FacturApiBuscarProducto', accesoFacturacion, FacturApiBuscarProducto)
app.post('/FacturApiCrearProductos', accesoFacturacion, FacturApiCrearProductos)
app.get('/FacturApiEditarProductos/:id', accesoFacturacion, FacturApiEditarProductos)
app.use('/CarruselImagenes',CarruselImagenes)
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

app.use('/Email', async (req, res) => {
    process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
    // Configurar el transporte de correo electrónico
    const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
    });
    const pdf = fs.readFileSync(
        'pdfs/1307218136-2ea5ca3e-db15-4315-a560-8b8779b4eefc.pdf'
    );

    // Configurar las opciones del correo electrónico
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to: 'juanitperez8c@gmail.com',
        subject: 'Asunto del correo electrónico',
        text: 'Contenido del correo electrónico',
        attachments: [
            {
                filename: 'archivo.pdf',
                content: pdf,
            },
        ],
    };

    // Enviar el correo electrónico
    transporter.sendMail(mailOptions, function (error, info) {
        if (error) {
            console.log(error);
        } else {
            console.log('Correo electrónico enviado: ' + info.response);
        }
    });
});

// PDF
app.use('/pdfDescargar', pdfDescargar);
app.use('/pdfCotizacion', pdfCotizacion);

// - POST METHOD - //
app.post('/data-form', dataFormPOST);

// - Materiales
app.post('/materiales/edicion', materialesEdicionPOST);
app.post('/materiales/agregar', materialesAgregarPOST);
app.post('/materiales/busqueda', materialesBusqueda);
app.use('/material/borrar/:id', materialBorrar);
app.use('/FamiliaPrecio', FamiliaPrecio);
app.use('/SubFamiliaPrecio', SubFamiliaPrecio);

// - Productos
app.post('/productos/edicion', productosEdicionPOST);
app.post('/productos/agregar', productosAgregarPOST);
app.use('/productos/borrar/:id', productoBorrar);
app.get('/AuthArticulos', AuthArticulos);
app.post('/AuthArticulosPost', AuthArticulosPost);
app.use('/DesplieguePdf', DesplieguePdf);

// - Tienda
app.post('/tienda/busqueda', tiendaBusqueda);

// carrito (todas requieren sesión: operan sobre el carrito del usuario)
app.get('/products', getProducts);
app.get('/cart', conSesion, cart);
app.get('/products-cart', conSesion, getProductsCart);
app.post('/products-cart', conSesion, addProductCart);
app.use('/products-cart/:productId', conSesion, putProduct);

app.post('/products-cart2', conSesion, addProductCart2);

// compras
app.get('/HistorialCompras', conSesion, HistorialCompras);
app.get('/factura', conSesion, factura);
app.use('/FiltrosCompras', conSesion, FiltrosCompras);
app.use('/FiltrosCompras2', conSesion, FiltrosCompras);
app.get('/facturaProductos', conSesion, facturaProductos);

// cotizaciones
app.get('/cotizacionProductos', conSesion, cotizacionProductos);
app.get('/CotizacionesHistorial', CotizacionesHistorial);
// ambos endpoints van al mismo controller unificado (fechas y búsquedas)
app.use('/FiltrosCotizaciones', FiltrosCotizaciones);
app.use('/FiltrosCotizaciones2', FiltrosCotizaciones);

// usuarios
app.get('/PanelUsuarios', conRol('admin'), PanelUsuarios);
app.post('/Roles', conRol('admin'), Roles);

// panelusuarios
app.use('/FiltrosUsuarios', conRol('admin'), FiltrosUsuarios);
app.use('/FiltrosUsuarios2', conRol('admin'), FiltrosUsuarios2);
// envios
app.get('/envios', conRol('admin', 'Ventas'), envios);
app.use('/FiltroEnvios', conRol('admin', 'Ventas'), FiltroEnvios);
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

app.get('/popup3/:id', async (req, res) => {
    const User = require('./models/User.js');
    const Cotizacion = require('./models/cotizaciones.js');
    const id = req.params.id;
    const title = `${id}`;
    const cotizaciones = await Cotizacion.find({ Id_transaccion: id });
    let role = 'viewer';
    let logged = false;
    if (req.session?.passport?.user != undefined) {
        role = req.session.passport.user.role;
        logged = true;
    }

    const content = `This is popup ${id}`;
    res.render('popup3', {
        title,
        content,
        roles: role,
        loggedIn: logged,
        cotizaciones,
    });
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





app.use((req, res) => res.render('notfound'));

const PORT = process.env.PORT || 3000;

// No abrir el puerto hasta confirmar que MongoDB está disponible. Antes la
// app anunciaba que estaba lista y después caía por una promesa rechazada.
mongoose
    .connect(process.env.MONGO_URL, { useNewUrlParser: true })
    .then(() => {
        app.listen(PORT, () => {
            console.log(`App listening on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error('No se pudo conectar con MongoDB:', error.message);
        process.exitCode = 1;
    });
