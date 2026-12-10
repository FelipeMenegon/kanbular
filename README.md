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
