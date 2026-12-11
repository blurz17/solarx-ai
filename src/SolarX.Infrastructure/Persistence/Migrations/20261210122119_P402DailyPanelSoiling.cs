using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P402DailyPanelSoiling : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "daily_panel_soiling",
                columns: table => new
                {
                    workspace_id = table.Column<Guid>(type: "uuid", nullable: false),
                    panel_id = table.Column<Guid>(type: "uuid", nullable: false),
                    date = table.Column<DateOnly>(type: "date", nullable: false),
                    inverter_id = table.Column<Guid>(type: "uuid", nullable: false),
                    readings = table.Column<int>(type: "integer", nullable: false),
                    expected_kwh = table.Column<double>(type: "double precision", nullable: false),
                    actual_kwh = table.Column<double>(type: "double precision", nullable: false),
                    pr = table.Column<double>(type: "double precision", nullable: false),
                    soiling_ratio = table.Column<double>(type: "double precision", nullable: false),
                    confidence = table.Column<double>(type: "double precision", nullable: false),
                    suspect = table.Column<bool>(type: "boolean", nullable: false),
                    computed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_daily_panel_soiling", x => new { x.workspace_id, x.panel_id, x.date });
                });

            migrationBuilder.CreateIndex(
                name: "ix_daily_panel_soiling_workspace_date",
                table: "daily_panel_soiling",
                columns: new[] { "workspace_id", "date" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "daily_panel_soiling");
        }
    }
}
