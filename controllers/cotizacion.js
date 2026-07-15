const Cotizaciones = require('../models/cotizaciones');
const User = require('../models/User');
const Cart = require('../models/Cart');
const Producto = require('../models/Productos.js');
const { randomUUID } = require('crypto');

// POST /cotizacion — crea una cotización a partir del CARRITO EN BD del
// usuario (nombre/precio/cantidad ya no se leen del formulario). El aviso
// por WhatsApp es best-effort: si Twilio falla, la cotización NO se pierde.
module.exports = async (req, res) => {
    const IdUsuario = req.session.passport.user.id;
    const {
        NombreYApellidos,
        Telefono,
        Direccion,
        Departamento,
        Ciudad,
        CodigoPostal,
        Extra,
        EstadoSelect,
    } = req.body;

    // Validación de contacto (espejo de los required del formulario)
    if (!NombreYApellidos || !Telefono || !Ciudad || !CodigoPostal) {
        return res.send(
            `<script>alert('Faltan datos de contacto para generar la cotización');window.location.href='/cart';</script>`
        );
    }

    // Carrito y precios desde la BD
    const renglones = await Cart.find({ UsuarioId: IdUsuario });
    const ProductosComprados = [];
    let PrecioTotal = 0;
    for (const renglon of renglones) {
        const producto = await Producto.findById(renglon.idProducto);
        if (!producto) continue;
        ProductosComprados.push({
            nombre: producto.nombre,
            precio: producto.precio,
            cantidad: renglon.amount,
            image: producto.image,
            unidad: producto.unidad,
            codigo: producto.Codigo,
            iva: producto.iva,
        });
        PrecioTotal += producto.precio * renglon.amount;
    }
    if (ProductosComprados.length === 0) {
        return res.redirect('/cart');
    }

    const newId = randomUUID();
    const today = new Date();
    const date =
        today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();

    const usuario = await User.findById(IdUsuario);
    const correo =
        usuario && usuario.username && usuario.username.includes('@')
            ? usuario.username
            : undefined;

    // Un solo create con todo (antes: create + un update por producto)
    await Cotizaciones.create({
        PrecioTotal,
        Id_usuario: IdUsuario,
        Fecha_compra: date,
        Id_transaccion: newId,
        Estado: EstadoSelect,
        Telefono,
        NombreYApellidos,
        Direccion,
        Departamento,
        Ciudad,
        CodigoPostal,
        Extra,
        Correo_comprador: correo,
        ProductosComprados,
    });

    // Recordar los datos de contacto del usuario
    await User.updateOne(
        { _id: IdUsuario },
        {
            $set: {
                Estado: EstadoSelect,
                tel: Telefono,
                fullName: NombreYApellidos,
                Direccion,
                Departamento,
                Ciudad,
                Codigo: CodigoPostal,
                Extra,
            },
        }
    );

    // Aviso por WhatsApp al equipo de ventas (best-effort)
    try {
        const formato = new Intl.NumberFormat('en-US');
        const listaProductos = ProductosComprados.map(
            (p, i) =>
                `${i + 1}.- Nombre: ${p.nombre} Precio: ${formato.format(p.precio)} Código: ${p.codigo} Cantidad: ${p.cantidad}`
        );

        const client = require('twilio')(
            process.env.accountSid,
            process.env.authToken
        );
        await client.messages.create({
            from: 'whatsapp:+14155238886',
            to: 'whatsapp:+5218711310192',
            body: `

        *Cotización generada por favor ponte en contacto con el cliente*

*Nombre y Apellidos:* ${NombreYApellidos}
*Estado:* ${EstadoSelect}
*Domicilio:* ${Direccion}, ${Departamento}, ${Ciudad}, ${CodigoPostal}
*Información adicional:* ${Extra}
*ID de Usuario:* ${IdUsuario}
*Teléfono:* ${Telefono}

*Fecha de compra:* ${date}
*ID de transacción:* ${newId}
*Productos Cotizados:*
${listaProductos.join('\n')}

*Precio Total:* ${PrecioTotal.toLocaleString()}

        `,
        });
    } catch (error) {
        console.error(
            'No se pudo enviar el WhatsApp de la cotización (la cotización SÍ se guardó):',
            error.message || error
        );
    }

    const cotizaciones = await Cotizaciones.find({ Id_transaccion: newId });
    res.render('cotizacion', {
        cotizaciones,
        roles: req.session.passport.user.role,
        IdUsuario,
        loggedIn: true,
        NumeroCliente: Telefono,
    });
};
