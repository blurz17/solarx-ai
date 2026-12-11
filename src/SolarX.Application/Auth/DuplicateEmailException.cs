namespace SolarX.Application.Auth;

/// <summary>
/// Raised by the persistence layer when the unique email constraint rejects an
/// insert. The register handler turns it into the <c>email_taken</c> error so a
/// racing duplicate still gets a 409, not a 500.
/// </summary>
public sealed class DuplicateEmailException(string message, Exception? innerException = null)
    : Exception(message, innerException);
