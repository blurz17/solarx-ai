namespace SolarX.Domain.Prediction;

/// <summary>
/// The authoritative list of algorithms exposed by the API.
/// </summary>
public static class ModelCatalog
{
    public const string DefaultAlgorithmId = "gradient-boosting";

    public static readonly IReadOnlyList<Algorithm> All =
    [
        new("gradient-boosting", "Gradient Boosting", "Gradient Boosting"),
        new("xgboost", "XGBoost", "XGBoost"),
        new("random-forest", "Random Forest", "Random Forest"),
        new("linear-regression", "Linear Regression", "Linear Regression"),
    ];

    public static Algorithm Default => All[0];

    public static Algorithm? FindById(string? id)
    {
        if (string.IsNullOrWhiteSpace(id))
        {
            return null;
        }

        return All.FirstOrDefault(a => string.Equals(a.Id, id.Trim(), StringComparison.OrdinalIgnoreCase))
            ?? All.FirstOrDefault(a => string.Equals(a.PythonKey, id.Trim(), StringComparison.OrdinalIgnoreCase));
    }

    public static Algorithm? FindByPythonKey(string? pythonKey) =>
        string.IsNullOrWhiteSpace(pythonKey)
            ? null
            : All.FirstOrDefault(a => string.Equals(a.PythonKey, pythonKey, StringComparison.OrdinalIgnoreCase));
}
