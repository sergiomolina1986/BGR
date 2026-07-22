@echo off
setlocal enabledelayedexpansion

REM =========================================
REM CONFIGURACION GENERAL
REM =========================================

set ROOT=D:\Automatizacion apis
set REPORT_ROOT=%ROOT%\reportes

REM =========================================
REM CREAR CARPETA REPORTES
REM =========================================

if not exist "%REPORT_ROOT%" (
    mkdir "%REPORT_ROOT%"
)

echo.
echo =========================================
echo INICIANDO PIPELINE
echo =========================================
echo Fecha: %date% %time%
echo.

REM =========================================
REM EJECUTAR TODOS LOS MODULOS
REM =========================================

call :runModule "Login"
call :runModule "Flujo completo"
call :runModule "02-Recuperacion acceso"
call :runModule "03-Validar pin tarjeta"
call :runModule "04-Guardar datos de usuario"
call :runModule "05-Validar factor de seguridad"
call :runModule "06 recuperar usuario"

REM =========================================
REM GENERAR ZIP FINAL
REM =========================================

echo.
echo =========================================
echo GENERANDO ZIP FINAL
echo =========================================

if exist "%ROOT%\Reportes_Allure.zip" (
    del "%ROOT%\Reportes_Allure.zip"
)

powershell -Command "Compress-Archive -Path '%REPORT_ROOT%\*' -DestinationPath '%ROOT%\Reportes_Allure.zip' -Force"
echo.
echo =========================================
echo PIPELINE FINALIZADO
echo =========================================

echo.
echo ZIP generado:
echo %ROOT%\Reportes_Allure.zip

pause
exit /b

REM =========================================
REM FUNCION PARA EJECUTAR MODULOS
REM =========================================

:runModule

set MODULE=%~1

echo.
echo =========================================
echo EJECUTANDO: !MODULE!
echo =========================================

pushd "%ROOT%\!MODULE!"

REM =========================================
REM EJECUTAR BAT INTERNO
REM =========================================

call ejecutar_auth_crypto.bat

if errorlevel 1 (
    echo ERROR EN !MODULE!
    popd
    exit /b 1
)

REM =========================================
REM RENOMBRAR Y COPIAR REPORTE ALLURE
REM =========================================

if exist allure-report (

    REM REEMPLAZAR ESPACIOS POR _
    set REPORT_NAME=!MODULE: =_!

    REM RENOMBRAR index.html
    if exist "allure-report\index.html" (
        ren "allure-report\index.html" "!REPORT_NAME!_report.html"
    )

    REM ELIMINAR REPORTE ANTERIOR
    if exist "%REPORT_ROOT%\!MODULE!" (
        rmdir /S /Q "%REPORT_ROOT%\!MODULE!"
    )

    REM COPIAR REPORTE
    xcopy allure-report "%REPORT_ROOT%\!MODULE!\" /E /I /Y

    echo.
    echo REPORTE COPIADO:
    echo %REPORT_ROOT%\!MODULE!\!REPORT_NAME!_report.html

) else (

    echo.
    echo NO SE ENCONTRO allure-report EN !MODULE!
)

popd

exit /b