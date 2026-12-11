namespace SolarX.Domain.Prediction;

/// <summary>
/// A selectable ML algorithm. <see cref="Id"/> is the stable public identifier,
/// while <see cref="PythonKey"/> is the key used by the Python model registry.
/// </summary>
public sealed record Algorithm(string Id, string DisplayName, string PythonKey);
