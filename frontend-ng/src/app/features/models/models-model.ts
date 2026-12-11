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

export interface WorkspaceModel {
  activeModelId: string;
  configured: boolean;
  updatedAt: string | null;
}

export interface WorkspaceEvaluation {
  activeModelId: string;
  dataset?: { datasetId: string; rows: number; from: string; to: string } | null;
  metrics?: { mae?: number | null; rmse?: number | null; r2?: number | null; mape?: number | null; samples: number } | null;
  benchmarks: { algorithm: string; name: string; isWinner: boolean; isActive: boolean; testMae: number; testR2: number }[];
  featureImportances: FeatureImportance[];
}
