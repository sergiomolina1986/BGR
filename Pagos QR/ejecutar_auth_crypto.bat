@echo off

echo =========================================
echo LIMPIANDO REPORTES
echo =========================================

rmdir /S /Q allure-results
rmdir /S /Q allure-report

echo =========================================
echo LOGIN + TOKENS
echo =========================================

call node runner.js Happy_patch.json environment.json

echo =========================================
echo CONSULTAR QR
echo =========================================

call newman run Happy_patch_QR.json -e runtime_environment.json -r allure --export-environment runtime_environment.json

echo =========================================
echo CONSULTAR QR  Codigos 400 y no enviar campos
echo =========================================

call newman run Codigos_400_consultar_pagos_qr.json -d Codigos_400_consultar_pagos_qr.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_consultar_qr.json -e runtime_environment.json -r allure

echo =========================================
echo DESENCRIPTAR RESPUESTA QR
echo =========================================

call node decrypt-qr.js

echo =========================================
echo PAGO QR
echo =========================================

call newman run Happy_patch_QR_pagos.json -e runtime_environment.json -r allure --export-environment runtime_environment.json


echo =========================================
echo PAGO QR Codigos 400 y no enviar campos
echo =========================================

call newman run Codigos_400_realizar_pagos_qr.json -d Codigos_400_realizar_pagos_qr.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_pagos_QR.json -e runtime_environment.json -r allure

echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report

echo =========================================
echo REPORTE GENERADO
echo =========================================

pause