import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { AppListing, DownloadLogEntry } from '../../types/app';
import type { AppReport } from '../../types/moderation';
import {
  computeCatalogHealth,
  computeDownloadSeries,
  type TimeframeRange,
} from '../../utils/adminAnalytics';
import { formatCount } from '../../utils/catalog';

interface DownloadStatsChartProps {
  logs: DownloadLogEntry[];
  apps: AppListing[];
  reports: AppReport[];
}

const RANGES: TimeframeRange[] = ['7D', '30D', '90D', '1Y'];

function buildSmoothPath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export function DownloadStatsChart({ logs, apps, reports }: DownloadStatsChartProps) {
  const [range, setRange] = useState<TimeframeRange>('7D');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => computeDownloadSeries(logs, range), [logs, range]);
  const health = useMemo(() => computeCatalogHealth(apps, reports), [apps, reports]);

  const width = 580;
  const height = 210;
  const padLeft = 36;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const yMax = Math.max(4, Math.ceil(series.peakCount * 1.25));
  const yMid = Math.round(yMax / 2);

  const coords = useMemo(() => {
    const count = series.points.length;
    return series.points.map((pt, idx) => {
      const x = count <= 1 ? padLeft + innerW / 2 : padLeft + (idx / (count - 1)) * innerW;
      const ratio = yMax > 0 ? pt.count / yMax : 0;
      const y = padTop + innerH - ratio * innerH;
      return { x, y, point: pt };
    });
  }, [series.points, innerW, innerH, yMax]);

  const linePath = useMemo(() => buildSmoothPath(coords), [coords]);
  const areaPath = useMemo(() => {
    if (coords.length === 0) return '';
    const base = padTop + innerH;
    return `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${base} L ${coords[0].x.toFixed(1)} ${base} Z`;
  }, [coords, linePath, innerH]);

  const activePoint = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : null;

  // Radial ring geometry
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - health.percentage / 100);

  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl maruf-icon-well-gold flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-[#F4CF6A]" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#F7F7FA]">Download Statistics</h2>
            <p className="text-xs text-[#A8A8B3] tabular-nums">
              {formatCount(series.totalInRange)} outbound {series.totalInRange === 1 ? 'click' : 'clicks'} in {range}
              {activePoint ? ` · ${activePoint.point.fullLabel}: ${activePoint.point.count}` : ''}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label="Download chart timeframe"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]"
        >
          {RANGES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setRange(item);
                setHoverIdx(null);
              }}
              aria-pressed={range === item}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                range === item
                  ? 'bg-[#D9A438]/20 border border-[#F4CF6A]/55 text-[#F4CF6A]'
                  : 'text-[#A8A8B3] hover:text-[#F7F7FA] border border-transparent'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Split: Chart + Health Ring */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
        <div className="xl:col-span-8 relative">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto overflow-visible select-none"
            role="img"
            aria-label={`Download clicks chart for ${range}`}
          >
            <defs>
              <linearGradient id="maruf-chart-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F4CF6A" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#D9A438" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="maruf-chart-stroke" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#D9A438" />
                <stop offset="50%" stopColor="#FFE599" />
                <stop offset="100%" stopColor="#D9A438" />
              </linearGradient>
              <filter id="maruf-line-glow" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Y Grid Lines & Labels */}
            {[
              { val: yMax, y: padTop },
              { val: yMid, y: padTop + innerH / 2 },
              { val: 0, y: padTop + innerH },
            ].map((row) => (
              <g key={row.y}>
                <line
                  x1={padLeft}
                  y1={row.y}
                  x2={width - padRight}
                  y2={row.y}
                  stroke="var(--surface-border)"
                  strokeDasharray={row.val === 0 ? undefined : '3 4'}
                />
                <text
                  x={padLeft - 8}
                  y={row.y + 4}
                  textAnchor="end"
                  className="fill-[#74747F] text-[10px] font-mono tabular-nums"
                >
                  {formatCount(row.val)}
                </text>
              </g>
            ))}

            {/* Area & Curve */}
            {areaPath && <path d={areaPath} fill="url(#maruf-chart-area)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="url(#maruf-chart-stroke)"
                strokeWidth="2.8"
                strokeLinecap="round"
                filter="url(#maruf-line-glow)"
              />
            )}

            {/* Data Points & X Labels */}
            {coords.map((pt, idx) => {
              const showLabel =
                series.points.length <= 7 || idx % 2 === 0 || idx === series.points.length - 1;
              const isHovered = hoverIdx === idx;
              return (
                <g
                  key={pt.point.key}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pt.x - 18}
                    y={padTop}
                    width={36}
                    height={innerH + 24}
                    fill="transparent"
                  />
                  {isHovered && (
                    <line
                      x1={pt.x}
                      y1={padTop}
                      x2={pt.x}
                      y2={padTop + innerH}
                      stroke="#F4CF6A"
                      strokeOpacity="0.35"
                      strokeDasharray="2 3"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 6 : 4}
                    fill="#F4CF6A"
                    stroke="var(--surface-bg)"
                    strokeWidth="2"
                  />
                  {showLabel && (
                    <text
                      x={pt.x}
                      y={height - 8}
                      textAnchor="middle"
                      className={`text-[10px] ${
                        isHovered ? 'fill-[#F4CF6A] font-semibold' : 'fill-[#74747F]'
                      }`}
                    >
                      {pt.point.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Real Catalog Health Gauge */}
        <div className="xl:col-span-4 flex flex-col items-center justify-center rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4 text-center space-y-2.5">
          <div className="relative w-28 h-28 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 112 112" aria-hidden="true">
              <defs>
                <linearGradient id="maruf-health-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFE599" />
                  <stop offset="55%" stopColor="#D9A438" />
                  <stop offset="100%" stopColor="#9A6E14" />
                </linearGradient>
              </defs>
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="var(--surface-border)"
                strokeWidth="9"
              />
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="url(#maruf-health-ring)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-[#F7F7FA] tabular-nums">
                {health.percentage}%
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#F7F7FA]">Catalog Health</p>
            <p className="text-[11px] text-[#A8A8B3] tabular-nums">
              {health.healthyCount}/{health.publishedCount} verified links
            </p>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#D9A438]/15 border border-[#F4CF6A]/35 text-[#F4CF6A]">
              {health.statusLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
