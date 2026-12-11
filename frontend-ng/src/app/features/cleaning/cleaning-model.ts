export interface CleaningSummary {
  urgent: number;
  soon: number;
  monitor: number;
  ok: number;
  totalRecoverableKwh: number;
}

export interface CleaningRecommendation {
  panelId: string;
  inverterKey: string;
  plantName: string;
  soilingRatio: number;
  lossPercent: number;
  trend: number;
  priority: number;
  band: 'urgent' | 'soon' | 'monitor' | 'ok' | string;
  reason: string;
  recoverableKwh: number;
  estimatedSaving: number | null;
  currency: string | null;
  lastCleanedAt: string | null;
  confidence: number;
}

export interface CleaningRecommendations {
  generatedAt: string;
  summary: CleaningSummary;
  items: CleaningRecommendation[];
}

export interface AcknowledgeCleaningRequest { cleanedAt?: string; note?: string; }
export interface AcknowledgeCleaningResponse { panelId: string; lastCleanedAt: string; }
export interface CleaningHistoryItem {
  panelId: string;
  cleanedAt: string;
  note: string | null;
  by: string | null;
  soilingRatioBefore: number | null;
}
export interface CleaningHistoryResponse { items: CleaningHistoryItem[]; }
export type CleaningBand = 'urgent' | 'soon' | 'monitor' | 'ok';
export type CleaningSort = 'priority' | 'soilingRatio' | 'recoverableKwh';
