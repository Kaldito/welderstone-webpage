require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');

function extraerId(documento) {
    if (typeof documento?._id === 'string') return documento._id;
    if (typeof documento?._id?.$oid === 'string') return documento._id.$oid;
    return null;
}

function transformarDocumentos(documentos, baseUrl = 'https://welderstone.com') {
    const origen = Array.isArray(documentos) ? documentos : [];
    const base = String(baseUrl).replace(/\/+$/, '');

    return origen.map((documento) => {
        const id = extraerId(documento);
        if (!id) return { ...documento };
        return {
            ...documento,
            _id: id,
            enlace: `${base}/productos/${id}`,
        };
    });
}

async function ejecutar() {
    const entrada = path.resolve(process.argv[2] || 'productosFinal.json');
    const salida = path.resolve(process.argv[3] || 'productos.json');
    const contenido = await fs.readFile(entrada, 'utf8');
    const documentos = transformarDocumentos(
        JSON.parse(contenido),
        process.env.APP_BASE_URL
    );
    await fs.writeFile(salida, JSON.stringify(documentos, null, 2), 'utf8');
    console.log(`JSON del chatbot guardado en ${salida}`);
}

if (require.main === module) {
    ejecutar().catch((error) => {
        console.error('No se pudo preparar el JSON del chatbot:', error.message);
        process.exitCode = 1;
    });
}

module.exports = { extraerId, transformarDocumentos };
