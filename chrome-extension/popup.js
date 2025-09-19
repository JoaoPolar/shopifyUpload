// Gerenciamento de tabs
document.addEventListener('DOMContentLoaded', function() {
    initializeTabs();
    loadSavedConfig();
    setupEventListeners();
});

function initializeTabs() {
    const tabs = document.querySelectorAll('.tab');
    const tabContents = document.querySelectorAll('.tab-content');

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetTab = tab.dataset.tab;
            
            // Remove active class from all tabs and contents
            tabs.forEach(t => t.classList.remove('active'));
            tabContents.forEach(content => content.classList.remove('active'));
            
            // Add active class to clicked tab and corresponding content
            tab.classList.add('active');
            document.getElementById(`${targetTab}-tab`).classList.add('active');
        });
    });
}

function setupEventListeners() {
    // Configurações
    document.getElementById('save-config').addEventListener('click', saveConfiguration);
    document.getElementById('test-connection').addEventListener('click', testConnection);
    
    // Upload Manual
    document.getElementById('upload-manual').addEventListener('click', processManualUpload);
    
    // Contadores de caracteres SEO
    document.getElementById('collection-seo-title').addEventListener('input', updateSeoTitleCounter);
    document.getElementById('collection-seo-description').addEventListener('input', updateSeoDescCounter);
    
    // Upload CSV
    document.getElementById('csv-file').addEventListener('change', handleFileSelection);
    document.getElementById('upload-csv').addEventListener('click', processCSV);
    
    // Coleções
    document.getElementById('list-collections').addEventListener('click', listCollections);
    document.getElementById('collection-search').addEventListener('input', filterCollections);
}

// === CONFIGURAÇÕES ===
async function saveConfiguration() {
    const shopifyUrl = document.getElementById('shopify-url').value.trim();
    const apiKey = document.getElementById('api-key').value.trim();
    
    if (!shopifyUrl || !apiKey) {
        showStatus('config-status', 'Por favor, preencha todos os campos.', 'error');
        return;
    }
    
    // Validar formato da URL
    if (!shopifyUrl.includes('.myshopify.com')) {
        showStatus('config-status', 'URL deve conter .myshopify.com', 'error');
        return;
    }
    
    try {
        await chrome.storage.sync.set({
            shopifyUrl: shopifyUrl,
            apiKey: apiKey
        });
        
        showStatus('config-status', '✅ Configurações salvas com sucesso!', 'success');
    } catch (error) {
        showStatus('config-status', 'Erro ao salvar configurações: ' + error.message, 'error');
    }
}

async function loadSavedConfig() {
    try {
        const result = await chrome.storage.sync.get(['shopifyUrl', 'apiKey']);
        
        if (result.shopifyUrl) {
            document.getElementById('shopify-url').value = result.shopifyUrl;
        }
        if (result.apiKey) {
            document.getElementById('api-key').value = result.apiKey;
        }
    } catch (error) {
        console.error('Erro ao carregar configurações:', error);
    }
}

async function testConnection() {
    const shopifyUrl = document.getElementById('shopify-url').value.trim();
    const apiKey = document.getElementById('api-key').value.trim();
    
    if (!shopifyUrl || !apiKey) {
        showStatus('config-status', 'Por favor, preencha todos os campos primeiro.', 'error');
        return;
    }
    
    showStatus('config-status', '🔍 Testando conexão...', 'info');
    
    try {
        const response = await makeShopifyRequest(shopifyUrl, apiKey, `
            query {
                shop {
                    name
                    myshopifyDomain
                }
            }
        `);
        
        if (response.data && response.data.shop) {
            const shopName = response.data.shop.name;
            const shopDomain = response.data.shop.myshopifyDomain;
            showStatus('config-status', `✅ Conexão bem-sucedida! Loja: ${shopName} (${shopDomain})`, 'success');
        } else {
            showStatus('config-status', '❌ Falha na conexão. Verifique suas credenciais.', 'error');
        }
    } catch (error) {
        showStatus('config-status', `❌ Erro na conexão: ${error.message}`, 'error');
    }
}

