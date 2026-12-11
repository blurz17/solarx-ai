using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P209Indexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_datasets_workspace_id",
                table: "datasets");

            migrationBuilder.DropIndex(
                name: "IX_audits_workspace_id",
                table: "audits");

            migrationBuilder.CreateIndex(
                name: "IX_datasets_workspace_id_created_at",
                table: "datasets",
                columns: new[] { "workspace_id", "created_at" });

            migrationBuilder.CreateIndex(
                name: "IX_audits_workspace_id_created_at",
                table: "audits",
                columns: new[] { "workspace_id", "created_at" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_datasets_workspace_id_created_at",
                table: "datasets");

            migrationBuilder.DropIndex(
                name: "IX_audits_workspace_id_created_at",
                table: "audits");

            migrationBuilder.CreateIndex(
                name: "IX_datasets_workspace_id",
                table: "datasets",
                column: "workspace_id");

            migrationBuilder.CreateIndex(
                name: "IX_audits_workspace_id",
                table: "audits",
                column: "workspace_id");
        }
    }
}
