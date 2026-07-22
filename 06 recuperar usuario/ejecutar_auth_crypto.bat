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
echo PRUEBAS 200
echo =========================================

call newman run Codigos_200.json -d Codigos_200.csv -e runtime_environment.json -r allure

echo =========================================
echo PRUEBAS 400
echo =========================================

call newman run Codigos_400.json -d Codigos_400.csv -e runtime_environment.json -r allure

echo =========================================
echo PRUEBAS 400_body
echo =========================================

call newman run Codigos_400_body.json -d Codigos_400_body.csv -e runtime_environment.json -r allure

echo =========================================
echo SIN ENVIAR CAMPOS
echo =========================================

call newman run Sin_enviar_campos.json -e runtime_environment.json -r allure

echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report

echo =========================================
echo REPORTE GENERADO
echo =========================================

pause