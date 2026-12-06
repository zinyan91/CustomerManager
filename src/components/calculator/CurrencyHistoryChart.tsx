import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  HISTORY_RANGES,
  type AllCurrencyCode,
  type CurrencyHistoryPoint,
  type HistoryRangeId,
  type HistorySummary,
} from '../../lib/currencyConversion';
import { BTN_SECONDARY, HEADING_PANEL, RADIUS_PANEL } from '../../lib/uiClasses';
import { fmtDate, fmtDecimals } from '../../lib/utils';

interface CurrencyHistoryChartProps {
  fromCurrency: AllCurrencyCode;
  toCurrency: AllCurrencyCode;
  range: HistoryRangeId;
  onChangeRange: (range: HistoryRangeId) => void;
  points: readonly CurrencyHistoryPoint[];
  summary: HistorySummary | null;
  loading: boolean;
  error?: string;
  onRetry: () => void;
}

function formatRateValue(rate: number, code: AllCurrencyCode): string {
  if (code === 'VND') return fmtDecimals(rate, rate >= 100 ? 0 : 2);
  const digits = rate >= 100 ? 2 : rate >= 1 ? 4 : 6;
  return fmtDecimals(rate, digits);
}

function shortDateLabel(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

export function CurrencyHistoryChart({
  fromCurrency,
  toCurrency,
  range,
  onChangeRange,
  points,
  summary,
  loading,
  error,
  onRetry,
}: CurrencyHistoryChartProps) {
  const sameCurrency = fromCurrency === toCurrency;
  const changeTone = !summary
    ? 'text-ink-muted'
    : summary.change > 0
      ? 'text-pos'
      : summary.change < 0
        ? 'text-neg'
        : 'text-ink-muted';

  return (
    <div className={`${RADIUS_PANEL} border border-line bg-panel p-4 space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={HEADING_PANEL}>
          Biểu đồ biến động {fromCurrency} → {toCurrency}
        </h3>
        <div role="group" aria-label="Khoảng thời gian biểu đồ" className="flex items-center gap-1">
          {HISTORY_RANGES.map((item) => {
            const active = range === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeRange(item.id)}
                className={`px-2.5 py-1 rounded-[var(--r-control)] text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent text-accent-ink border-accent'
                    : 'bg-surface border-line text-ink-muted hover:text-ink hover:border-accent/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {summary && !sameCurrency && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-[var(--r-control)] border border-line bg-surface/60 px-3 py-2">
            <div className="text-[11px] text-ink-muted">Cao nhất</div>
            <div className="font-semibold tabular-nums text-ink">
              {formatRateValue(summary.high, toCurrency)} {toCurrency}
            </div>
          </div>
          <div className="rounded-[var(--r-control)] border border-line bg-surface/60 px-3 py-2">
            <div className="text-[11px] text-ink-muted">Thấp nhất</div>
            <div className="font-semibold tabular-nums text-ink">
              {formatRateValue(summary.low, toCurrency)} {toCurrency}
            </div>
          </div>
          <div className="rounded-[var(--r-control)] border border-line bg-surface/60 px-3 py-2">
            <div className="text-[11px] text-ink-muted">Trung bình</div>
            <div className="font-semibold tabular-nums text-ink">
              {formatRateValue(summary.average, toCurrency)} {toCurrency}
            </div>
          </div>
          <div className="rounded-[var(--r-control)] border border-line bg-surface/60 px-3 py-2">
            <div className="text-[11px] text-ink-muted">Biến động kỳ</div>
            <div className={`font-semibold tabular-nums ${changeTone}`}>
              {summary.change >= 0 ? '+' : ''}
              {fmtDecimals(summary.changePercent, 2)}%
            </div>
          </div>
        </div>
      )}

      {sameCurrency ? (
        <p className="py-8 text-center text-ink-muted">
          Chọn hai đồng tiền khác nhau để xem biểu đồ biến động.
        </p>
      ) : loading ? (
        <p role="status" className="py-10 text-center text-ink-muted">
          Đang tải dữ liệu biểu đồ…
        </p>
      ) : error ? (
        <div className="flex flex-wrap items-center justify-center gap-3 py-8">
          <p role="alert" className="text-neg">{error}</p>
          <button type="button" className={`${BTN_SECONDARY} px-3 py-1.5 cursor-pointer`} onClick={onRetry}>
            Tải lại biểu đồ
          </button>
        </div>
      ) : points.length === 0 ? (
        <p role="status" className="py-8 text-center text-ink-muted">
          Chưa có dữ liệu lịch sử cho cặp tiền này.
        </p>
      ) : (
        <div className="h-56 w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={[...points]} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="currencyRateFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--t-accent)" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="var(--t-accent)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--t-line)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={shortDateLabel}
                tick={{ fontSize: 11, fill: 'var(--t-ink-muted)' }}
                axisLine={{ stroke: 'var(--t-line)' }}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                domain={['auto', 'auto']}
                tickFormatter={(val: number) => formatRateValue(val, toCurrency)}
                tick={{ fontSize: 11, fill: 'var(--t-ink-muted)' }}
                axisLine={false}
                tickLine={false}
                width={70}
              />
              <Tooltip
                formatter={(value) => [
                  `${formatRateValue(Number(value), toCurrency)} ${toCurrency}`,
                  `1 ${fromCurrency}`,
                ]}
                labelFormatter={(label) => `Ngày ${fmtDate(String(label))}`}
                contentStyle={{
                  backgroundColor: 'var(--t-panel)',
                  borderColor: 'var(--t-line)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: 'var(--t-ink)',
                }}
              />
              <Area
                type="monotone"
                dataKey="rate"
                stroke="var(--t-accent)"
                strokeWidth={2}
                fill="url(#currencyRateFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
