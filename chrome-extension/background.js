// Background script para a extensão Shopify Collection Manager
// Este script roda em background e pode ser usado para operações mais complexas

chrome.runtime.onInstalled.addListener(() => {
    console.log('Shopify Collection Manager instalado com sucesso!');
});

// Listener para mensagens do popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'makeShopifyRequest') {
        makeShopifyRequest(request.url, request.apiKey, request.query, request.variables)
            .then(response => sendResponse({ success: true, data: response }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // Indica que a resposta será assíncrona
    }
});

// Função para fazer requisições Shopify (pode ser usada para operações em lote)
async function makeShopifyRequest(shopifyUrl, apiKey, query, variables = {}) {
    try {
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
    } catch (error) {
        console.error('Erro na requisição Shopify:', error);
        throw error;
    }
}

// Função para processar CSV em lotes (pode ser útil para arquivos grandes)
async function processCSVInBatches(collections, shopifyUrl, apiKey, batchSize = 5) {
    const results = [];
    
    for (let i = 0; i < collections.length; i += batchSize) {
        const batch = collections.slice(i, i + batchSize);
        const batchPromises = batch.map(collection => 
            updateCollection(shopifyUrl, apiKey, collection.id, collection.description)
                .then(result => ({ success: true, collection: result }))
                .catch(error => ({ success: false, error: error.message, id: collection.id }))
        );
        
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
        
        // Pausa entre lotes para não sobrecarregar a API
        if (i + batchSize < collections.length) {
            await new Promise(resolve => setTimeout(resolve, 1000));
        }
    }
    
    return results;
}

// Função auxiliar para atualizar uma coleção (mantida para compatibilidade)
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
            descriptionHtml: description
        }
    };
    
    const response = await makeShopifyRequest(shopifyUrl, apiKey, mutation, variables);
    
    if (response.data?.collectionUpdate?.userErrors?.length > 0) {
        throw new Error(response.data.collectionUpdate.userErrors[0].message);
    }
    
    return response.data.collectionUpdate.collection;
}

// Função para buscar dados completos da coleção (incluindo SEO atual)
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

// Nova função que suporta SEO e descrição HTML para operações em lote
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
        input.descriptionHtml = updateData.descriptionHtml;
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

// Listener para quando a extensão é suspensa/reativada
chrome.runtime.onSuspend.addListener(() => {
    console.log('Shopify Collection Manager sendo suspensa...');
});

chrome.runtime.onStartup.addListener(() => {
    console.log('Shopify Collection Manager iniciada...');
});
