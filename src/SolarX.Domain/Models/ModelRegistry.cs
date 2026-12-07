namespace SolarX.Domain.Models;

public sealed record BenchmarkMetrics(
    string Algorithm,
    string Name,
    bool IsWinner,
    double TrainMae,
    double ValMae,
    double TestMae,
    double TrainRmse,
    double ValRmse,
    double TestRmse,
    double TrainR2,
    double ValR2,
    double TestR2,
    string Notes);

public sealed record FeatureImportance(
    string Feature,
    string Label,
    double Importance);

/// <summary>
/// Static evaluation metadata produced by the training notebooks.
/// </summary>
public static class ModelRegistry
{
    public const string Target = "AC_POWER";

    public static readonly IReadOnlyList<BenchmarkMetrics> Benchmarks =
    [
        new("gradient-boosting", "Gradient Boosting", true,
            98.45, 86.69, 86.50,
            206.12, 181.77, 178.80,
            0.7410, 0.7402, 0.7394,
            "Selected production winner — lowest MAE/RMSE and zero overfitting."),
        new("random-forest", "Random Forest", false,
            95.62, 92.44, 88.77,
            205.45, 191.38, 183.37,
            0.7427, 0.7120, 0.7259,
            "Strong ensemble of 100 decision trees (max_depth=10)."),
        new("xgboost", "XGBoost", false,
            94.79, 87.53, 90.42,
            203.38, 182.25, 181.70,
            0.7478, 0.7388, 0.7309,
            "Boosted trees (200 estimators, lr=0.05) — close runner-up on validation."),
        new("linear-regression", "Linear Regression", false,
            138.14, 115.58, 122.67,
            240.04, 202.81, 193.70,
            0.6487, 0.6765, 0.6942,
            "Linear baseline wrapped in a StandardScaler pipeline."),
    ];

    public static readonly IReadOnlyList<FeatureImportance> FeatureImportances =
    [
        new("IRRADIATION", "Solar Irradiation", 0.946),
        new("wind_speed_10m", "Wind Speed (10m)", 0.015),
        new("AMBIENT_TEMPERATURE", "Ambient Air Temp", 0.011),
        new("MODULE_TEMPERATURE", "Panel Module Temp", 0.008),
        new("TEMP_DIFF", "Thermal Buildup (Module - Air)", 0.007),
        new("cloud_cover", "Cloud Cover", 0.005),
        new("relative_humidity_2m", "Relative Humidity", 0.004),
        new("HOUR_SIN", "Hour Cyclical (Sin)", 0.002),
        new("HOUR_COS", "Hour Cyclical (Cos)", 0.002),
    ];
}
