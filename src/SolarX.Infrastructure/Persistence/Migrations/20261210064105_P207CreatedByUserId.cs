using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SolarX.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class P207CreatedByUserId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "created_at",
                table: "workspace_settings",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "workspace_settings",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "created_at",
                table: "user_settings",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "user_settings",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "readings",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "panels",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "inverters",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "dataset_checks",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "created_at",
                table: "audit_inverters",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "audit_inverters",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "created_at",
                table: "audit_daily_trends",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));

            migrationBuilder.AddColumn<Guid>(
                name: "created_by_user_id",
                table: "audit_daily_trends",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_workspace_settings_created_by_user_id",
                table: "workspace_settings",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_user_settings_created_by_user_id",
                table: "user_settings",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_readings_created_by_user_id",
                table: "readings",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_panels_created_by_user_id",
                table: "panels",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_inverters_created_by_user_id",
                table: "inverters",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_dataset_checks_created_by_user_id",
                table: "dataset_checks",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_audit_inverters_created_by_user_id",
                table: "audit_inverters",
                column: "created_by_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_audit_daily_trends_created_by_user_id",
                table: "audit_daily_trends",
                column: "created_by_user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_audit_daily_trends_users_created_by_user_id",
                table: "audit_daily_trends",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_audit_inverters_users_created_by_user_id",
                table: "audit_inverters",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_dataset_checks_users_created_by_user_id",
                table: "dataset_checks",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_inverters_users_created_by_user_id",
                table: "inverters",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_panels_users_created_by_user_id",
                table: "panels",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_readings_users_created_by_user_id",
                table: "readings",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_user_settings_users_created_by_user_id",
                table: "user_settings",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_workspace_settings_users_created_by_user_id",
                table: "workspace_settings",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_audit_daily_trends_users_created_by_user_id",
                table: "audit_daily_trends");

            migrationBuilder.DropForeignKey(
                name: "FK_audit_inverters_users_created_by_user_id",
                table: "audit_inverters");

            migrationBuilder.DropForeignKey(
                name: "FK_dataset_checks_users_created_by_user_id",
                table: "dataset_checks");

            migrationBuilder.DropForeignKey(
                name: "FK_inverters_users_created_by_user_id",
                table: "inverters");

            migrationBuilder.DropForeignKey(
                name: "FK_panels_users_created_by_user_id",
                table: "panels");

            migrationBuilder.DropForeignKey(
                name: "FK_readings_users_created_by_user_id",
                table: "readings");

            migrationBuilder.DropForeignKey(
                name: "FK_user_settings_users_created_by_user_id",
                table: "user_settings");

            migrationBuilder.DropForeignKey(
                name: "FK_workspace_settings_users_created_by_user_id",
                table: "workspace_settings");

            migrationBuilder.DropIndex(
                name: "IX_workspace_settings_created_by_user_id",
                table: "workspace_settings");

            migrationBuilder.DropIndex(
                name: "IX_user_settings_created_by_user_id",
                table: "user_settings");

            migrationBuilder.DropIndex(
                name: "IX_readings_created_by_user_id",
                table: "readings");

            migrationBuilder.DropIndex(
                name: "IX_panels_created_by_user_id",
                table: "panels");

            migrationBuilder.DropIndex(
                name: "IX_inverters_created_by_user_id",
                table: "inverters");

            migrationBuilder.DropIndex(
                name: "IX_dataset_checks_created_by_user_id",
                table: "dataset_checks");

            migrationBuilder.DropIndex(
                name: "IX_audit_inverters_created_by_user_id",
                table: "audit_inverters");

            migrationBuilder.DropIndex(
                name: "IX_audit_daily_trends_created_by_user_id",
                table: "audit_daily_trends");

            migrationBuilder.DropColumn(
                name: "created_at",
                table: "workspace_settings");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "workspace_settings");

            migrationBuilder.DropColumn(
                name: "created_at",
                table: "user_settings");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "user_settings");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "readings");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "panels");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "inverters");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "dataset_checks");

            migrationBuilder.DropColumn(
                name: "created_at",
                table: "audit_inverters");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "audit_inverters");

            migrationBuilder.DropColumn(
                name: "created_at",
                table: "audit_daily_trends");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "audit_daily_trends");
        }
    }
}
