import dotenv from 'dotenv';
import fetch from 'node-fetch';
import * as fs from 'fs';
import * as csv from 'csv-parser';

dotenv.config();

const shopifyUrl = process.env.SHOPIFY_ADM_URL;
const accessToken = process.env.SHOPIFY_ADM_API_KEY;

interface CollectionData {
  url: string;
  descricao: string;
}

async function lerCSV(): Promise<CollectionData[]> {
  return new Promise((resolve, reject) => {
    const results: CollectionData[] = [];
    
    fs.createReadStream('collections-handle.csv')
      .pipe(csv.default())
      .on('data', (data: any) => {
        // Assumindo que o CSV tem colunas 'url' e 'descricao'
        results.push({
          url: data.url,
          descricao: data.descricao
        });
      })
      .on('end', () => {
        resolve(results);
      })
      .on('error', (error: any) => {
        reject(error);
      });
  });
}

function extrairHandle(url: string): string {
  // Remove @ se existir no início
  const cleanUrl = url.startsWith('@') ? url.substring(1) : url;
  
  // Extrai o handle da URL (ex: https://www.mgparts.com.br/collections/jarras -> jarras)
  const match = cleanUrl.match(/\/collections\/([^\/\?#]+)/);
  return match?.[1] || '';
}

async function buscarIdPorHandle(handle: string): Promise<string | null> {
  try {
    const query = `
      query {
        collectionByHandle(handle: "${handle}") {
          id
          title
        }
      }
    `;

    const response = await fetch(`${shopifyUrl}/admin/api/2024-01/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken!,
      },
      body: JSON.stringify({ query }),
    });

    const data = await response.json() as any;
    
    if (data.data?.collectionByHandle?.id) {
      return data.data.collectionByHandle.id;
    }
    
    return null;
  } catch (error) {
    console.error(`❌ Erro ao buscar coleção pelo handle ${handle}:`, error);
    return null;
  }
}

async function atualizarUmaColecao(collectionId: string, novaDescricao: string) {
  try {
    // Mutation GraphQL para atualizar a descrição da coleção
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
        descriptionHtml: novaDescricao
      }
    };

    const response = await fetch(`${shopifyUrl}/admin/api/2024-01/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': accessToken!,
      },
      body: JSON.stringify({ 
        query: mutation,
        variables: variables
      }),
    });

    const data = await response.json() as any;
    
    if (data.data?.collectionUpdate?.userErrors?.length > 0) {
      console.error(`❌ Erro na coleção ${collectionId}:`, data.data.collectionUpdate.userErrors);
      return false;
    } else {
      console.log(`✅ Coleção ${collectionId} atualizada com sucesso!`);
      return true;
    }
    
  } catch (error) {
    console.error(`❌ Erro na requisição para coleção ${collectionId}:`, error);
    return false;
  }
}

async function processarCSV() {
  try {
    console.log('📖 Lendo arquivo collections.csv...');
    const collections = await lerCSV();
    
    console.log(`📊 Encontradas ${collections.length} coleções para atualizar`);
    
    let sucessos = 0;
    let erros = 0;
    
    for (const collection of collections) {
      console.log(`\n🔄 Processando URL: ${collection.url}`);
      
      // Extrair handle da URL
      const handle = extrairHandle(collection.url);
      if (!handle) {
        console.error(`❌ Não foi possível extrair handle da URL: ${collection.url}`);
        erros++;
        continue;
      }
      
      console.log(`🔍 Handle extraído: ${handle}`);
      
      // Buscar ID da coleção pelo handle
      const collectionId = await buscarIdPorHandle(handle);
      if (!collectionId) {
        console.error(`❌ Coleção não encontrada para o handle: ${handle}`);
        erros++;
        continue;
      }
      
      console.log(`🎯 ID encontrado: ${collectionId}`);
      
      // Atualizar a coleção
      const sucesso = await atualizarUmaColecao(collectionId, collection.descricao);
      
      if (sucesso) {
        sucessos++;
      } else {
        erros++;
      }
      
      // Pequena pausa entre requisições para não sobrecarregar a API
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    console.log(`\n📋 Resumo final:`);
    console.log(`✅ Sucessos: ${sucessos}`);
    console.log(`❌ Erros: ${erros}`);
    
  } catch (error) {
    console.error('❌ Erro ao ler o arquivo CSV:', error);
    console.log('\n💡 Certifique-se de que o arquivo "collections-handle.csv" existe na raiz do projeto');
    console.log('💡 O arquivo deve ter as colunas: url,descricao');
    console.log('💡 Exemplo de URL: https://www.mgparts.com.br/collections/jarras');
  }
}

// Executar a função
processarCSV();
