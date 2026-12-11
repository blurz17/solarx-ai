export type DatasetStatus = 'queued' | 'validating' | 'validated' | 'invalid' | 'processing' | 'processed' | 'failed';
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

export interface DatasetAccepted { datasetId: string; status: 'queued' | 'processing'; }
export interface DatasetReprocessRequest { algorithm: string | null; }
export interface DatasetProcessResult { datasetId: string; status: string; }
export interface DatasetListItem { id: string; originalFilename: string; status: DatasetStatus; createdAt: string; processedAt?: string | null; }
export interface DatasetList { items: DatasetListItem[]; totalCount: number; }
export interface DatasetPreview { columns: string[]; rows: unknown[][]; }
export interface AuditResponse {
  algorithm: string;
  availablePlants: string[];
  summary: FleetSummary;
  inverters: InverterAudit[];
  dailyTrend: DailyTrend[];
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

export const DATASET_ALGORITHMS = [
  { id: 'gradient-boosting', label: 'Gradient Boosting' },
  { id: 'xgboost', label: 'XGBoost' },
  { id: 'random-forest', label: 'Random Forest' },
  { id: 'linear-regression', label: 'Linear Regression' },
] as const;
