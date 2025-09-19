import dotenv from 'dotenv';
import fetch from 'node-fetch';
import * as readline from 'readline';

dotenv.config();

const shopifyUrl = process.env.SHOPIFY_ADM_URL;
const accessToken = process.env.SHOPIFY_ADM_API_KEY;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function atualizarDescricaoColecao() {
  try {
    // Pedir o ID da coleção
    const collectionId = await new Promise<string>((resolve) => {
      rl.question('Digite o ID da coleção (ex: gid://shopify/Collection/123456): ', (answer) => {
        resolve(answer);
      });
    });
    
    // Pedir a nova descrição
    const novaDescricao = await new Promise<string>((resolve) => {
      rl.question('Digite a nova descrição da coleção: ', (answer) => {
        resolve(answer);
        rl.close();
      });
    });

    // Mutation GraphQL para atualizar a descrição da coleção
    const mutation = `
      mutation collectionUpdate($input: CollectionInput!) {
        collectionUpdate(input: $input) {
          collection {
            id
            title
            description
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
    
    console.log('Resposta da atualização:');
    console.log(JSON.stringify(data, null, 2));
    
    if (data.data?.collectionUpdate?.userErrors?.length > 0) {
      console.error('Erros encontrados:', data.data.collectionUpdate.userErrors);
    } else {
      console.log('Coleção atualizada com sucesso!');
    }
    
  } catch (error) {
    console.error('Erro na requisição:', error);
  }
}

// Executar a função
atualizarDescricaoColecao();
