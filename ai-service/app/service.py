"""Model loading and pure inference for the SolarX private service."""

from typing import Any, Dict

import joblib
import numpy as np
import pandas as pd

from .config import MODELS_DIR, MODEL_FILES, DEFAULT_ALGORITHM, MODEL_FEATURES


class SolarMLService:
    def __init__(self) -> None:
        self.models: Dict[str, Any] = {}
        self._load_models()

    def _load_models(self) -> None:
        for algo_name, filename in MODEL_FILES.items():
            path = MODELS_DIR / filename
            if path.exists():
                self.models[algo_name] = joblib.load(path)

    @property
    def is_loaded(self) -> bool:
        return len(self.models) > 0

    @property
    def available_algorithms(self):
        return list(self.models.keys())

    def _get_model(self, algorithm: str):
        if algorithm in self.models:
            return algorithm, self.models[algorithm]
        if DEFAULT_ALGORITHM in self.models:
            return DEFAULT_ALGORITHM, self.models[DEFAULT_ALGORITHM]
        first = next(iter(self.models.items()))
        return first[0], first[1]

    def predict_engineered_batch(
        self,
        rows: list[dict],
        algorithm: str = DEFAULT_ALGORITHM,
        include_all: bool = False,
    ) -> Dict[str, Any]:
        """Run the loaded scikit-learn / XGBoost models on engineered features.

        Business rules (loss thresholds, CSV handling, fleet aggregation,
        forecasting) live in the ASP.NET Core service. This method only runs
        the models.
        """
        if not rows:
            return {"algorithm": algorithm, "predictions": [], "allAlgorithms": {}}

        frame = pd.DataFrame(rows)
        missing = [feature for feature in MODEL_FEATURES if feature not in frame.columns]
        if missing:
            raise ValueError(f"Missing engineered features: {', '.join(missing)}")

        X = frame[MODEL_FEATURES].astype(np.float32)

        algo_used, model = self._get_model(algorithm)
        chosen = np.clip(model.predict(X), 0.0, None)

        result: Dict[str, Any] = {
            "algorithm": algo_used,
            # Keep full precision here. Rounding is a presentation concern owned
            # by the ASP.NET layer; audit/forecast aggregation must see the same
            # unrounded values as the legacy implementation.
            "predictions": [float(value) for value in chosen],
            "allAlgorithms": {},
        }

        if include_all:
            for name, candidate in self.models.items():
                predictions = np.clip(candidate.predict(X), 0.0, None)
                result["allAlgorithms"][name] = [float(value) for value in predictions]

        return result


service = SolarMLService()
