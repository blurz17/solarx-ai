using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DatasetAuditDatasetId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "dataset_id",
                table: "readings",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_readings_dataset_id",
                table: "readings",
                column: "dataset_id");

            migrationBuilder.AddForeignKey(
                name: "FK_readings_datasets_dataset_id",
                table: "readings",
                column: "dataset_id",
                principalTable: "datasets",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_readings_datasets_dataset_id",
                table: "readings");

            migrationBuilder.DropIndex(
                name: "IX_readings_dataset_id",
                table: "readings");

            migrationBuilder.DropColumn(
                name: "dataset_id",
                table: "readings");
        }
    }
}
