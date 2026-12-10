using SolarX.Domain.Identity;

namespace SolarX.Application.Abstractions;

public interface IAccessTokenIssuer
{
    AccessToken Issue(User user, Guid sessionId, Guid workspaceId, string role);
}

public sealed record AccessToken(string Token, int ExpiresInSeconds);
