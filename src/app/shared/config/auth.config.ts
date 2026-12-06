// Configuração do login no navegador.
//
// O REPOSITÓRIO É PÚBLICO: aqui só entra o que pode ser público, como o
// endereço da API. Senha do banco, segredos de sessão etc. nunca entram no
// git: ficam em variáveis de ambiente no servidor.

// HTTPS, não HTTP: a senha só pode viajar por conexão cifrada. 7287 é a porta
// HTTPS da API em desenvolvimento (backend/Kanbular.Api/Properties/launchSettings.json).
export const AUTH_API = 'https://localhost:7287/api/auth';
