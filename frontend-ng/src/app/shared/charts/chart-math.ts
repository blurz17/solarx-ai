export interface Point2D { x: number; y: number }
export interface ChartPoint { x: string | number; y: number }
export interface ChartBandPoint { x: string | number; lower: number; upper: number }
export interface LinearScale { domain: [number, number]; range: [number, number]; map(value: number): number }
export interface BoxPlotGeometry { minX: number; q1X: number; medianX: number; q3X: number; maxX: number; outlierXs: number[] }

export function scaleLinear(values: readonly number[], range: [number, number], padding = 0): LinearScale {
  if (!values.length) return makeScale([0, 1], range);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    const delta = Math.abs(min) * 0.05 || 1;
    min -= delta;
    max += delta;
  }
  const span = max - min;
  return makeScale([min - span * padding, max + span * padding], range);
}

function makeScale(domain: [number, number], range: [number, number]): LinearScale {
  return {
    domain,
    range,
    map(value: number): number {
      const ratio = (value - domain[0]) / (domain[1] - domain[0]);
      return range[0] + ratio * (range[1] - range[0]);
    },
  };
}

export function scaleDate(values: readonly string[], range: [number, number]): LinearScale {
  const timestamps = values.map(value => Date.parse(value)).filter(Number.isFinite);
  if (!timestamps.length) return makeScale([0, 1], range);
  return scaleLinear(timestamps, range);
}

const NICE_STEPS = [1, 2, 2.5, 5, 10];

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min > max) [min, max] = [max, min];
  if (min === max) {
    return [min];
  }
  const rough = (max - min) / Math.max(1, count - 1);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step = NICE_STEPS.find(value => value >= normalized) ?? 10;
  const interval = step * magnitude;
  const first = Math.ceil(min / interval) * interval;
  const ticks: number[] = [];
  for (let value = first, i = 0; value <= max + interval * 1e-10 && i < 100; value += interval, i++) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

export function dateTicks(values: readonly string[], count = 5): string[] {
  const dates = values.map(value => new Date(value)).filter(date => Number.isFinite(date.getTime())).sort((a, b) => a.getTime() - b.getTime());
  if (!dates.length) return [];
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first.getTime() === last.getTime()) return [first.toISOString().slice(0, 10)];
  const spanDays = (last.getTime() - first.getTime()) / 86_400_000;
  const intervals = [1, 2, 7, 14, 30, 90, 180, 365];
  const target = spanDays / Math.max(1, count - 1);
  const interval = spanDays <= 14 ? 1 : (intervals.find(day => day >= target) ?? Math.ceil(target / 365) * 365);
  const cursor = new Date(first);
  cursor.setUTCHours(0, 0, 0, 0);
  cursor.setUTCDate(cursor.getUTCDate() + ((interval - cursor.getUTCDate() % interval) % interval));
  const result: string[] = [];
  for (let i = 0; cursor <= last && i < 100; cursor.setUTCDate(cursor.getUTCDate() + interval), i++) result.push(cursor.toISOString().slice(0, 10));
  return result.length ? result : [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
}

export function linePath(points: readonly ChartPoint[], xScale: LinearScale, yScale: LinearScale): string {
  return points.map((point, index) => `${index ? 'L' : 'M'}${xScale.map(toX(point.x))},${yScale.map(point.y)}`).join(' ');
}

export function bandPath(points: readonly ChartBandPoint[], xScale: LinearScale, yScale: LinearScale): string {
  if (!points.length) return '';
  const upper = points.map((point, index) => `${index ? 'L' : 'M'}${xScale.map(toX(point.x))},${yScale.map(point.upper)}`);
  const lower = [...points].reverse().map(point => `L${xScale.map(toX(point.x))},${yScale.map(point.lower)}`);
  return `${upper.join(' ')} ${lower.join(' ')} Z`;
}

function toX(value: ChartPoint['x']): number {
  return typeof value === 'number' ? value : Date.parse(value);
}

export function chartGeometry(points: readonly ChartPoint[], width: number, height: number, padding = { top: 16, right: 16, bottom: 30, left: 44 }, yDomain?: [number, number], xDomain?: [number, number]): { path: string; coordinates: Point2D[]; xScale: LinearScale; yScale: LinearScale } {
  const xValues = points.map(point => toX(point.x));
  const xScale = xDomain ? scaleLinear(xDomain, [padding.left, width - padding.right]) : scaleLinear(xValues, [padding.left, width - padding.right]);
  const yScale = yDomain ? makeScale(yDomain, [height - padding.bottom, padding.top]) : scaleLinear(points.map(point => point.y), [height - padding.bottom, padding.top], 0.08);
  return { path: linePath(points, xScale, yScale), coordinates: points.map(point => ({ x: xScale.map(toX(point.x)), y: yScale.map(point.y) })), xScale, yScale };
}

export function boxPlotGeometry(series: { min: number; whiskerMin?: number; q1: number; median: number; q3: number; whiskerMax?: number; max: number; outliers: number[] }[], range: [number, number]): BoxPlotGeometry[] {
  const values = series.flatMap(item => [item.min, item.q1, item.median, item.q3, item.max, ...item.outliers]);
  const scale = values.length ? makeScale(domainWithPadding(values), range) : makeScale([0, 1], range);
  return series.map(item => ({
    minX: scale.map(item.whiskerMin ?? item.min), q1X: scale.map(item.q1), medianX: scale.map(item.median),
    q3X: scale.map(item.q3), maxX: scale.map(item.whiskerMax ?? item.max), outlierXs: item.outliers.map(scale.map),
  }));
}

function domainWithPadding(values: number[]): [number, number] {
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) { const delta = Math.abs(min) * 0.05 || 1; min -= delta; max += delta; }
  const padding = (max - min) * 0.04;
  return [min - padding, max + padding];
}

export function scatterSample<T>(points: readonly T[], maxPoints = 2000): readonly T[] {
  if (maxPoints <= 0 || !points.length) return [];
  if (points.length <= maxPoints) return points;
  if (maxPoints === 1) return [points[0]];
  return Array.from({ length: maxPoints }, (_, index) => points[Math.round(index * (points.length - 1) / (maxPoints - 1))]);
}

export function heatmapColor(value: number): string {
  const rgb = heatmapRgb(value);
  return `#${rgb.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function heatmapLabelColor(value: number): string {
  const [red, green, blue] = heatmapRgb(value).map(channel => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#18212b' : '#ffffff';
}

function heatmapRgb(value: number): number[] {
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));
  const low = [33, 102, 172];
  const mid = [247, 247, 247];
  const high = [178, 24, 43];
  const to = clamped < 0 ? low : high;
  const amount = Math.abs(clamped);
  return mid.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
}
