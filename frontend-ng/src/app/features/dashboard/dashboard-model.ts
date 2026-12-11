export interface AnalyticsRange {
  from: string;
  to: string;
}

export interface KpiDeltas {
  averageSoilingRatio: number;
  panelsRequiringCleaning: number;
  periodDays: number;
}

export interface AnalyticsKpis {
  totalPanels: number;
  averageSoilingRatio: number;
  panelsRequiringCleaning: number;
  fleetPerformanceRatio: number;
  energyLostKwh: number;
  lastUpdated: string;
  deltas: KpiDeltas;
}

export interface SoilingTrendPoint {
  date: string;
  averageSoilingRatio: number | null;
  p90SoilingRatio: number | null;
  panelsRequiringCleaning: number;
  confidence: number;
}

export interface SoilingTrend {
  granularity: 'day' | 'week' | string;
  points: SoilingTrendPoint[];
}

export interface AnalyticsBin {
  from: number;
  to: number;
  count: number;
}

export interface AnalyticsStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  count: number;
}

export interface AnalyticsDistribution {
  feature: string;
  unit: string;
  bins: AnalyticsBin[];
  stats: AnalyticsStats;
}

export interface QuartileSeries {
  feature: string;
  displayName?: string;
  min: number;
  whiskerMin?: number;
  q1: number;
  median: number;
  q3: number;
  whiskerMax?: number;
  max: number;
  outliers: number[];
}

export interface AnalyticsQuartiles {
  series: QuartileSeries[];
}

export interface AnalyticsCorrelation {
  features: string[];
  matrix: number[][];
}

export interface ScatterPoint {
  x: number;
  y: number;
  panelId: string;
  timestamp: string;
}

export interface AnalyticsScatter {
  x: string;
  y: string;
  totalPoints: number;
  sampled: boolean;
  points: ScatterPoint[];
}

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export const DEFAULT_DISTRIBUTION_FEATURE = 'irradiation';
export const DEFAULT_QUARTILE_FEATURE = 'irradiation';
export const DEFAULT_CORRELATION_FEATURES = [
  'irradiation', 'moduleTemperature', 'ambientTemperature', 'relativeHumidity', 'tempDiff', 'cloudCover', 'windSpeed', 'acPower',
];
export const DEFAULT_SCATTER_X = 'irradiation';
export const DEFAULT_SCATTER_Y = 'moduleTemperature';
