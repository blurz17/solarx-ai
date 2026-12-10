namespace SolarX.Application.Common;

public sealed record Error(
    string Code,
    string Message,
    IReadOnlyDictionary<string, string[]>? ValidationErrors = null)
{
    public static Error Validation(string field, string message) =>
        new("validation_failed", "Validation failed", new Dictionary<string, string[]> { [field] = [message] });

    public static Error Validation(IReadOnlyDictionary<string, string[]> errors) =>
        new("validation_failed", "One or more validation errors occurred.", errors);

    public static Error BadRequest(string message) => new("bad_request", message);

    public static Error NotFound(string message) => new("not_found", message);

    public static Error Upstream(string message) => new("upstream_unavailable", message);
}

public readonly record struct Result<T>
{
    public T Value { get; init; }
    public Error? Error { get; init; }
    public bool IsSuccess => Error is null;

    public static Result<T> Ok(T value) => new() { Value = value };
    public static Result<T> Fail(Error error) => new() { Error = error };
}

public readonly record struct Result
{
    public Error? Error { get; init; }
    public bool IsSuccess => Error is null;

    public static Result Ok() => new();
    public static Result Fail(Error error) => new() { Error = error };
}
