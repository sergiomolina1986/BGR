const fs = require('fs');
const https = require('https');
const axios = require('axios');
const newman = require('newman');

const helper = require('./auth-crypto');

// ========================================
// PARAMETROS
// ========================================

const collection =
    process.argv[2];

const environment =
    process.argv[3];

const csvFile =
    process.argv[4];

if (!collection || !environment) {

    throw new Error(
        'Uso:\n' +
        'node runner.js collection.json environment.json data.csv'
    );
}

// ========================================
// ENVIRONMENT
// ========================================

const env = JSON.parse(
    fs.readFileSync(
        environment,
        'utf8'
    )
);

// ========================================
// GET VAR
// ========================================

function getVar(key) {

    const found =
        env.values.find(
            item => item.key === key
        );

    return found
        ? found.value
        : null;
}

// ========================================
// SET VAR
// ========================================

function setVar(key, value) {

    const found =
        env.values.find(
            item => item.key === key
        );

    if (found) {

        found.value = value;

    } else {

        env.values.push({
            key,
            value,
            enabled: true
        });
    }
}

// ========================================
// MAIN
// ========================================

async function main() {

    // ========================================
    // VARIABLES
    // ========================================

    const authBaseUrl =
        getVar('authBaseUrl');

    const username =
        getVar('authCryptoUsuario');

    const password =
        getVar('authCryptoPassword');

    if (!authBaseUrl) {

        throw new Error(
            'Falta authBaseUrl en environment'
        );
    }

    if (!username) {

        throw new Error(
            'Falta authCryptoUsuario en environment'
        );
    }

    if (!password) {

        throw new Error(
            'Falta authCryptoPassword en environment'
        );
    }

    // ========================================
    // CONSULTAR CLAVE PUBLICA
    // ========================================

    console.log(
        'Consultando clave publica...'
    );

    const response =
        await axios.get(
            `${authBaseUrl}/.well-known/jwks.json`,
            {
                httpsAgent:
                    new https.Agent({
                        rejectUnauthorized: false
                    })
            }
        );

    const body =
        response.data;

    console.log(
        JSON.stringify(body, null, 2)
    );

    // ========================================
    // EXTRAER KEY
    // ========================================

    const key =
        body.data
            .keyset
            .keys[0];

    if (!key) {

        throw new Error(
            'No se encontro key'
        );
    }

    const publicKey =
        key.publicKey;

    const kid =
        key.kid;

    console.log(
        'Public key obtenida'
    );

    console.log(
        kid
    );

    // ========================================
    // GUARDAR VARIABLES
    // ========================================

    setVar(
        'authCryptoActivePublicKey',
        publicKey
    );

    setVar(
        'authCryptoActiveKid',
        kid
    );

    // ========================================
    // GENERAR HEADERS STANDARD
    // ========================================

    const headerInfo =
        helper.applyStandardHeaders(
            {},
            {
                getEnvVar: getVar,
                getVar: getVar,
                setVar: setVar
            }
        );

    // ========================================
    // AES SESSION
    // ========================================

    const sessionMaterial =
        helper.generateSessionMaterial(
            publicKey
        );

    // ========================================
    // ENCRYPT USER
    // ========================================

    const usuarioCifrado =
        helper.rsaEncryptUtf8(
            username,
            publicKey
        );

    // ========================================
    // ENCRYPT PASSWORD
    // ========================================

    const passwordCifrado =
        helper.rsaEncryptUtf8(
            password,
            publicKey
        );

    // ========================================
    // GUARDAR VARIABLES LOGIN
    // ========================================

    setVar(
        'authCryptoLoginUsuario',
        usuarioCifrado
    );

    setVar(
        'authCryptoLoginPassword',
        passwordCifrado
    );

    setVar(
        'authCryptoLoginKid',
        kid
    );

    setVar(
        'authCryptoLoginAesWrapped',
        sessionMaterial.wrappedBase64
    );

    setVar(
        'authCryptoLoginAesRawBase64',
        sessionMaterial.aesRawBase64
    );

    setVar(
        'authCryptoFechaCliente',
        new Date().toISOString()
    );

    setVar(
        'authCryptoDispositivoId',
        headerInfo.sessionId
    );

    setVar(
        'authCryptoDispositivoInfo',
        'Postman Runner'
    );

    setVar(
        'authCryptoSistemaOperativo',
        'Windows'
    );

    setVar(
        'authCryptoVersionSistemaOperativo',
        '11'
    );

    setVar(
        'authCryptoVersionApp',
        'qa-auth-crypto'
    );

    setVar(
        'authCryptoModeloDispositivo',
        'Desktop'
    );

    // ========================================
    // IDENTIFICACION
    // ========================================

    const identificacionPlano =
        getVar('authCryptoIdentificacion');

    if (!identificacionPlano) {

        throw new Error(
            'Falta authCryptoIdentificacion en environment'
        );
    }

    const identificacionCifrada =
        helper.rsaEncryptUtf8(
            identificacionPlano,
            publicKey
        );

    // ========================================
    // OPCIONES RECUPERACION
    // ========================================

    setVar(
        'flujoOpcionesRecuperacionIdentificacionCifrada',
        identificacionCifrada
    );

    console.log(
        'Identificacion cifrada generada'
    );

    // ========================================
    // GUARDAR DATOS USUARIO
    // ========================================

    const flujoGuardarDatosUsuarioIdentificacionCifrada =
        helper.rsaEncryptUtf8(
            identificacionPlano,
            publicKey
        );

    setVar(
        'flujoGuardarDatosUsuarioIdentificacionCifrada',
        flujoGuardarDatosUsuarioIdentificacionCifrada
    );

    console.log(
        'Identificacion guardar datos usuario generada'
    );

    // ========================================
    // VALIDAR PIN TARJETA
    // ========================================

    const claveTarjetaPlano =
        getVar('claveTarjetaPlano') || '1234';

    const flujoValidarPinIdentificacionCifrada =
        helper.rsaEncryptUtf8(
            identificacionPlano,
            publicKey
        );

    const flujoValidarPinClaveTarjetaCifrada =
        helper.rsaEncryptUtf8(
            claveTarjetaPlano,
            publicKey
        );

    setVar(
        'flujoValidarPinFactorFlujoId',
        '1'
    );

    setVar(
        'flujoValidarPinIdentificacionPlano',
        identificacionPlano
    );

    setVar(
        'flujoValidarPinClaveTarjetaPlano',
        claveTarjetaPlano
    );

    setVar(
        'flujoValidarPinIdentificacionCifrada',
        flujoValidarPinIdentificacionCifrada
    );

    setVar(
        'flujoValidarPinClaveTarjetaCifrada',
        flujoValidarPinClaveTarjetaCifrada
    );

    console.log(
        'Variables validar pin generadas'
    );

    // ========================================
    // VALIDAR FACTOR SEGURIDAD
    // ========================================

    const codigoOtpPlano =
        getVar('codigoOtpPlano') || '000000';

    const flujoValidarFactorSeguridadCodigoOtpCifrado =
        helper.rsaEncryptUtf8(
            codigoOtpPlano,
            publicKey
        );

    const flujoValidarFactorSeguridadIdentificacionCifrada =
        helper.rsaEncryptUtf8(
            identificacionPlano,
            publicKey
        );

    setVar(
        'flujoValidarFactorSeguridadCodigoOtpPlano',
        codigoOtpPlano
    );

    setVar(
        'flujoValidarFactorSeguridadCodigoOtpCifrado',
        flujoValidarFactorSeguridadCodigoOtpCifrado
    );

    setVar(
        'flujoValidarFactorSeguridadIdentificacionCifrada',
        flujoValidarFactorSeguridadIdentificacionCifrada
    );

    console.log(
        'Variables validar factor seguridad generadas'
    );

    // ========================================
    // RUNTIME ENV
    // ========================================

    const runtimeEnv =
        'runtime_environment.json';

    fs.writeFileSync(
        runtimeEnv,
        JSON.stringify(env, null, 2)
    );

    console.log(
        'runtime_environment.json creado'
    );

    // ========================================
    // EJECUTAR NEWMAN
    // ========================================

    newman.run(
        {
            collection: require(`./${collection}`),

            environment: require(`./${runtimeEnv}`),

            insecure: true,

            reporters: [
                'cli',
                'allure'
            ],

            reporterOptions: {
                allure: {
                    export: './allure-results'
                }
            },

            iterationData: csvFile
                ? fs.createReadStream(csvFile)
                : undefined
        },

        async function (err, summary) {

            if (err) {

                throw err;
            }

            console.log(
                'Coleccion ejecutada'
            );

            const executions =
                summary.run.executions;

            for (const execution of executions) {

                const response =
                    execution.response;

                if (!response) {
                    continue;
                }

                try {

                    const body =
                        JSON.parse(
                            response.stream.toString()
                        );

                    console.log(
                        'Response detectado'
                    );

                    // ========================================
                    // RESPONSE CIFRADO
                    // ========================================

                    if (
                        body.data &&
                        body.clasificacionCifrado === 'A'
                    ) {

                        console.log(
                            'Respuesta cifrada detectada'
                        );

                        const aesRaw =
                            getVar(
                                'authCryptoLoginAesRawBase64'
                            );

                        const decrypted =
                            helper.decryptEnvelope(
                                body.data,
                                helper.base64Decode(aesRaw)
                            );

                        console.log(
                            'Payload desencriptado'
                        );

                        console.log(
                            JSON.stringify(
                                decrypted,
                                null,
                                2
                            )
                        );

                        // ========================================
                        // ACCESS TOKEN
                        // ========================================

                        if (
                            decrypted.accessToken
                        ) {

                            setVar(
                                'authCryptoLoginAccessToken',
                                decrypted.accessToken
                            );

                            console.log(
                                'Access token guardado'
                            );
                        }

                        // ========================================
                        // GUARDAR PAYLOAD
                        // ========================================

                        setVar(
                            'authCryptoLoginEncryptedPayload',
                            JSON.stringify(decrypted)
                        );

                        // ========================================
                        // JWT CLAIMS
                        // ========================================

                        try {

                            const claims =
                                helper.decodeJwtClaims(
                                    decrypted.accessToken
                                );

                            setVar(
                                'authCryptoLoginCryptoSessionId',
                                claims.cryptoSessionId || claims.sid
                            );

                            console.log(
                                'JWT procesado'
                            );

                        } catch (e) {

                            console.log(
                                'No se pudo procesar JWT'
                            );
                        }
                    }

                } catch (e) {

                    console.log(
                        'No se pudo procesar response'
                    );

                    console.log(
                        e.message
                    );
                }
            }

            // ========================================
            // GUARDAR ENV FINAL
            // ========================================

            fs.writeFileSync(
                runtimeEnv,
                JSON.stringify(env, null, 2)
            );

            console.log(
                'runtime_environment.json actualizado'
            );
        }
    );
}

main();