import { adminBrtDay, adminWeekStart, shiftAdminDay, type AdminDateRange } from './admin-period';

const DAY = 86_400_000;
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export type RevenueGranularity = 'daily' | 'weekly' | 'monthly';
export type DeltaDirection = 'up' | 'down' | 'flat' | 'unavailable';
export type DeltaTone = 'good' | 'bad' | 'neutral';

export interface AdminComparisonRanges {
  current: AdminDateRange;
  previous: AdminDateRange;
  days: number;
}

export interface AdminValueComparison {
  absolute: number | null;
  percent: number | null;
  direction: DeltaDirection;
  tone: DeltaTone;
  hasPercentBase: boolean;
}

export interface RevenueEntry {
  paid: string | null;
  cents: number;
  receivedCents?: number;
}

export interface RevenueSeriesPoint {
  key: string;
  label: string;
  current: number | null;
  previous: number | null;
  currentFrom?: string;
  currentTo?: string;
  previousFrom?: string;
  previousTo?: string;
  currentLabel?: string;
  previousLabel?: string;
  partial: boolean;
}

interface Bucket {
  from: string;
  to: string;
  label: string;
  partial: boolean;
}

const dayNumber = (day: string) => Date.parse(`${day}T12:00:00Z`);
const shortDay = (day: string) => day.slice(8, 10) + '/' + day.slice(5, 7);
const maxDay = (a: string, b: string) => a > b ? a : b;
const minDay = (a: string, b: string) => a < b ? a : b;

export function adminComparisonRanges(range: AdminDateRange, today = adminBrtDay()): AdminComparisonRanges | null {
  const current = { from: range.from, to: minDay(range.to, today) };
  if (current.from > current.to) return null;
  const days = Math.round((dayNumber(current.to) - dayNumber(current.from)) / DAY) + 1;
  const previousTo = shiftAdminDay(current.from, -1);
  return { current, previous: { from: shiftAdminDay(previousTo, 1 - days), to: previousTo }, days };
}

export function compareAdminValues(current: number | null, previous: number | null, higherIsBetter = true): AdminValueComparison {
  if (current === null || previous === null || !Number.isFinite(current) || !Number.isFinite(previous)) {
    return { absolute: null, percent: null, direction: 'unavailable', tone: 'neutral', hasPercentBase: false };
  }
  const absolute = current - previous;
  const direction = absolute > 0 ? 'up' : absolute < 0 ? 'down' : 'flat';
  const tone = direction === 'flat' ? 'neutral' : (direction === 'up') === higherIsBetter ? 'good' : 'bad';
  return {
    absolute,
    percent: previous === 0 ? (absolute === 0 ? 0 : null) : absolute / Math.abs(previous) * 100,
    direction,
    tone,
    hasPercentBase: previous !== 0 || absolute === 0,
  };
}

export function revenueGranularity(range: AdminDateRange): RevenueGranularity {
  const days = Math.round((dayNumber(range.to) - dayNumber(range.from)) / DAY) + 1;
  return days <= 45 ? 'daily' : days <= 180 ? 'weekly' : 'monthly';
}

function nextMonth(day: string) {
  const date = new Date(`${day.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 10);
}

function revenueBuckets(range: AdminDateRange, granularity: RevenueGranularity): Bucket[] {
  const buckets: Bucket[] = [];
  if (granularity === 'daily') {
    for (let day = range.from; day <= range.to; day = shiftAdminDay(day, 1)) {
      buckets.push({ from: day, to: day, label: shortDay(day), partial: false });
    }
    return buckets;
  }
  if (granularity === 'weekly') {
    for (let week = adminWeekStart(range.from); week <= range.to; week = shiftAdminDay(week, 7)) {
      const naturalEnd = shiftAdminDay(week, 6);
      const from = maxDay(week, range.from), to = minDay(naturalEnd, range.to);
      buckets.push({ from, to, label: shortDay(week), partial: from !== week || to !== naturalEnd });
    }
    return buckets;
  }
  for (let month = `${range.from.slice(0, 7)}-01`; month <= range.to; month = nextMonth(month)) {
    const naturalEnd = shiftAdminDay(nextMonth(month), -1);
    const from = maxDay(month, range.from), to = minDay(naturalEnd, range.to);
    buckets.push({ from, to, label: `${MONTHS[Number(month.slice(5, 7)) - 1]}/${month.slice(2, 4)}`, partial: from !== month || to !== naturalEnd });
  }
  return buckets;
}

function bucketValue(rows: RevenueEntry[], bucket: Bucket) {
  const cents = rows.filter(row => row.paid && row.paid >= bucket.from && row.paid <= bucket.to)
    .reduce((sum, row) => sum + (row.receivedCents ?? row.cents), 0);
  return Math.round(cents) / 100;
}

export function buildAdminRevenueSeries(
  currentRows: RevenueEntry[],
  currentRange: AdminDateRange,
  granularity: RevenueGranularity,
  previousRows?: RevenueEntry[],
  previousRange?: AdminDateRange,
): RevenueSeriesPoint[] {
  const current = revenueBuckets(currentRange, granularity);
  const previous = previousRange ? revenueBuckets(previousRange, granularity) : [];
  return Array.from({ length: Math.max(current.length, previous.length) }, (_, index) => {
    const currentBucket = current[index], previousBucket = previous[index];
    return {
      key: currentBucket?.from || previousBucket?.from || String(index),
      label: currentBucket?.label || previousBucket?.label || '—',
      current: currentBucket ? bucketValue(currentRows, currentBucket) : null,
      previous: previousBucket ? bucketValue(previousRows || [], previousBucket) : null,
      currentFrom: currentBucket?.from,
      currentTo: currentBucket?.to,
      previousFrom: previousBucket?.from,
      previousTo: previousBucket?.to,
      currentLabel: currentBucket?.label,
      previousLabel: previousBucket?.label,
      partial: Boolean(currentBucket?.partial || previousBucket?.partial),
    };
  });
}

export const formatAdminDay = (day: string) => day.split('-').reverse().join('/');
