"""FastAPI entrypoint for the private SolarX inference service.

The ASP.NET Core API owns every public route, port and business rule. This
process only loads the trained models and answers inference requests on the
loopback interface.
"""

from fastapi import FastAPI, HTTPException

from .config import APP_NAME, APP_VERSION, DEFAULT_ALGORITHM
from .schemas import (
    BatchInferenceRequest,
    BatchInferenceResponse,
    HealthResponse,
    InternalModelsResponse,
)
from .service import service

app = FastAPI(
    title=APP_NAME,
    version=APP_VERSION,
    description="Private ML inference service for the SolarX ASP.NET Core API.",
    docs_url="/docs",
    redoc_url="/redoc",
)


@app.get("/health", response_model=HealthResponse, tags=["Internal"])
def health_check():
    return HealthResponse(
        status="ok",
        version=APP_VERSION,
        models_loaded=service.is_loaded,
        default_algorithm=DEFAULT_ALGORITHM,
        algorithms_available=service.available_algorithms,
    )


@app.post("/internal/infer", response_model=BatchInferenceResponse, include_in_schema=False)
def internal_infer(request: BatchInferenceRequest):
    try:
        return service.predict_engineered_batch(
            [row.model_dump() for row in request.rows],
            algorithm=request.algorithm,
            include_all=request.includeAll,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Batch inference error: {exc}")


@app.get("/internal/models", response_model=InternalModelsResponse, include_in_schema=False)
def internal_models():
    return InternalModelsResponse(
        algorithms=service.available_algorithms,
        defaultAlgorithm=DEFAULT_ALGORITHM,
    )
