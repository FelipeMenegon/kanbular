using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Kanbular.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddMemberIsAdmin : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsAdmin",
                table: "ProjectMembers",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsAdmin",
                table: "ProjectMembers");
        }
    }
}
