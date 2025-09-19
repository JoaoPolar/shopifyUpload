import dotenv from 'dotenv';
import fetch from 'node-fetch';

dotenv.config();

const shopifyUrl = process.env.SHOPIFY_ADM_URL;
const accessToken = process.env.SHOPIFY_ADM_API_KEY;

async function fazerRequisicaoGraphQL() {
  try {
    // Query GraphQL simples para pegar informações da loja
    const query = `
      query {
        collections(first: 250) {
          edges {
            node {
              id
              title
              handle
              seo {
                title
                description
              }
            }
          }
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

    const data = await response.json();
    
    console.log('Resposta da API Shopify:');
    console.log(JSON.stringify(data, null, 2));
    
  } catch (error) {
    console.error('Erro na requisição:', error);
  }
}

// Executar a função
fazerRequisicaoGraphQL();