// === UPLOAD MANUAL ===
async function processManualUpload() {
    const collectionUrl = document.getElementById('collection-url').value.trim();
    const collectionHtml = document.getElementById('collection-html').value.trim();
    const seoTitle = document.getElementById('collection-seo-title').value.trim();
    const seoDescription = document.getElementById('collection-seo-description').value.trim();
    
    if (!collectionUrl) {
        showStatus('manual-status', 'Por favor, informe a URL da coleção.', 'error');
        return;
    }
    
    if (!seoTitle && !seoDescription && !collectionHtml) {
        showStatus('manual-status', 'Por favor, preencha pelo menos um campo para atualizar a coleção.', 'error');
        return;
    }
    
    // Verificar configurações
    const config = await chrome.storage.sync.get(['shopifyUrl', 'apiKey']);
    if (!config.shopifyUrl || !config.apiKey) {
        showStatus('manual-status', 'Configure primeiro a URL e chave da API na aba Configuração.', 'error');
        return;
    }
    
    // Extrair o handle da coleção da URL
    const collectionHandle = extractCollectionHandle(collectionUrl);
    if (!collectionHandle) {
        showStatus('manual-status', 'URL inválida. Use o formato: https://sua-loja.myshopify.com/collections/handle-da-colecao', 'error');
        return;
    }
    
    showStatus('manual-status', '🔍 Buscando coleção...', 'info');
    
    try {
        // Primeiro, buscar a coleção pelo handle para obter o ID
        const collectionId = await getCollectionIdByHandle(config.shopifyUrl, config.apiKey, collectionHandle);
        
        if (!collectionId) {
            showStatus('manual-status', `❌ Coleção não encontrada com o handle: ${collectionHandle}`, 'error');
            return;
        }
        
        showStatus('manual-status', '🔄 Atualizando coleção...', 'info');
        
        // Atualizar a coleção com os novos dados (SEO e/ou HTML)
        await updateCollectionWithSEO(config.shopifyUrl, config.apiKey, collectionId, {
            descriptionHtml: collectionHtml ? normalizeHtmlToInline(collectionHtml) : null,
            seoTitle: seoTitle || null,
            seoDescription: seoDescription || null
        });
        
        showStatus('manual-status', '✅ Coleção atualizada com sucesso!', 'success');
        
        // Limpar os campos após sucesso
        document.getElementById('collection-url').value = '';
        document.getElementById('collection-html').value = '';
        document.getElementById('collection-seo-title').value = '';
        document.getElementById('collection-seo-description').value = '';
        
    } catch (error) {
        showStatus('manual-status', `❌ Erro ao atualizar coleção: ${error.message}`, 'error');
    }
}

function extractCollectionHandle(url) {
    try {
        // Extrair handle da URL (ex: https://loja.myshopify.com/collections/categoria-exemplo)
        const urlObj = new URL(url);
        const pathParts = urlObj.pathname.split('/');
        const collectionsIndex = pathParts.indexOf('collections');
        
        if (collectionsIndex !== -1 && pathParts[collectionsIndex + 1]) {
            return pathParts[collectionsIndex + 1];
        }
        
        return null;
    } catch (error) {
        return null;
    }
}

async function getCollectionIdByHandle(shopifyUrl, apiKey, handle) {
    try {
        const query = `
            query getCollectionByHandle($handle: String!) {
                collectionByHandle(handle: $handle) {
                    id
                    title
                    handle
                }
            }
        `;
        
        const variables = { handle: handle };
        
        const response = await makeShopifyRequest(shopifyUrl, apiKey, query, variables);
        
        if (response.data && response.data.collectionByHandle) {
            return response.data.collectionByHandle.id;
        }
        
        return null;
    } catch (error) {
        console.error('Erro ao buscar coleção por handle:', error);
        throw error;
    }
}

// Nova função para buscar dados completos da coleção (incluindo SEO atual)
async function getCollectionData(shopifyUrl, apiKey, collectionId) {
    try {
        const query = `
            query getCollection($id: ID!) {
                collection(id: $id) {
                    id
                    title
                    handle
                    descriptionHtml
                    seo {
                        title
                        description
                    }
                }
            }
        `;
        
        const variables = { id: collectionId };
        
        const response = await makeShopifyRequest(shopifyUrl, apiKey, query, variables);
        
        if (response.data && response.data.collection) {
            return response.data.collection;
        }
        
        return null;
    } catch (error) {
        console.error('Erro ao buscar dados da coleção:', error);
        throw error;
    }
}

