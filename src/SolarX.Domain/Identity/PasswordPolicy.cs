using System.Reflection;

namespace SolarX.Domain.Identity;

/// <summary>
/// NIST-style password policy: a minimum length and a rejected list of the
/// 1000 most common passwords. No composition rules. The same policy applies to
/// sign-up, change-password and reset.
/// </summary>
public static class PasswordPolicy
{
    public const int MinimumLength = 10;

    private const string CommonPasswordsResource = "SolarX.Domain.Identity.common-passwords.txt";

    private static readonly Lazy<HashSet<string>> CommonPasswords = new(LoadCommonPasswords);

    public static IReadOnlyList<string> Validate(string? password)
    {
        if (string.IsNullOrEmpty(password) || password.Length < MinimumLength)
        {
            return [$"Password must be at least {MinimumLength} characters."];
        }

        if (CommonPasswords.Value.Contains(password))
        {
            return ["Password is too common. Choose something less predictable."];
        }

        return [];
    }

    public static bool IsAcceptable(string? password) => Validate(password).Count == 0;

    private static HashSet<string> LoadCommonPasswords()
    {
        using var stream = typeof(PasswordPolicy).Assembly.GetManifestResourceStream(CommonPasswordsResource)
            ?? throw new InvalidOperationException($"Embedded resource '{CommonPasswordsResource}' is missing.");

        var passwords = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using var reader = new StreamReader(stream);
        while (reader.ReadLine() is { } line)
        {
            var value = line.Trim();
            if (value.Length > 0)
            {
                passwords.Add(value);
            }
        }

        return passwords;
    }
}
