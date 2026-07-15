const path = require('path');
const { PutObjectCommand, S3Client } = require('@aws-sdk/client-s3');

const bucket = process.env.AWS_S3_BUCKET || 'welderstonebucket';
const region = process.env.AWS_REGION || 'us-west-1';

let cliente;

function credencialesConfiguradas() {
    const accessKeyId =
        process.env.AWS_ACCESS_KEY_ID || process.env.accessKeyId;
    const secretAccessKey =
        process.env.AWS_SECRET_ACCESS_KEY || process.env.secretAccessKey;

    if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
        throw new Error('Las credenciales de AWS están incompletas');
    }

    return accessKeyId ? { accessKeyId, secretAccessKey } : undefined;
}

function obtenerCliente() {
    if (!cliente) {
        cliente = new S3Client({
            region,
            credentials: credencialesConfiguradas(),
        });
    }
    return cliente;
}

function codificarClave(clave) {
    return String(clave)
        .split('/')
        .map((parte) => encodeURIComponent(parte))
        .join('/');
}

function urlPublica(clave) {
    return `https://${bucket}.s3.${region}.amazonaws.com/${codificarClave(clave)}`;
}

function nombreArchivoSeguro(nombre) {
    const base = path.basename(String(nombre || 'archivo'));
    return base
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function subirArchivo(
    clave,
    contenido,
    contentType,
    clienteS3 = obtenerCliente()
) {
    if (!clave || contenido === undefined || contenido === null) {
        throw new Error('Faltan datos para subir el archivo a S3');
    }

    await clienteS3.send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: clave,
            Body: contenido,
            ...(contentType ? { ContentType: contentType } : {}),
        })
    );

    return urlPublica(clave);
}

async function subirImagen(prefijo, archivo, clienteS3) {
    if (!archivo?.data) throw new Error('La imagen está vacía');
    const clave = `Imagenes/${nombreArchivoSeguro(prefijo)}${nombreArchivoSeguro(
        archivo.name
    )}`;
    return subirArchivo(clave, archivo.data, archivo.mimetype, clienteS3);
}

module.exports = {
    bucket,
    nombreArchivoSeguro,
    obtenerCliente,
    region,
    subirArchivo,
    subirImagen,
    urlPublica,
};
