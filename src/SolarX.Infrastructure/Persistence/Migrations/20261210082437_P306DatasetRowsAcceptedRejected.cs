using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P306DatasetRowsAcceptedRejected : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "rows_accepted",
                table: "datasets",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "rows_rejected",
                table: "datasets",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "rows_accepted",
                table: "datasets");

            migrationBuilder.DropColumn(
                name: "rows_rejected",
                table: "datasets");
        }
    }
}