// === UPLOAD CSV ===
function handleFileSelection() {
    const fileInput = document.getElementById('csv-file');
    const uploadButton = document.getElementById('upload-csv');
    
    if (fileInput.files.length > 0) {
        uploadButton.disabled = false;
        const file = fileInput.files[0];
        showStatus('upload-status', `📄 Arquivo selecionado: ${file.name} (${(file.size/1024).toFixed(1)} KB)`, 'info');
    } else {
        uploadButton.disabled = true;
    }
}

async function processCSV() {
    const fileInput = document.getElementById('csv-file');
    const file = fileInput.files[0];
    
    if (!file) {
        showStatus('upload-status', 'Por favor, selecione um arquivo CSV.', 'error');
        return;
    }
    
    // Verificar configurações
    const config = await chrome.storage.sync.get(['shopifyUrl', 'apiKey']);
    if (!config.shopifyUrl || !config.apiKey) {
        showStatus('upload-status', 'Configure primeiro a URL e chave da API na aba Configuração.', 'error');
        return;
    }
    
    showStatus('upload-status', '📖 Lendo arquivo CSV...', 'info');
    showProgress(0);
    
    try {
        const csvText = await readFileAsText(file);
        const collections = parseCSV(csvText);
        
        if (collections.length === 0) {
            showStatus('upload-status', 'Nenhuma coleção encontrada no CSV.', 'error');
            hideProgress();
            return;
        }
        
        showStatus('upload-status', `🔄 Processando ${collections.length} coleções...`, 'info');
        
        let successful = 0;
        let failed = 0;
        
        for (let i = 0; i < collections.length; i++) {
            const collection = collections[i];
            const progress = ((i + 1) / collections.length) * 100;
            showProgress(progress);
            
            try {
                // Determinar se é URL ou ID
                let collectionId = collection.identifier;
                
                // Se for uma URL, converter para ID do Shopify
                if (collection.identifier.startsWith('http')) {
                    const handle = extractCollectionHandle(collection.identifier);
                    if (!handle) {
                        throw new Error(`URL inválida: ${collection.identifier}`);
                    }
                    
                    showStatus('upload-status', `🔍 Buscando coleção: ${handle}...`, 'info');
                    collectionId = await getCollectionIdByHandle(config.shopifyUrl, config.apiKey, handle);
                    
                    if (!collectionId) {
                        throw new Error(`Coleção não encontrada: ${handle}`);
                    }
                }
                
                // Debug: Log dos dados que serão enviados
                console.log('📤 Dados a serem enviados para a coleção:', collection.identifier);
                console.log('  - Description HTML:', collection.description ? collection.description.substring(0, 100) + '...' : 'null');
                console.log('  - SEO Title:', collection.seoTitle || 'null');
                console.log('  - SEO Description:', collection.seoDescription ? collection.seoDescription.substring(0, 100) + '...' : 'null');
                
                // Usar a nova função que suporta SEO
                await updateCollectionWithSEO(config.shopifyUrl, config.apiKey, collectionId, {
                    descriptionHtml: collection.description ? normalizeHtmlToInline(collection.description) : null,
                    seoTitle: collection.seoTitle || null,
                    seoDescription: collection.seoDescription || null
                });
                successful++;
                showStatus('upload-status', `✅ ${successful}/${collections.length} processadas`, 'info');
            } catch (error) {
                failed++;
                console.error(`Erro na coleção ${collection.identifier}:`, error);
            }
            
            // Pausa entre requisições
            await new Promise(resolve => setTimeout(resolve, 500));
        }
        
        hideProgress();
        showStatus('upload-status', `🎉 Concluído! ✅ ${successful} sucessos, ❌ ${failed} falhas`, successful > 0 ? 'success' : 'error');
        
    } catch (error) {
        hideProgress();
        showStatus('upload-status', `❌ Erro ao processar CSV: ${error.message}`, 'error');
    }
}

