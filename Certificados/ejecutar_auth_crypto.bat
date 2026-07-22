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
echo CONSULTAR CERTIFICADOS
echo =========================================

call newman run Generar_certificado.json -e runtime_environment.json -r allure

echo =========================================
echo CONSULTAR CERTIFICADOS  Codigos 400 y no enviar campos
echo =========================================

call newman run Codigos_400_consultar_certificados.json -d Codigos_400_consultar_certificados.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_consultar_certificados -e runtime_environment.json -r allure


echo =========================================
echo GENERAR CERTIFICADO
echo =========================================

call newman run Generar_certificado.json -e runtime_environment.json -r allure


echo =========================================
echo GENERAR CERTIFICADO CODIGO 400 y no enviar campos
echo =========================================

call newman run Codigos_400_generar_certificado.json -d Codigos_400_generar_certificado.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_generar_certificado.json -e runtime_environment.json -r allure



echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report

echo =========================================
echo REPORTE GENERADO
echo =========================================

pause