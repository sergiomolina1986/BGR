const fs = require('fs');
const helper = require('./auth-crypto');

// ========================================
// CARGAR ENVIRONMENT
// ========================================

const env = JSON.parse(
    fs.readFileSync(
        'runtime_environment.json',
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
// CIFRAR CUENTA ORDENANTE
// ========================================

const numeroCuentaOrdenantePlano =
    '8663523100';

const publicKey =
    getVar(
        'authCryptoActivePublicKey'
    );

if (!publicKey) {

    throw new Error(
        'No existe authCryptoActivePublicKey'
    );
}

const numeroCuentaOrdenanteCifrada =
    helper.rsaEncryptUtf8(
        numeroCuentaOrdenantePlano,
        publicKey
    );

setVar(
    'qrNumeroCuentaOrdenantePlano',
    numeroCuentaOrdenantePlano
);

setVar(
    'qrNumeroCuentaOrdenanteCifrada',
    numeroCuentaOrdenanteCifrada
);

console.log(
    'Cuenta ordenante cifrada generada'
);

console.log(
    numeroCuentaOrdenanteCifrada
);
// ========================================
// CARGAR RESPONSE QR
// ========================================

// ========================================
// CARGAR RESPONSE QR DESDE ENVIRONMENT
// ========================================

const encryptedResponse =
    getVar(
        'qrEncryptedResponse'
    );

console.log(
    'qrEncryptedResponse:',
    encryptedResponse
);

if (!encryptedResponse) {

    throw new Error(
        'No existe la variable qrEncryptedResponse en runtime_environment.json'
    );
}

const responseBody =
    JSON.parse(
        encryptedResponse
    );
// ========================================
// VALIDAR RESPONSE
// ========================================

if (
    !responseBody.data ||
    responseBody.clasificacionCifrado !== 'A'
) {

    throw new Error(
        'La respuesta no viene cifrada tipo A'
    );
}

// ========================================
// OBTENER AES
// ========================================

const aesRaw =
    getVar(
        'authCryptoLoginAesRawBase64'
    );

if (!aesRaw) {

    throw new Error(
        'No existe authCryptoLoginAesRawBase64'
    );
}

// ========================================
// DESENCRIPTAR
// ========================================

const decrypted =
    helper.decryptEnvelope(
        responseBody.data,
        helper.base64Decode(aesRaw)
    );

console.log("===== DECRYPTED =====");
console.log(JSON.stringify(decrypted, null, 2));
console.log("=====================");

console.log(
    JSON.stringify(
        decrypted,
        null,
        2
    )
);

// ========================================
// GUARDAR VARIABLES
// ========================================

setVar(
    'qrOperacionId',
    decrypted.idTransaccion || ''
);

setVar(
    'qrOperacionDetalleId',
    decrypted.idSeguimiento || ''
);

setVar(
    'qrIdTransaccion',
    decrypted.idTransaccion || ''
);

setVar(
    'qrIdSeguimiento',
    decrypted.idSeguimiento || ''
);

setVar(
    'qrLimiteTransaccional',
    String(
        decrypted.limiteTransaccionalPagosQr || ''
    )
);

// ========================================
// CUENTA
// ========================================

if (decrypted.cuentaDeUna) {

    setVar(
        'qrCuentaNombre',
        decrypted.cuentaDeUna.nombre || ''
    );

    setVar(
        'qrCuentaNumero',
        decrypted.cuentaDeUna.numeroCuenta || ''
    );

    setVar(
        'qrCuentaTipo',
        decrypted.cuentaDeUna.tipoCuenta || ''
    );
}

// ========================================
// GUARDAR ENV
// ========================================

fs.writeFileSync(
    'runtime_environment.json',
    JSON.stringify(
        env,
        null,
        2
    )
);

console.log(
    'Variables QR guardadas en runtime_environment.json'
);