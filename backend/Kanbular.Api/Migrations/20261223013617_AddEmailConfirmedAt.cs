using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kanbular.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddEmailConfirmedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "EmailConfirmedAt",
                table: "Users",
                type: "timestamp with time zone",
                nullable: true);

            // conta sem senha só pode ter nascido pelo Google, que já provou o e-mail
            migrationBuilder.Sql("""UPDATE "Users" SET "EmailConfirmedAt" = "CreatedAt" WHERE "PasswordHash" = ''""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EmailConfirmedAt",
                table: "Users");
        }
    }
}
