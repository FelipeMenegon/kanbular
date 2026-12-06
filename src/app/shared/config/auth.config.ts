// Configuração da autenticação no navegador.
//
// O REPOSITÓRIO É PÚBLICO. Aqui só entra o que pode ser público por definição:
// endereço da API e a chave PÚBLICA de assinatura do servidor. Chave privada,
// senha de banco, segredo de sessão etc. nunca entram no git: ficam em
// variáveis de ambiente / cofre de segredos do servidor.

export const AUTH_API = 'http://localhost:5057/api/auth';

// Chave pública ML-DSA-65 do servidor (FIPS 204), em base64, 1952 bytes.
// Fica fixada no app: o navegador só aceita handshakes assinados por ela.
// Vazia enquanto o backend de autenticação não existir; com ela vazia o login
// é recusado antes de enviar qualquer coisa.
export const SERVER_SIGNING_KEY = '';