function parseCSV(csvText) {
    const lines = csvText.split('\n').filter(line => line.trim());
    const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().trim());
    
    // Detectar colunas - aceita múltiplos formatos
    // IMPORTANTE: Verificar campos SEO primeiro para evitar conflitos com 'desc' genérico
    const idIndex = headers.findIndex(h => 
        h.includes('id') || h.includes('url') || h === 'link'
    );
    const seoTitleIndex = headers.findIndex(h => 
        h.includes('seo_title') || h.includes('seo-title') || h.includes('title_seo') || h.includes('meta_title')
    );
    const seoDescIndex = headers.findIndex(h => 
        h.includes('seo_desc') || h.includes('seo-desc') || h.includes('meta_desc') || h.includes('seo_description')
    );
    // Verificar 'description' genérico por último, excluindo os campos SEO já identificados
    const descIndex = headers.findIndex((h, index) => 
        (h.includes('description') || h === 'texto' || h === 'content') && 
        index !== seoDescIndex // Não usar o mesmo índice já identificado como SEO
    );
    
    // Debug: Log do mapeamento de colunas
    console.log('🔍 Mapeamento de colunas CSV:');
    console.log('Headers:', headers);
    console.log('ID Index:', idIndex, '→', headers[idIndex]);
    console.log('SEO Title Index:', seoTitleIndex, '→', headers[seoTitleIndex]);
    console.log('SEO Description Index:', seoDescIndex, '→', headers[seoDescIndex]);
    console.log('Description Index:', descIndex, '→', headers[descIndex]);
    
    if (idIndex === -1) {
        throw new Error('CSV deve conter uma coluna para identificar a coleção: "id", "url" ou "link"');
    }
    
    // Pelo menos um campo de dados deve estar presente no cabeçalho
    if (descIndex === -1 && seoTitleIndex === -1 && seoDescIndex === -1) {
        throw new Error('CSV deve conter pelo menos uma coluna de dados: "description", "seo_title" ou "seo_description"');
    }
    
    const collections = [];
    
    for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        
        if (values.length > idIndex && values[idIndex]) {
            const collection = {
                identifier: values[idIndex] // Pode ser ID ou URL
            };
            
            // Adicionar campos opcionais se existirem
            if (descIndex !== -1 && values[descIndex]) {
                collection.description = values[descIndex];
            }
            if (seoTitleIndex !== -1 && values[seoTitleIndex]) {
                collection.seoTitle = values[seoTitleIndex];
            }
            if (seoDescIndex !== -1 && values[seoDescIndex]) {
                collection.seoDescription = values[seoDescIndex];
            }
            
            // Só adicionar se pelo menos um campo de dados estiver presente
            if (collection.description || collection.seoTitle || collection.seoDescription) {
                collections.push(collection);
            }
        }
    }
    
    return collections;
}

// Função auxiliar para fazer parsing correto de linhas CSV, respeitando aspas
function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    let i = 0;
    
    while (i < line.length) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                // Aspas duplas escapadas dentro de aspas
                current += '"';
                i += 2;
            } else {
                // Início ou fim de aspas
                inQuotes = !inQuotes;
                i++;
            }
        } else if (char === ',' && !inQuotes) {
            // Vírgula fora de aspas - fim do campo
            result.push(current.trim());
            current = '';
            i++;
        } else {
            // Caractere normal
            current += char;
            i++;
        }
    }
    
    // Adicionar o último campo
    result.push(current.trim());
    
    return result;
}

// Função para normalizar HTML identado em formato inline
function normalizeHtmlToInline(html) {
    if (!html || typeof html !== 'string') {
        return html;
    }
    
    return html
        // Remove quebras de linha e espaços em excesso entre tags
        .replace(/>\s+</g, '><')
        // Remove espaços no início e fim de cada linha
        .replace(/^\s+/gm, '')
        // Remove quebras de linha vazias
        .replace(/\n\s*\n/g, '\n')
        // Remove quebras de linha restantes
        .replace(/\n/g, '')
        // Remove espaços múltiplos dentro do conteúdo das tags (preservando espaços únicos)
        .replace(/\s{2,}/g, ' ')
        // Remove espaços no início e fim da string
        .trim();
}

