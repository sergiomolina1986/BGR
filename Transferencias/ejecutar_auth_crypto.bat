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
echo TRANSFERENCIA INTERNA
echo =========================================

call newman run Happy_patch_tx_internas.json -e runtime_environment.json -r allure

echo =========================================
echo TRANSFERENCIA INTERNA  Codigos 400 y no enviar campos
echo =========================================

call newman run Codigos_400_tx_internas.json -d Codigos_400_tx_internas.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_tx_internas.json -e runtime_environment.json -r allure


echo =========================================
echo TRANSFERENCIA INTERBANCARIA
echo =========================================

call newman run Happy_patch_tx_interbancarias.json -e runtime_environment.json -r allure



echo =========================================
echo TRANSFERENCIA INTERBANCARIA y no enviar campos
echo =========================================

call newman run Codigos_400_tx_interbancarias.json -d Codigos_400_tx_interbancarias.csv -e runtime_environment.json -r allure
call newman run Sin_enviar_campos_tx_interbancarias.json -e runtime_environment.json -r allure


echo =========================================
echo GENERANDO ALLURE
echo =========================================

call allure generate --single-file allure-results --clean -o allure-report

echo =========================================
echo REPORTE GENERADO
echo =========================================

pause