namespace SolarX.Application.Abstractions;

/// <summary>
/// Seeds a newly created demo workspace with plants, inverters, panels and
/// readings from the bundled demo dataset. Idempotent: a workspace that has
/// already been seeded is left untouched.
/// </summary>
public interface IDemoSeeder
{
    Task SeedAsync(Guid workspaceId, Guid createdByUserId, CancellationToken cancellationToken = default);
}
