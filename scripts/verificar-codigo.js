const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const ejs = require('ejs');

const raiz = path.resolve(__dirname, '..');
const carpetasIgnoradas = new Set(['.git', 'node_modules']);

function recorrer(directorio, extensiones, encontrados = []) {
    for (const entrada of fs.readdirSync(directorio, { withFileTypes: true })) {
        if (entrada.isDirectory() && carpetasIgnoradas.has(entrada.name)) {
            continue;
        }
        const ruta = path.join(directorio, entrada.name);
        if (entrada.isDirectory()) recorrer(ruta, extensiones, encontrados);
        else if (extensiones.has(path.extname(entrada.name))) encontrados.push(ruta);
    }
    return encontrados;
}

const javascript = recorrer(raiz, new Set(['.js']));
const errores = [];
for (const archivo of javascript) {
    const resultado = spawnSync(process.execPath, ['--check', archivo], {
        encoding: 'utf8',
    });
    if (resultado.status !== 0) {
        errores.push(`${path.relative(raiz, archivo)}\n${resultado.stderr}`);
    }
}

const plantillas = recorrer(path.join(raiz, 'views'), new Set(['.ejs']));
for (const archivo of plantillas) {
    try {
        ejs.compile(fs.readFileSync(archivo, 'utf8'), { filename: archivo });
    } catch (error) {
        errores.push(`${path.relative(raiz, archivo)}\n${error.message}`);
    }
}

const archivosTexto = recorrer(
    raiz,
    new Set(['.css', '.ejs', '.js', '.json', '.md', '.scss'])
);
const patronesSecretos = [
    /mongodb(?:\+srv)?:\/\/[^\s/:]+:[^\s@]+@/i,
    /sk_(?:live|test)_[a-zA-Z0-9_-]{8,}/i,
    /AKIA[0-9A-Z]{16}/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
];
for (const archivo of archivosTexto) {
    const contenido = fs.readFileSync(archivo, 'utf8');
    if (patronesSecretos.some((patron) => patron.test(contenido))) {
        errores.push(
            `${path.relative(raiz, archivo)} contiene una credencial potencial`
        );
    }
}

if (errores.length) {
    console.error(errores.join('\n\n'));
    process.exitCode = 1;
} else {
    console.log(
        `Código correcto: ${javascript.length} JS, ${plantillas.length} EJS y sin credenciales detectables`
    );
}
