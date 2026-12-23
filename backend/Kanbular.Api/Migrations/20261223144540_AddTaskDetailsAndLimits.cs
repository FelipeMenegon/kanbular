using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Kanbular.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTaskDetailsAndLimits : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments");

            migrationBuilder.AddColumn<int>(
                name: "AssigneeId",
                table: "Tasks",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Checklist",
                table: "Tasks",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<DateOnly>(
                name: "DueDate",
                table: "Tasks",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Labels",
                table: "Tasks",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "SearchText",
                table: "Tasks",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AlterColumn<int>(
                name: "OwnerId",
                table: "TaskAttachments",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<string>(
                name: "ToColumn",
                table: "Activities",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.CreateTable(
                name: "TaskComments",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TaskId = table.Column<int>(type: "integer", nullable: false),
                    AuthorId = table.Column<int>(type: "integer", nullable: true),
                    Text = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TaskComments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TaskComments_Tasks_TaskId",
                        column: x => x.TaskId,
                        principalTable: "Tasks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_TaskComments_Users_AuthorId",
                        column: x => x.AuthorId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Tasks_AssigneeId",
                table: "Tasks",
                column: "AssigneeId");

            migrationBuilder.CreateIndex(
                name: "IX_TaskComments_AuthorId",
                table: "TaskComments",
                column: "AuthorId");

            migrationBuilder.CreateIndex(
                name: "IX_TaskComments_TaskId_Id",
                table: "TaskComments",
                columns: new[] { "TaskId", "Id" });

            migrationBuilder.AddForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_Tasks_Users_AssigneeId",
                table: "Tasks",
                column: "AssigneeId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            // o texto da pesquisa das tasks que já existem, igual ao que
            // TaskRules.SearchTextOf monta: sem as linhas de imagem, minúsculo e sem acento
            migrationBuilder.Sql("""
                UPDATE "Tasks" SET "SearchText" = translate(
                    lower("Title" || E'\n' || trim(regexp_replace("Description", '^\s*\[\[img:\d+\]\]\s*$', '', 'gn'))),
                    'áàâãäåéèêëíìîïóòôõöúùûüçñ',
                    'aaaaaaeeeeiiiiooooouuuucn');
                """);

            // duas pessoas que se convidaram ao mesmo tempo ficaram com duas linhas:
            // vira uma só, já aceita (as duas pediram), e o índice impede que aconteça de novo
            migrationBuilder.Sql("""
                UPDATE "Collaborations" keep SET "AcceptedAt" = now()
                FROM "Collaborations" twin
                WHERE keep."RequesterId" = twin."AddresseeId" AND keep."AddresseeId" = twin."RequesterId"
                  AND keep."Id" < twin."Id" AND keep."AcceptedAt" IS NULL;

                DELETE FROM "Collaborations" extra USING "Collaborations" keep
                WHERE keep."RequesterId" = extra."AddresseeId" AND keep."AddresseeId" = extra."RequesterId"
                  AND keep."Id" < extra."Id";

                CREATE UNIQUE INDEX "IX_Collaborations_Pair" ON "Collaborations"
                    (LEAST("RequesterId", "AddresseeId"), GREATEST("RequesterId", "AddresseeId"));
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // cabe de novo no formato antigo: anexo sempre tinha dono, e o texto ia até 30
            migrationBuilder.Sql("""
                DROP INDEX "IX_Collaborations_Pair";

                UPDATE "TaskAttachments" a SET "OwnerId" = p."OwnerId"
                FROM "Tasks" t JOIN "Projects" p ON p."Id" = t."ProjectId"
                WHERE t."Id" = a."TaskId" AND a."OwnerId" IS NULL;

                UPDATE "Activities" SET "ToColumn" = left("ToColumn", 30) WHERE length("ToColumn") > 30;
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments");

            migrationBuilder.DropForeignKey(
                name: "FK_Tasks_Users_AssigneeId",
                table: "Tasks");

            migrationBuilder.DropTable(
                name: "TaskComments");

            migrationBuilder.DropIndex(
                name: "IX_Tasks_AssigneeId",
                table: "Tasks");

            migrationBuilder.DropColumn(
                name: "AssigneeId",
                table: "Tasks");

            migrationBuilder.DropColumn(
                name: "Checklist",
                table: "Tasks");

            migrationBuilder.DropColumn(
                name: "DueDate",
                table: "Tasks");

            migrationBuilder.DropColumn(
                name: "Labels",
                table: "Tasks");

            migrationBuilder.DropColumn(
                name: "SearchText",
                table: "Tasks");

            migrationBuilder.AlterColumn<int>(
                name: "OwnerId",
                table: "TaskAttachments",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ToColumn",
                table: "Activities",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(40)",
                oldMaxLength: 40,
                oldNullable: true);

            migrationBuilder.AddForeignKey(
                name: "FK_TaskAttachments_Users_OwnerId",
                table: "TaskAttachments",
                column: "OwnerId",
                principalTable: "Users",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
