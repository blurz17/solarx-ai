using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P303DatasetProgressErrorMessageByteSize : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "byte_size",
                table: "datasets",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<string>(
                name: "error_message",
                table: "datasets",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "progress",
                table: "datasets",
                type: "double precision",
                nullable: false,
                defaultValue: 0.0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "byte_size",
                table: "datasets");

            migrationBuilder.DropColumn(
                name: "error_message",
                table: "datasets");

            migrationBuilder.DropColumn(
                name: "progress",
                table: "datasets");
        }
    }
}
