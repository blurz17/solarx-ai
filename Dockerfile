# =============================================================================
# Stage 1: Build ASP.NET Core 10 API + Self-Contained EF Core Migration Bundle
# =============================================================================
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS dotnet-build
WORKDIR /build

COPY Directory.Build.props ./
COPY .config ./.config
COPY src/SolarX.Domain/SolarX.Domain.csproj src/SolarX.Domain/
COPY src/SolarX.Application/SolarX.Application.csproj src/SolarX.Application/
COPY src/SolarX.Infrastructure/SolarX.Infrastructure.csproj src/SolarX.Infrastructure/
COPY src/SolarX.Api/SolarX.Api.csproj src/SolarX.Api/

RUN dotnet restore src/SolarX.Api/SolarX.Api.csproj

COPY src ./src

RUN dotnet publish src/SolarX.Api/SolarX.Api.csproj \
      --configuration Release \
      --no-restore \
      --output /out/api \
 && dotnet tool restore \
 && dotnet ef migrations bundle \
      --project src/SolarX.Infrastructure/SolarX.Infrastructure.csproj \
      --startup-project src/SolarX.Api/SolarX.Api.csproj \
      --configuration Release \
      --output /out/api/efbundle \
      --force

# =============================================================================
# Stage 2: Slim Runtime (Python 3.13 + ASP.NET Core 10 Runtime — 512 MB Tuned)
# =============================================================================
FROM python:3.13-slim AS runtime

# Memory-capping defaults for Render's 512 MB Free Web Service
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OPENBLAS_NUM_THREADS=1 \
    OMP_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2 \
    DOTNET_ROOT=/usr/share/dotnet \
    PATH="/usr/share/dotnet:${PATH}" \
    DOTNET_EnableDiagnostics=0 \
    DOTNET_gcServer=0 \
    DOTNET_GCHeapHardLimit=0x8000000 \
    ASPNETCORE_ENVIRONMENT=Production \
    AiService__BaseUrl=http://127.0.0.1:8001/ \
    AiService__TimeoutSeconds=25

# Install runtime shared libraries required by .NET 10 (libicu, libssl) and XGBoost (libgomp1)
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      libgomp1 \
      libicu-dev \
      libssl3 \
 && curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh \
 && chmod +x /tmp/dotnet-install.sh \
 && /tmp/dotnet-install.sh --channel 10.0 --runtime aspnetcore --install-dir /usr/share/dotnet \
 && ln -sf /usr/share/dotnet/dotnet /usr/bin/dotnet \
 && rm -f /tmp/dotnet-install.sh \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install pinned Python ML inference packages (matches frozen models/*.joblib)
COPY ai-service/requirements.txt /app/ai-service/requirements.txt
RUN pip install --no-cache-dir --upgrade pip \
 && pip install --no-cache-dir -r /app/ai-service/requirements.txt

# Copy Python AI service, frozen .joblib models, bundled demo test.csv, and compiled .NET API
COPY ai-service /app/ai-service
COPY models /app/models
COPY data/processed/test.csv /app/data/processed/test.csv
COPY --from=dotnet-build /out/api /app/api
COPY docker/entrypoint.sh /app/entrypoint.sh

RUN chmod +x /app/entrypoint.sh /app/api/efbundle \
 && mkdir -p /app/uploads

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
