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
call newman run Happy_patch_crear_inversiones.json -e runtime_environment.json -r allure
call newman run Codigos_400_inversiones.json -d Codigos_400_inversiones.csv -e runtime_environment.json -r allure

echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report


echo =========================================
echo REPORTE GENERADO
echo =========================================

pause