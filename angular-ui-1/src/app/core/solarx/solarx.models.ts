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

export interface PredictionRequest {
  weather: WeatherRequest;
  algorithm?: AlgorithmId;
  inverterCount: number;
}

export interface ModelPrediction {
  algorithm: string;
  name: string;
  perInverterKw: number;
}

export interface DerivedFeatures {
  moduleTemperature: number;
  tempDiff: number;
  hourSin: number;
  hourCos: number;
}

export interface PredictionResponse {
  algorithm: string;
  perInverterKw: number;
  stationTotalKw: number;
  inverterCount: number;
  models: ModelPrediction[];
  derived: DerivedFeatures;
}

export interface LossAssessmentRequest {
  actualAcPowerKw: number;
  weather: WeatherRequest;
  algorithm?: AlgorithmId;
}

export type LossStatus =
  | 'HEALTHY'
  | 'WARNING'
  | 'CRITICAL'
  | 'CRITICAL_OUTAGE'
  | 'CRITICAL_UNDERPERFORMANCE'
  | 'STANDBY';

export interface LossAssessmentResponse {
  algorithm: string;
  actualKw: number;
  expectedKw: number;
  lossKw: number;
  lossPercent: number;
  performanceRatio: number;
  status: LossStatus;
  statusLabel: string;
  diagnosis: string;
  recommendation: string;
}

export type DatasetStatus =
  | 'queued'
  | 'validating'
  | 'validated'
  | 'invalid'
  | 'processing'
  | 'processed'
  | 'failed';

export type CheckSeverity = 'error' | 'warning' | 'defaulted';

export interface DatasetCheck {
  code: string;
  severity: CheckSeverity;
  message: string;
  fixHint?: string | null;
  affectedRows: number;
  sampleRows: number[];
}

export interface DatasetDetail {
  id: string;
  status: DatasetStatus;
  progress: number;
  originalFilename: string;
  byteSize: number;
  createdAt: string;
  counts: { rowsTotal: number; rowsAccepted: number; rowsRejected: number };
  checks: DatasetCheck[];
  errorMessage: string | null;
}

export interface DatasetAccepted {
  datasetId: string;
  status: 'queued' | 'processing';
}

export interface DatasetProcessResult {
  datasetId: string;
  status: string;
}

export interface FleetSummary {
  activeReadings: number;
  inverterCount: number;
  averageActualKw: number;
  averageExpectedKw: number;
  averageLossKw: number;
  fleetPerformanceRatio: number;
  daytimeOutageReadings: number;
  healthyInverters: number;
  warningInverters: number;
  criticalInverters: number;
}

export interface InverterAudit {
  plantId: string;
  sourceKey: string;
  readings: number;
  actualKw: number;
  expectedKw: number;
  lossKw: number;
  performanceRatio: number;
  outageCount: number;
  status: string;
  statusLabel: string;
  recommendation: string;
}

export interface DailyTrend {
  date: string;
  actualKw: number;
  expectedKw: number;
  lossKw: number;
  performanceRatio: number;
}

export interface AuditResponse {
  algorithm: string;
  availablePlants: string[];
  summary: FleetSummary;
  inverters: InverterAudit[];
  dailyTrend: DailyTrend[];
}

export interface DailyForecast {
  date: string;
  peakStationKw: number;
  totalEnergyKwh: number;
  peakHour: string;
  averageCloudCover: number;
  maxTemperatureC: number;
}

export interface HourlyForecast {
  time: string;
  date: string;
  hour: number;
  irradiation: number;
  shortwaveRadiationWm2: number;
  ambientTemperatureC: number;
  cloudCover: number;
  humidity: number;
  windSpeed: number;
  predictedPerInverterKw: number;
  predictedStationTotalKw: number;
}

export interface ForecastResponse {
  source: string;
  timezone: string;
  location: { latitude: number; longitude: number };
  inverterCount: number;
  algorithm: string;
  daily: DailyForecast[];
  hourly: HourlyForecast[];
}

export interface Algorithm {
  id: string;
  name: string;
  pythonName: string;
  isDefault: boolean;
  isLoaded: boolean;
}

export interface FeatureImportance {
  feature: string;
  label: string;
  importance: number;
}

export interface FullBenchmark {
  algorithm: string;
  name: string;
  isWinner: boolean;
  trainMae: number;
  valMae: number;
  testMae: number;
  trainRmse: number;
  valRmse: number;
  testRmse: number;
  trainR2: number;
  valR2: number;
  testR2: number;
  notes: string;
}

export interface ModelsCatalogue {
  defaultAlgorithm: string;
  target: string;
  totalModels: number;
  loadedAlgorithms: string[];
  algorithms: Algorithm[];
  features: string[];
  benchmarks: FullBenchmark[];
  featureImportances: FeatureImportance[];
}
