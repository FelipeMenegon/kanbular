using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Kanbular.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBoardColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsMain",
                table: "Projects",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "Columns",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ProjectId = table.Column<int>(type: "integer", nullable: false),
                    Key = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Name = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Color = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Position = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Columns", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Columns_Projects_ProjectId",
                        column: x => x.ProjectId,
                        principalTable: "Projects",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Projects_IsMain",
                table: "Projects",
                column: "IsMain",
                unique: true,
                filter: "\"IsMain\"");

            migrationBuilder.CreateIndex(
                name: "IX_Columns_ProjectId_Key",
                table: "Columns",
                columns: new[] { "ProjectId", "Key" },
                unique: true);

            // os projetos que já existiam ganham as 4 colunas padrão (as tasks
            // deles já usam essas Keys no Status). O projeto principal é criado
            // pela API no primeiro GET /api/projects.
            migrationBuilder.Sql("""
                INSERT INTO "Columns" ("ProjectId", "Key", "Name", "Color", "Position")
                SELECT p."Id", c.key, c.name, c.color, c.position
                FROM "Projects" p
                CROSS JOIN (VALUES
                    ('backlog', 'Backlog', 'gray', 0),
                    ('todo', 'A Fazer', 'blue', 1),
                    ('in-progress', 'Em Andamento', 'amber', 2),
                    ('done', 'Concluído', 'green', 3)
                ) AS c(key, name, color, position);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Columns");

            migrationBuilder.DropIndex(
                name: "IX_Projects_IsMain",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "IsMain",
                table: "Projects");
        }
    }
}
