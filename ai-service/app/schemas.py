"""Pydantic schemas for the private inference endpoints."""

from typing import Dict, List

from pydantic import BaseModel, Field

from .config import DEFAULT_ALGORITHM


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str
    models_loaded: bool
    default_algorithm: str
    algorithms_available: List[str]


class EngineeredRow(BaseModel):
    """One already-engineered feature row for batch inference."""

    IRRADIATION: float
    MODULE_TEMPERATURE: float
    AMBIENT_TEMPERATURE: float
    TEMP_DIFF: float
    relative_humidity_2m: float
    cloud_cover: float
    wind_speed_10m: float
    HOUR_SIN: float
    HOUR_COS: float


class BatchInferenceRequest(BaseModel):
    algorithm: str = Field(DEFAULT_ALGORITHM, description="Python model key")
    includeAll: bool = Field(False, description="Return predictions for every loaded model")
    rows: List[EngineeredRow] = Field(default_factory=list)


class BatchInferenceResponse(BaseModel):
    algorithm: str
    predictions: List[float]
    allAlgorithms: Dict[str, List[float]] = Field(default_factory=dict)


class InternalModelsResponse(BaseModel):
    algorithms: List[str]
    defaultAlgorithm: str
    target: str = "AC_POWER"