// === COLEÇÕES ===
let allCollections = [];

async function listCollections() {
    const config = await chrome.storage.sync.get(['shopifyUrl', 'apiKey']);
    if (!config.shopifyUrl || !config.apiKey) {
        showStatus('collections-status', 'Configure primeiro a URL e chave da API.', 'error');
        return;
    }
    
    showStatus('collections-status', '📋 Carregando coleções...', 'info');
    
    try {
        const response = await makeShopifyRequest(config.shopifyUrl, config.apiKey, `
            query {
                collections(first: 250) {
                    edges {
                        node {
                            id
                            title
                            handle
                            descriptionHtml
                        }
                    }
                }
            }
        `);
        
        if (response.data && response.data.collections) {
            allCollections = response.data.collections.edges.map(edge => edge.node);
            displayCollections(allCollections);
            showStatus('collections-status', `✅ ${allCollections.length} coleções carregadas`, 'success');
        } else {
            showStatus('collections-status', '❌ Erro ao carregar coleções', 'error');
        }
    } catch (error) {
        showStatus('collections-status', `❌ Erro: ${error.message}`, 'error');
    }
}

function displayCollections(collections) {
    const container = document.getElementById('collections-list');
    
    if (collections.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #6c757d; padding: 20px;">Nenhuma coleção encontrada</p>';
        return;
    }
    
    container.innerHTML = collections.map(collection => `
        <div style="
            border: 1px solid #e1e5e9; 
            border-radius: 8px; 
            padding: 12px; 
            margin-bottom: 10px; 
            font-size: 12px;
            background: #f8f9fa;
            word-wrap: break-word;
            overflow-wrap: break-word;
        ">
            <div style="
                font-weight: 600; 
                color: #495057; 
                margin-bottom: 6px;
                word-break: break-word;
                line-height: 1.3;
            ">${collection.title}</div>
            <div style="
                color: #6c757d; 
                margin: 3px 0;
                font-size: 10px;
                word-break: break-all;
            ">Handle: ${collection.handle}</div>
            <div style="
                color: #6c757d; 
                font-size: 9px;
                word-break: break-all;
                opacity: 0.8;
            ">ID: ${collection.id}</div>
            ${collection.descriptionHtml ? `
                <div style="
                    color: #6c757d; 
                    margin-top: 8px; 
                    font-size: 10px;
                    line-height: 1.3;
                    max-height: 40px;
                    overflow: hidden;
                    word-break: break-word;
                    background: white;
                    padding: 6px;
                    border-radius: 4px;
                    border-left: 3px solid #667eea;
                ">
                    <strong>Descrição:</strong><br/>
                    ${collection.descriptionHtml.replace(/<[^>]*>/g, '').substring(0, 80)}${collection.descriptionHtml.length > 80 ? '...' : ''}
                </div>
            ` : ''}
        </div>
    `).join('');
}

function filterCollections() {
    const searchTerm = document.getElementById('collection-search').value.toLowerCase();
    const filtered = allCollections.filter(collection => 
        collection.title.toLowerCase().includes(searchTerm) ||
        collection.handle.toLowerCase().includes(searchTerm)
    );
    displayCollections(filtered);
}

// === FUNÇÕES UTILITÁRIAS ===
async function makeShopifyRequest(shopifyUrl, apiKey, query, variables = {}) {
    const response = await fetch(`${shopifyUrl}/admin/api/2024-01/graphql.json`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': apiKey,
        },
        body: JSON.stringify({ query, variables }),
    });
    
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data.errors) {
        throw new Error(data.errors[0].message);
    }
    
    return data;
}

