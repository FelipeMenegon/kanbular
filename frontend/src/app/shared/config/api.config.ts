// Endereço da API.
//
// O REPOSITÓRIO É PÚBLICO: aqui só entra o que pode ser público, como o
// endereço da API. Senha do banco, segredos de sessão etc. nunca entram no
// git: ficam em variáveis de ambiente no servidor.
//
// "/api" sem o domínio: o navegador chama o mesmo endereço da página
// (localhost:4200) e o servidor do Angular repassa pra API em HTTPS
// (frontend/proxy.conf.json). Como tudo fica no mesmo endereço, o navegador
// manda o cookie de sessão sozinho em todas as chamadas, inclusive nas
// imagens dos anexos (<img src>). Em produção a página precisa estar em HTTPS.
export const API_URL = '/api';

export const AUTH_API = `${API_URL}/auth`;
export const PANEL_API = `${API_URL}/panel`;
