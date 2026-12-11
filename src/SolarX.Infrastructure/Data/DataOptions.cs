namespace SolarX.Infrastructure.Data;

public sealed class DataOptions
{
    public string DemoDatasetPath { get; set; } = "data/processed/test.csv";

    /// <summary>
    /// Root directory for uploaded dataset blobs. Each dataset is stored under
    /// <c>{UploadsPath}/{workspaceId}/{datasetId}.csv</c>.
    /// </summary>
    public string UploadsPath { get; set; } = "data/uploads";
}
