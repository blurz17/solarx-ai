import { AlgorithmId } from '../predictions/engine-model';

export interface ForecastRequest {
  latitude: number;
  longitude: number;
  days: number;
  inverterCount: number;
  algorithm?: AlgorithmId;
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
