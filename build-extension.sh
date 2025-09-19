#!/bin/bash

echo "🛍️ Shopify Collection Manager - Build Script"
echo ""

echo "📁 Criando pacote da extensão..."

# Criar pasta de build se não existir
mkdir -p build

# Remover build anterior se existir
rm -f build/shopify-extension.zip

echo "📦 Compactando extensão..."

# Criar ZIP da extensão
cd chrome-extension
zip -r ../build/shopify-extension.zip .
cd ..

if [ -f "build/shopify-extension.zip" ]; then
    echo "✅ Extensão empacotada com sucesso!"
    echo "📍 Local: build/shopify-extension.zip"
    echo ""
    echo "🚀 Para distribuir:"
    echo "   1. Compartilhe o arquivo build/shopify-extension.zip"
    echo "   2. Inclua o arquivo INSTALACAO.md"
    echo "   3. Instrua a equipe a descompactar e instalar"
    echo ""
else
    echo "❌ Erro ao criar o pacote!"
    echo "Verifique se a pasta chrome-extension existe"
fi

echo "Pressione Enter para continuar..."
read
