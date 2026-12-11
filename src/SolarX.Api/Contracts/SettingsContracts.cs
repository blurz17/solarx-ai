namespace SolarX.Api.Contracts;

/// <summary>
/// GET /api/v2/settings/profile and PUT /api/v2/settings/profile (P6-04).
/// </summary>
public sealed record ProfileResponse(
    string? DisplayName,
    string Email,
    string? Timezone,
    string? Locale);

public sealed record UpdateProfileRequest(
    string? DisplayName,
    string? Email,
    string? Timezone,
    string? Locale);
