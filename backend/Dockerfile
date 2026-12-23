FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# primeiro só o projeto: os pacotes não são baixados de novo a cada mudança no código
COPY Kanbular.Api/Kanbular.Api.csproj Kanbular.Api/
RUN dotnet restore Kanbular.Api
COPY Kanbular.Api/ Kanbular.Api/
RUN dotnet publish Kanbular.Api --no-restore -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# as chaves dos cookies ficam aqui, num volume; a API não roda como root
RUN mkdir /keys && chown $APP_UID /keys && chmod 700 /keys
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Kanbular.Api.dll"]
