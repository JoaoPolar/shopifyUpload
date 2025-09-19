@echo off
echo 🛍️ Shopify Collection Manager - Build Script
echo.

echo 📁 Criando pacote da extensão...

REM Criar pasta de build se não existir
if not exist "build" mkdir build

REM Remover build anterior se existir
if exist "build\shopify-extension.zip" del "build\shopify-extension.zip"

echo 📦 Compactando extensão...

REM Usar PowerShell para criar ZIP
powershell -Command "Compress-Archive -Path 'chrome-extension\*' -DestinationPath 'build\shopify-extension.zip' -Force"

if exist "build\shopify-extension.zip" (
    echo ✅ Extensão empacotada com sucesso!
    echo 📍 Local: build\shopify-extension.zip
    echo.
    echo 🚀 Para distribuir:
    echo    1. Compartilhe o arquivo build\shopify-extension.zip
    echo    2. Inclua o arquivo INSTALACAO.md
    echo    3. Instrua a equipe a descompactar e instalar
    echo.
) else (
    echo ❌ Erro ao criar o pacote!
    echo Verifique se a pasta chrome-extension existe
)

pause
