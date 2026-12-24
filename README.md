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
dotnet ef database update --project Kanbular.Api
dotnet run --project Kanbular.Api
```

O `database update` cria ou atualiza as tabelas: rode de novo quando chegar uma migração
nova.

### Os dois juntos no VS Code

Na aba Run and Debug, escolha **Kanbular (Front + API)** e aperte F5.

### Testes

```bash
cd backend && dotnet test
cd frontend && npm test -- --watch=false
```

O GitHub roda os dois, e monta as imagens do servidor, a cada push na `master` e em cada
pull request (`.github/workflows/ci.yml`).

### Ícones

O site serve as próprias fontes, e a dos ícones tem só os que o código usa. Ao usar um
ícone novo, rode `npm run icons` na pasta `frontend` e faça o commit do que mudar em
`src/fonts`. Se esquecer, os testes e o build param e dizem qual ícone falta.

### Idiomas

O site existe em português, inglês e espanhol. Abre no idioma do sistema da pessoa (em
inglês, se for outro), e dá para trocar em **Configurações › Aparência**.

O português fica escrito no próprio código, e as traduções usam esse texto como chave:

- **Site:** `frontend/src/app/shared/i18n/en.ts` e `es.ts`. No HTML, marque o texto com
  `i18n` (ou use `| t`); no TypeScript, `t('Texto com {nome}', { nome })`.
- **API:** `backend/Kanbular.Api/Localization/Translations.cs`. No código, `T("Texto")`.

Ao criar ou mudar um texto, traduza nos dois idiomas. Se esquecer, os testes e o build param
e dizem qual falta (no site, `npm run i18n` confere na hora).

## Templates oficiais do Marketplace

Ficam no código, em `backend/Kanbular.Api/Services/OfficialTemplates.cs`. Para criar,
mudar ou tirar um, edite esse arquivo e reinicie a API: ela acerta o banco sozinha ao
subir. Mudar um template mantém as curtidas e os comentários; tirar apaga os dois. As
cópias de quem já usou continuam nos dois casos.

As traduções ficam ao lado, em `OfficialTemplatesEn.cs` e `OfficialTemplatesEs.cs`, com a
mesma estrutura: mudou um, mude os três.

## Publicar o site

O `docker-compose.prod.yml` sobe tudo em um servidor com Docker: banco, API, site com
HTTPS automático (Caddy) e uma cópia diária do banco.

1. Aponte o domínio (registro A no DNS) para o servidor e libere as portas 80 e 443.
2. Crie o par de chaves do captcha em Cloudflare › Turnstile, para esse domínio.
3. No servidor, com o repositório clonado:

   ```bash
   cp .env.example .env   # preencha
   docker compose -f docker-compose.prod.yml up -d --build
   ```

4. Crie a sua conta **antes** de divulgar o site: a primeira é a do dono (ver o painel).

Para publicar uma versão nova: `git pull` e o mesmo comando. As tabelas do banco são
atualizadas antes de a API subir, e quem está logado continua logado.

As duas chaves do captcha são um par: trocar só uma faz todo login ser recusado. A do
site entra no build, por isso trocar qualquer uma pede o `--build`.

### O que a API exige

Em produção ela **não sobe** se faltar uma destas configurações (e diz qual). O
`docker-compose.prod.yml` já preenche todas a partir do `.env`:

| Variável                     | Valor                                                       |
| ---------------------------- | ----------------------------------------------------------- |
| `FrontendUrl`                | endereço do site, com `https://`                            |
| `ConnectionStrings__Default` | o banco                                                     |
| `Captcha__SecretKey`         | chave secreta do captcha                                    |
| `DataProtection__KeysPath`   | pasta fixa das chaves dos cookies; sem ela, cada publicação deslogaria todo mundo |

Opcionais: `Alerts__WebhookUrl` (webhook do Discord ou do Slack que recebe os erros
inesperados), `Authentication__Google__ClientId`, `Authentication__Google__ClientSecret`,
`Moderation__OpenAiKey` (o filtro de conteúdo) e `Email__ResendKey` com `Email__From` (a
confirmação de e-mail).

`https://SEU-DOMINIO/api/health` responde 200 quando a API e o banco estão de pé. Vale
apontar um serviço de monitoramento para lá: ele avisa quando o servidor inteiro cai, o
que o webhook não consegue.

### Sem o Docker

O site e a API ficam no mesmo endereço: o servidor repassa `/api`, inclusive WebSocket,
para a API. O `frontend/Caddyfile` mostra os cabeçalhos de segurança, o cache e as rotas
necessárias. Atualize o banco com `dotnet Kanbular.Api.dll migrar` e faça o build do site com
`npm run build -- --define "KANBULAR_CAPTCHA_SITE_KEY='SUA_CHAVE'"`.

### Backup

O serviço `backup` grava uma cópia do banco (com os anexos) por dia em `./backups` e apaga
as que completam 29 dias: os Termos prometem descartar em até 30. No `docker ps`, ele
aparece como `unhealthy` se faz mais de 26 horas que não sai uma cópia boa.

As cópias ficam **no mesmo servidor**. Copie a pasta para outro lugar também (e respeite
o mesmo prazo lá), senão perder o servidor é perder as duas coisas.

Para voltar uma cópia (isto **substitui** tudo que está no banco):

```bash
docker compose -f docker-compose.prod.yml stop api
docker compose -f docker-compose.prod.yml exec backup \
  pg_restore --clean --if-exists --no-owner -d kanbulardb /backups/ARQUIVO.dump
docker compose -f docker-compose.prod.yml up -d
```

