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
echo DESENCRIPTAR RESPUESTA QR
echo =========================================

call node decrypt-qr.js

echo =========================================
echo GENERAR SOLICITUD Y CREAR AHORRO LISTO
echo =========================================

call newman run Happy_patch_Crear_ahorro_listo.json -e runtime_environment.json -r allure 
echo =========================================
echo GENERAR SOLICITUD CODIGO 400 Y NO ENVIAR CAMPOS
echo =========================================

call newman run Codigos_400_generar_solicitud.json -d Codigos_400_generar_solicitud.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_generar_solicitud.json -e runtime_environment.json -r allure



echo =========================================
echo CREAR AHORRO LISTO CODIGOS 400 Y SIN ENVIAR CAMPOS
echo =========================================

call newman run Crear_operacion_datalle_id.json -e runtime_environment.json -r allure --export-environment runtime_environment.json
call newman run Codigos_400_Crear_ahorro.json -d Codigos_400_Crear_ahorro.csv -e runtime_environment.json -r allure


echo =========================================
echo ACTUALIZAR CUENTA DE AHORRO LISTO
echo =========================================

call newman run Happy_patch_Actualizar_ahorro_listo.json -e runtime_environment.json -r allure

echo =========================================
echo ACTUALIZAR AHORRO LISTO CODIGOS 400 Y SIN ENVIAR CAMPOS
echo =========================================

call newman run Codigos_400_Actualizar_ahorro.json -d Codigos_400_Actualizar_ahorro.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_actualizar_ahorro.json -e runtime_environment.json -r allure

echo =========================================
echo CONSULTAR CUENTA DE AHORRO LISTO
echo =========================================

call newman run Happy_patch_Consultar_ahorro_listo.json -e runtime_environment.json -r allure

echo =========================================
echo CONSULTAR AHORRO LISTO CODIGOS 400 Y SIN ENVIAR CAMPOS
echo =========================================

call newman run Codigos_400_Consultar_ahorro.json -d Codigos_400_Consultar_ahorro.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_consultar_ahorro.json -e runtime_environment.json -r allure


echo =========================================
echo CANCELAR CUENTA DE AHORRO LISTO
echo =========================================

call newman run Happy_patch_Cancelar_ahorro_listo.json -e runtime_environment.json -r allure

echo =========================================
echo CANCELAR AHORRO LISTO CODIGOS 400 Y SIN ENVIAR CAMPOS
echo =========================================

call newman run Codigos_400_Cancelar_ahorro.json -d Codigos_400_Cancelar_ahorro.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_cancelar_ahorro.json -e runtime_environment.json -r allure



echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report

echo =========================================
echo REPORTE GENERADO
echo =========================================

pause