class ErrorValidacion extends Error {
    constructor(message) {
        super(message);
        this.name = 'ErrorValidacion';
    }
}

function texto(value) {
    if (value === undefined || value === null) return '';
    return String(value).trim();
}

function numero(value, campo, { obligatorio = false, minimo } = {}) {
    const valor = texto(value);
    if (!valor) {
        if (obligatorio) throw new ErrorValidacion(`${campo} es obligatorio`);
        return undefined;
    }

    const convertido = Number(valor);
    if (!Number.isFinite(convertido)) {
        throw new ErrorValidacion(`${campo} debe ser un número válido`);
    }
    if (minimo !== undefined && convertido < minimo) {
        throw new ErrorValidacion(`${campo} debe ser mayor o igual a ${minimo}`);
    }
    return convertido;
}

function booleano(value) {
    return value === true || ['true', 'on', '1'].includes(texto(value).toLowerCase());
}

function requerido(value, campo) {
    const valor = texto(value);
    if (!valor) throw new ErrorValidacion(`${campo} es obligatorio`);
    return valor;
}

function datosVista(req) {
    const usuario = req.user || req.session?.passport?.user;
    return {
        roles: usuario?.role || 'viewer',
        loggedIn: Boolean(usuario),
    };
}

function responderConAlerta(res, mensaje, destino, status = 200) {
    return res
        .status(status)
        .send(
            `<script>alert(${JSON.stringify(mensaje)}); window.location.href=${JSON.stringify(
                destino
            )};</script>`
        );
}

function responderError(res, error, destino, mensaje) {
    const validacion = error instanceof ErrorValidacion;
    const detalle =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Error desconocido';
    const codigo = error?.response?.status || error?.code;
    console.error(
        validacion
            ? error.message
            : `Error de FacturAPI${codigo ? ` (${codigo})` : ''}: ${detalle}`
    );
    return responderConAlerta(
        res,
        validacion ? error.message : mensaje,
        destino,
        validacion ? 400 : 502
    );
}

function enviarStream(res, stream, { tipo, nombre, disposition = 'attachment' }) {
    res.setHeader('Content-Type', tipo);
    res.setHeader('Content-Disposition', `${disposition}; filename="${nombre}"`);

    stream.once('error', (error) => {
        console.error('Error al transmitir el archivo de FacturAPI:', error);
        if (!res.headersSent) return res.status(502).send('No se pudo descargar el archivo');
        res.destroy(error);
    });
    stream.pipe(res);
}

module.exports = {
    ErrorValidacion,
    booleano,
    datosVista,
    enviarStream,
    numero,
    requerido,
    responderConAlerta,
    responderError,
    texto,
};
