using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P308DatasetAlgorithm : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "algorithm",
                table: "datasets",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "algorithm",
                table: "datasets");
        }
    }
}
