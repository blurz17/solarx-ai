namespace SolarX.Domain.Identity;

/// <summary>
/// The unique login key is the trimmed, lower-cased address. Unicode domain
/// forms are intentionally not folded: the demo accepts plain email addresses,
/// and changing the normalization later would split existing accounts.
/// </summary>
public static class EmailNormalizer
{
    public static string Normalize(string email) => email.Trim().ToLowerInvariant();
}
