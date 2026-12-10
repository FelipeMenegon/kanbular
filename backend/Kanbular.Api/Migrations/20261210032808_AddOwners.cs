using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kanbular.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddOwners : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Projects_IsMain",
                table: "Projects");

            migrationBuilder.AddColumn<int>(
                name: "OwnerId",
                table: "TaskAttachments",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "OwnerId",
                table: "Projects",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            // Os dados de antes do login não tinham dono: ficam com o primeiro
            // usuário cadastrado. O anexo fica com o dono do projeto da task;
            // a imagem colada que ainda não tem task, com o primeiro usuário.
            // Sem nenhum usuário, ninguém conseguiria abrir esses dados: são apagados.
            migrationBuilder.Sql("""
                UPDATE "Projects"
                SET "OwnerId" = (SELECT MIN("Id") FROM "Users")
                WHERE EXISTS (SELECT 1 FROM "Users");

                DELETE FROM "Projects" WHERE "OwnerId" = 0;

                UPDATE "TaskAttachments" AS a
                SET "OwnerId" = p."OwnerId"
                FROM "Tasks" AS t
                JOIN "Projects" AS p ON p."Id" = t."ProjectId"
                WHERE a."TaskId" = t."Id";

                UPDATE "TaskAttachments"
                SET "OwnerId" = (SELECT MIN("Id") FROM "Users")
                WHERE "OwnerId" = 0 AND EXISTS (SELECT 1 FROM "Users");

                DELETE FROM "TaskAttachments" WHERE "OwnerId" = 0;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_TaskAttachments_OwnerId",
                table: "TaskAttachments",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_OwnerId",
                table: "Projects",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_OwnerId_IsMain",
                table: "Projects",
                columns: new[] { "OwnerId", "IsMain" },
                unique: true,
                filter: "\"IsMain\"");

            migrationBuilder.AddForeignKey(
                name: "FK_Projects_Users_OwnerId",
                table: "Projects",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Projects_Users_OwnerId",
                table: "Projects");

            migrationBuilder.DropForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments");

            migrationBuilder.DropIndex(
                name: "IX_TaskAttachments_OwnerId",
                table: "TaskAttachments");

            migrationBuilder.DropIndex(
                name: "IX_Projects_OwnerId",
                table: "Projects");

            migrationBuilder.DropIndex(
                name: "IX_Projects_OwnerId_IsMain",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "OwnerId",
                table: "TaskAttachments");

            migrationBuilder.DropColumn(
                name: "OwnerId",
                table: "Projects");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_IsMain",
                table: "Projects",
                column: "IsMain",
                unique: true,
                filter: "\"IsMain\"");
        }
    }
}
