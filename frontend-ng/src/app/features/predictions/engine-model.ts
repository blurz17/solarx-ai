export const ALGORITHMS = ['gradient-boosting', 'xgboost', 'random-forest', 'linear-regression'] as const;
export type AlgorithmId = typeof ALGORITHMS[number];

export interface WeatherRequest {
  irradiation: number;
  ambientTemperature: number;
  moduleTemperature: number;
  relativeHumidity: number;
  cloudCover: number;
  windSpeed: number;
  hour: number;
}

export interface PredictionRequest { weather: WeatherRequest; algorithm?: AlgorithmId; inverterCount: number }
export interface ModelPrediction { algorithm: string; name: string; perInverterKw: number }
export interface DerivedFeatures { moduleTemperature: number; tempDiff: number; hourSin: number; hourCos: number }
export interface PredictionResponse {
  algorithm: string; perInverterKw: number; stationTotalKw: number; inverterCount: number;
  models: ModelPrediction[]; derived: DerivedFeatures;
}
export interface LossAssessmentRequest { actualAcPowerKw: number; weather: WeatherRequest; algorithm?: AlgorithmId }
export type LossStatus = 'HEALTHY' | 'WARNING' | 'CRITICAL' | 'CRITICAL_OUTAGE' | 'CRITICAL_UNDERPERFORMANCE' | 'STANDBY';
export interface LossAssessmentResponse {
  algorithm: string; actualKw: number; expectedKw: number; lossKw: number; lossPercent: number;
  performanceRatio: number; status: LossStatus; statusLabel: string; diagnosis: string; recommendation: string;
}

export const WEATHER_FIELDS: readonly {key: keyof WeatherRequest; label: string; min: number; max: number; step: number; unit: string}[] = [
  { key: 'irradiation', label: 'Irradiation', min: 0, max: 1.5, step: 0.01, unit: 'kW/m²' },
  { key: 'ambientTemperature', label: 'Ambient temperature', min: -10, max: 55, step: 0.1, unit: '°C' },
  { key: 'moduleTemperature', label: 'Module temperature', min: -10, max: 85, step: 0.1, unit: '°C' },
  { key: 'relativeHumidity', label: 'Relative humidity', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'cloudCover', label: 'Cloud cover', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'windSpeed', label: 'Wind speed', min: 0, max: 60, step: 0.1, unit: 'm/s' },
  { key: 'hour', label: 'Hour', min: 0, max: 23, step: 1, unit: 'hour' },
];
