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
export interface DatasetListItem { id: string; originalFilename: string; status: DatasetStatus; createdAt: string; processedAt?: string | null; }
export interface DatasetList { items: DatasetListItem[]; totalCount: number; }
export interface DatasetPreview { columns: string[]; rows: unknown[][]; }
export interface AuditResponse {
  algorithm: string;
  availablePlants: string[];
  summary: Record<string, number>;
  inverters: Record<string, unknown>[];
  dailyTrend: Record<string, unknown>[];
}