## Limites de uso

Para ninguém encher o banco sozinho. Ficam em `backend/Kanbular.Api/Rules`.

| O quê                         | Limite                           |
| ----------------------------- | -------------------------------- |
| Anexos e imagens              | 200 MB por pessoa, 5 MB cada     |
| Anexos por tarefa             | 5                                |
| Projetos                      | 100 por pessoa                   |
| Tarefas                       | 2.000 por projeto                |
| Descrição da tarefa           | 20.000 letras                    |
| Comentários                   | 500 por tarefa                   |
| Templates publicados          | 50 por pessoa                    |
| Templates por dia             | 10 (3 nos primeiros 3 dias)      |
| Comentários no Marketplace    | 50 por dia (10 nos primeiros 3 dias) |
| Mudanças (criar, editar etc.) | 240 por minuto por pessoa        |
| Leituras                      | 600 por minuto por pessoa        |
| Conexão ao vivo               | 300 avisos por minuto, 30 abas   |
| Baixar meus dados             | 5 por hora por pessoa            |
| Senha errada                  | 10 em 15 minutos fazem esperar   |

Contra spam, comentários, nomes e o título e o resumo dos templates não aceitam links,
e-mails, telefones nem "chama no zap", e o mesmo comentário não pode ser repetido (`SpamRules.cs`). Palavrões são recusados em nomes, templates, comentários e tarefas
(`ProfanityRules.cs`).

O limite de senha errada vale para quem está errando: um navegador que já entrou na
conta tem uma contagem só dele, então um estranho não consegue trancar a dona para fora.

## Filtro de conteúdo

Confere templates e comentários do Marketplace, nomes, fotos de perfil e as imagens das
tarefas. Quem avalia é a API de moderação da OpenAI, que é de graça. O texto dos projetos
nunca é enviado: nele, nos nomes, templates e comentários, uma lista nossa procura palavrões
(`ProfanityRules.cs`). PDF e Word não são conferidos.

Para ligar, crie uma chave em platform.openai.com e coloque em `OPENAI_API_KEY` no `.env`
do servidor. No seu computador, rode em `backend/Kanbular.Api`:

```bash
dotnet user-secrets set "Moderation:OpenAiKey" "SUA_CHAVE"
```

| Resultado             | Template e comentário                  | Nome      | Foto e imagem de tarefa |
| --------------------- | -------------------------------------- | --------- | ---------------------- |
| Claramente pesado     | Recusado                               | Recusado  | Recusada               |
| Em dúvida             | Publicado, e entra nas denúncias       | Recusado, menos se for "sexual" | Recusada |
| A OpenAI não respondeu | Publicado, e entra nas denúncias      | Aceito    | Pede para tentar depois |

Recusa à toa ou deixa passar? Os limites ficam em `ModerationRules.cs`. O que já estava no
site antes de ligar o filtro não é conferido.

## Confirmação de e-mail

Quem cria a conta com senha, ou troca o e-mail, recebe um código de 6 números pelo
[Resend](https://resend.com). Quem entra com o Google não precisa: o e-mail já vem confirmado.

Sem confirmar, a pessoa usa os próprios projetos normalmente, mas não publica, edita template
nem comenta no Marketplace, e não manda convites. O aviso fica na aba **Sistema** do sino.

Para ligar no servidor, verifique o domínio no Resend, preencha `RESEND_API_KEY` e `EMAIL_FROM`
no `.env` e suba de novo. No seu computador, rode em `backend/Kanbular.Api`:

```bash
dotnet user-secrets set "Email:ResendKey" "SUA_CHAVE"
```

Sem `Email:From`, o Resend só entrega para o e-mail da sua conta de lá. Para os outros, em
desenvolvimento, o código aparece no terminal da API.

O código vale 15 minutos e 5 tentativas, e dá para pedir 5 por hora (`EmailCodes.cs`). O plano
grátis do Resend envia 100 e-mails por dia.

## Mudar os Termos de Uso

1. Mude o texto em `frontend/src/app/pages/terms/texts/terms-pt.html` e nas traduções,
   `terms-en.html` e `terms-es.html`.
2. Em `frontend/src/app/shared/config/legal.config.ts`, troque a versão e escreva o que mudou.
3. Em `backend/Kanbular.Api/Rules/LegalRules.cs`, troque a versão pela mesma data.

Quem aceitou uma versão anterior recebe o aviso na aba **Sistema** das notificações.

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

No servidor, rode o comando abaixo: ele mostra o endereço e os valores de `Admin__Path` e
`Admin__PasswordHash`. Copie para `ADMIN_PATH` e `ADMIN_PASSWORD_HASH` no `.env` e suba de
novo. Use um endereço e uma senha só do servidor, diferentes dos do seu computador.

```bash
docker compose -f docker-compose.prod.yml run --rm --no-deps api painel
```

- No servidor, crie a sua conta **antes** de divulgar o site: a primeira é a do dono.
  Se ela for excluída, nenhuma outra assume o lugar.
- Cinco senhas erradas seguidas travam a entrada por 15 minutos.
- A sessão cai com 30 minutos parada, em 8 horas ou quando a API reinicia.
- O site precisa estar em HTTPS.
- Atrás de um proxy (Nginx etc.), ligue `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`
  e deixe a API acessível só por ele. Sem isso, todos os visitantes parecem ter o
  mesmo IP no registro e no limite de tentativas do login.
