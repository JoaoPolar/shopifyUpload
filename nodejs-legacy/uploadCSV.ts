import dotenv from 'dotenv';
import fetch from 'node-fetch';
import * as fs from 'fs';
import * as csv from 'csv-parser';

dotenv.config();

const shopifyUrl = process.env.SHOPIFY_ADM_URL;
const accessToken = process.env.SHOPIFY_ADM_API_KEY;

interface CollectionData {
  id: string;
  descricao: string;
}

async function lerCSV(): Promise<CollectionData[]> {
  return new Promise((resolve, reject) => {
    const results: CollectionData[] = [];
    
    fs.createReadStream('collections.csv')
      .pipe(csv.default())
      .on('data', (data: any) => {
        // Assumindo que o CSV tem colunas 'id' e 'descricao'
        results.push({
          id: data.id,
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
      console.log(`\n🔄 Processando coleção: ${collection.id}`);
      
      const sucesso = await atualizarUmaColecao(collection.id, collection.descricao);
      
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
    console.log('\n💡 Certifique-se de que o arquivo "collections.csv" existe na raiz do projeto');
    console.log('💡 O arquivo deve ter as colunas: id,descricao');
  }
}

// Executar a função
processarCSV();
