"""Configuration settings for the SolarX inference service."""

from pathlib import Path

APP_NAME = "SolarX AI — Inference Service"
APP_VERSION = "1.0.0"

# Project root directory (the repository that contains models/).
PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODELS_DIR = PROJECT_ROOT / "models"

MODEL_FILES = {
    "Gradient Boosting": "gradient_boosting.joblib",
    "XGBoost": "xgboost.joblib",
    "Random Forest": "random_forest.joblib",
    "Linear Regression": "linear_regression.joblib",
}

DEFAULT_ALGORITHM = "Gradient Boosting"

MODEL_FEATURES = [
    "IRRADIATION",
    "MODULE_TEMPERATURE",
    "AMBIENT_TEMPERATURE",
    "TEMP_DIFF",
    "relative_humidity_2m",
    "cloud_cover",
    "wind_speed_10m",
    "HOUR_SIN",
    "HOUR_COS",
]
