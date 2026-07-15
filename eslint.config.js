const js = require('@eslint/js');
const globals = require('globals');

const archivosServidor = [
    '*.js',
    'controllers/**/*.js',
    'middleware/**/*.js',
    'models/**/*.js',
    'pdf/**/*.js',
    'scripts/**/*.js',
    'services/**/*.js',
    'test/**/*.js',
];

module.exports = [
    {
        name: 'archivos-ignorados',
        ignores: ['backups/**', 'node_modules/**', 'public/vendor/**'],
    },
    {
        ...js.configs.recommended,
        name: 'reglas-recomendadas',
        files: ['**/*.js'],
        rules: {
            ...js.configs.recommended.rules,
            'no-unused-vars': [
                'error',
                {
                    args: 'none',
                    caughtErrors: 'none',
                },
            ],
        },
    },
    {
        name: 'servidor-node',
        files: archivosServidor,
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'commonjs',
            globals: globals.node,
        },
    },
    {
        name: 'javascript-navegador',
        files: ['public/js/**/*.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'script',
            globals: {
                ...globals.browser,
                ...globals.jquery,
            },
        },
    },
];
