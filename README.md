# Kanbular

Quadro Kanban com frontend em Angular e API em ASP.NET Core.

## Estrutura

```
kanbular/
├── frontend/   app Angular (npm, ng serve na porta 4200)
└── backend/    API .NET + Postgres via Docker (porta 5057)
```

## Como rodar

### Frontend

```bash
cd frontend
npm install
npm start
```

Abra `http://localhost:4200/`.

### Backend

```bash
cd backend
docker compose up -d
dotnet run --project Kanbular.Api
```

### Os dois juntos no VS Code

Na aba Run and Debug, escolha **Kanbular (Front + API)** e aperte F5.

## Templates oficiais do Marketplace

Ficam no código, em `backend/Kanbular.Api/Services/OfficialTemplates.cs`. Para criar,
mudar ou tirar um, edite esse arquivo e reinicie a API: ela acerta o banco sozinha ao
subir. Mudar um template mantém as curtidas e os comentários; tirar apaga os dois. As
cópias de quem já usou continuam nos dois casos.

## Publicar o site

Em produção a API **não sobe** se faltar uma destas configurações (e diz qual):

| Variável             | Valor                                                              |
| -------------------- | ------------------------------------------------------------------ |
| `FrontendUrl`        | endereço do site, com `https://`                                   |
| `Captcha__SecretKey` | chave secreta do captcha, criada em Cloudflare › Turnstile          |

A chave **do site** do captcha, que faz par com a secreta, vai em
`frontend/src/app/shared/config/captcha.config.ts`. Trocar só uma das duas faz todo
login ser recusado.

As páginas já saem do `npm run build` com a Content Security Policy dentro do
`index.html`. Estas proteções só funcionam como cabeçalho, então quem entrega o site
precisa mandar. No Nginx:

```nginx
add_header Content-Security-Policy "frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Strict-Transport-Security "max-age=31536000" always;
```

O site e a API ficam no mesmo endereço: o servidor repassa `/api`, inclusive
WebSocket, para a API.

## Painel de administração

Serve para cuidar das contas (editar, trocar senha, bloquear, desconectar,
excluir), dos projetos e do que é publicado no Marketplace. Fica no próprio
site e só abre com três coisas juntas: o endereço secreto, a **primeira conta criada
no site** logada, e a senha do painel.
Para qualquer outra pessoa o endereço simplesmente não existe.

Este repositório é público: o endereço e a senha **nunca** entram no git. Para
ligar o painel, ou trocar a senha dele, rode:

```bash
cd backend/Kanbular.Api
dotnet ef database update
dotnet run -- painel
```

O comando pede a senha que você quer usar (ela não aparece na tela), mostra o
endereço e já deixa tudo salvo no seu computador (user-secrets). Da senha fica só o
hash: se esquecer, rode de novo e crie outra. Reinicie a API depois.

No servidor, rode `dotnet Kanbular.Api.dll painel`: ele mostra duas variáveis de
ambiente (`Admin__Path` e `Admin__PasswordHash`) para você configurar lá. Use um
endereço e uma senha só do servidor, diferentes dos do seu computador.

- No servidor, crie a sua conta **antes** de divulgar o site: a primeira é a do dono.
  Se ela for excluída, nenhuma outra assume o lugar.
- Cinco senhas erradas seguidas travam a entrada por 15 minutos.
- A sessão cai com 30 minutos parada, em 8 horas ou quando a API reinicia.
- O site precisa estar em HTTPS.
- Atrás de um proxy (Nginx etc.), ligue `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`
  e deixe a API acessível só por ele. Sem isso, todos os visitantes parecem ter o
  mesmo IP no registro e no limite de tentativas do login.