// Função original mantida para compatibilidade com CSV
async function updateCollection(shopifyUrl, apiKey, collectionId, description) {
    const mutation = `
        mutation collectionUpdate($input: CollectionInput!) {
            collectionUpdate(input: $input) {
                collection {
                    id
                    title
                    descriptionHtml
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;
    
    const variables = {
        input: {
            id: collectionId,
            descriptionHtml: normalizeHtmlToInline(description)
        }
    };
    
    const response = await makeShopifyRequest(shopifyUrl, apiKey, mutation, variables);
    
    if (response.data?.collectionUpdate?.userErrors?.length > 0) {
        throw new Error(response.data.collectionUpdate.userErrors[0].message);
    }
    
    return response.data.collectionUpdate.collection;
}

// Nova função que suporta SEO e descrição HTML
async function updateCollectionWithSEO(shopifyUrl, apiKey, collectionId, updateData) {
    const mutation = `
        mutation collectionUpdate($input: CollectionInput!) {
            collectionUpdate(input: $input) {
                collection {
                    id
                    title
                    descriptionHtml
                    seo {
                        title
                        description
                    }
                }
                userErrors {
                    field
                    message
                }
            }
        }
    `;
    
    // Construir o input dinamicamente baseado nos dados fornecidos
    const input = {
        id: collectionId
    };
    
    // Adicionar descrição HTML se fornecida
    if (updateData.descriptionHtml) {
        input.descriptionHtml = normalizeHtmlToInline(updateData.descriptionHtml);
    }
    
    // Para campos SEO, precisamos fazer merge com dados existentes
    if (updateData.seoTitle || updateData.seoDescription) {
        // Buscar dados atuais da coleção para preservar campos não alterados
        const currentData = await getCollectionData(shopifyUrl, apiKey, collectionId);
        
        input.seo = {};
        
        // Preservar título SEO existente se não estiver sendo atualizado
        if (updateData.seoTitle) {
            input.seo.title = updateData.seoTitle;
        } else if (currentData && currentData.seo && currentData.seo.title) {
            input.seo.title = currentData.seo.title;
        }
        
        // Preservar descrição SEO existente se não estiver sendo atualizada
        if (updateData.seoDescription) {
            input.seo.description = updateData.seoDescription;
        } else if (currentData && currentData.seo && currentData.seo.description) {
            input.seo.description = currentData.seo.description;
        }
    }
    
    const variables = { input };
    
    const response = await makeShopifyRequest(shopifyUrl, apiKey, mutation, variables);
    
    if (response.data?.collectionUpdate?.userErrors?.length > 0) {
        throw new Error(response.data.collectionUpdate.userErrors[0].message);
    }
    
    return response.data.collectionUpdate.collection;
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = e => resolve(e.target.result);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

function showStatus(elementId, message, type) {
    const statusEl = document.getElementById(elementId);
    statusEl.textContent = message;
    statusEl.className = `status ${type}`;
    statusEl.style.display = 'block';
}

function showProgress(percentage) {
    const progressContainer = document.getElementById('upload-progress');
    const progressBar = document.getElementById('progress-bar');
    
    progressContainer.style.display = 'block';
    progressBar.style.width = percentage + '%';
}

function hideProgress() {
    document.getElementById('upload-progress').style.display = 'none';
}

// === CONTADORES DE CARACTERES SEO ===
function updateSeoTitleCounter() {
    const input = document.getElementById('collection-seo-title');
    const counter = document.getElementById('seo-title-counter');
    const length = input.value.length;
    const maxLength = 60;
    
    counter.textContent = `${length}/${maxLength} caracteres`;
    
    // Remover classes anteriores
    counter.classList.remove('warning', 'danger');
    
    // Adicionar classe baseada no comprimento
    if (length > maxLength * 0.9) { // 90% do limite
        counter.classList.add('danger');
    } else if (length > maxLength * 0.8) { // 80% do limite
        counter.classList.add('warning');
    }
}

function updateSeoDescCounter() {
    const input = document.getElementById('collection-seo-description');
    const counter = document.getElementById('seo-desc-counter');
    const length = input.value.length;
    const maxLength = 160;
    
    counter.textContent = `${length}/${maxLength} caracteres`;
    
    // Remover classes anteriores
    counter.classList.remove('warning', 'danger');
    
    // Adicionar classe baseada no comprimento
    if (length > maxLength * 0.9) { // 90% do limite
        counter.classList.add('danger');
    } else if (length > maxLength * 0.8) { // 80% do limite
        counter.classList.add('warning');
    }
}
