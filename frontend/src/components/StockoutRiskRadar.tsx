import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, BarChart3, Target } from 'lucide-react';
import { DistrictKPIs, DistrictTwin } from '../data/districtTwin';
import {
  ForecastLineResult,
  evaluateDistrictForecast,
} from '../engine/forecastAndSurge';
import { useLanguage } from '../i18n/LanguageContext';
import { RISK_TIER_STYLES } from '../utils/riskStyles';

interface StockoutRiskRadarProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
}

export const StockoutRiskRadar: React.FC<StockoutRiskRadarProps> = ({
  twin,
  kpis,
}) => {
  const { t, localizeMedById } = useLanguage();
  const forecast = useMemo(
    () =>
      evaluateDistrictForecast(twin, kpis, {
        scenarioId: 'baseline',
        multiplier: 1.0,
      }),
    [twin, kpis],
  );

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [onlyAtRisk, setOnlyAtRisk] = useState<boolean>(true);

  const activeLine: ForecastLineResult | null = useMemo(() => {
    if (forecast.lines.length === 0) return null;
    if (selectedKey) {
      const found = forecast.lines.find(
        (l) => `${l.facilityId}::${l.medicineId}` === selectedKey,
      );
      if (found) return found;
    }
    return forecast.lines[0];
  }, [forecast.lines, selectedKey]);

  const displayedLines = useMemo(() => {
    if (!onlyAtRisk) return forecast.lines;
    return forecast.lines.filter(
      (l) => l.riskTierBaseline === 'Critical' || l.riskTierBaseline === 'Watch',
    );
  }, [forecast.lines, onlyAtRisk]);

  // Build observed 14d vs projected 7d bar/line chart values for activeLine
  const chartData = useMemo(() => {
    if (!activeLine) return null;
    const observed = activeLine.history14d;
    const projected = activeLine.projected7dSeries;
    const maxVal = Math.max(10, ...observed, ...projected);
    return {
      observed,
      projected,
      maxVal,
    };
  }, [activeLine]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('srrTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('srrHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparent 7-day Weighted Moving Average (weights 0.05, 0.05, 0.10, 0.10, 0.15, 0.25, 0.30) from 14-day consumption history as of {twin.simDate}.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setOnlyAtRisk(true)}
            className={`rounded border px-3 py-1.5 font-semibold ${
              onlyAtRisk
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            Critical &amp; Watch Lines
          </button>
          <button
            type="button"
            onClick={() => setOnlyAtRisk(false)}
            className={`rounded border px-3 py-1.5 font-semibold ${
              !onlyAtRisk
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            All Lines ({forecast.lines.length})
          </button>
        </div>
      </div>

      {/* Forecast KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>7-Day WMA Demand</span>
            <Activity className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {forecast.totalExpected7dBaseline.toLocaleString()} units
          </div>
          <div className="mt-1 text-xs text-slate-500">
            14d baseline: {forecast.totalExpected14dBaseline.toLocaleString()} units
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Projected 7-Day Shortage</span>
            <AlertTriangle className="h-4 w-4 text-[#B91C1C]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#B91C1C]">
            {forecast.totalShortage7dUnits.toLocaleString()} units
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {forecast.baselineCriticalLines} Critical · {forecast.baselineWatchLines} Watch lines
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Realized Forecast Error (MAE)</span>
            <Target className="h-4 w-4 text-[#0F766E]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {forecast.districtMae !== null ? `${forecast.districtMae} u/d` : 'N/A (T+0d)'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {forecast.realizedStepCount > 0
              ? `Measured across ${forecast.realizedStepCount} stepped day(s)`
              : 'Click +1 Day in TopBar to measure realized error'}
          </div>
        </div>

        <div className="rounded border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Realized MAPE</span>
            <BarChart3 className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
            {forecast.districtMapePercent !== null
              ? `${forecast.districtMapePercent}%`
              : 'N/A (T+0d)'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Prior 7-day WMA vs realized daily consumption
          </div>
        </div>
      </section>

      {/* Observed vs Projected Demand Chart */}
      {activeLine && chartData && (
        <section className="rounded border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-sm font-bold text-[#0F172A]">
                Observed 14-Day Consumption vs. 7-Day WMA Projected Demand
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Inspecting:{' '}
                <strong className="text-[#0F172A]">
                  {activeLine.facilityId} ({activeLine.facilityName})
                </strong>{' '}
                —{' '}
                <strong className="text-[#0F766E]">
                  {localizeMedById(activeLine.medicineId, activeLine.medicineName).name}
                </strong>{' '}
                · Usable: <strong className="tabular-nums">{activeLine.usableStock}</strong>{' '}
                {localizeMedById(activeLine.medicineId, activeLine.medicineName, activeLine.unit).unit} ·{' '}
                WMA Rate: <strong className="tabular-nums">{activeLine.wma7Daily}/day</strong>
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                <span className="h-3 w-3 rounded-sm bg-[#0F766E]" />
                Observed (14d History)
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
                <span className="h-3 w-3 rounded-sm border border-[#B45309] bg-[#FDE68A]" />
                Projected (7d WMA Forecast)
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox="0 0 840 200"
              className="h-52 w-full min-w-[640px]"
              role="img"
              aria-label={`Observed and projected demand chart for ${activeLine.facilityId} ${activeLine.medicineName}`}
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 165 - ratio * 135;
                const val = Math.round(chartData.maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1="40"
                      y1={y}
                      x2="820"
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x="34"
                      y={y + 3}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748B"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Observed 14 bars */}
              {chartData.observed.map((val, idx) => {
                const barHeight = (val / chartData.maxVal) * 135;
                const x = 52 + idx * 35;
                const y = 165 - barHeight;
                return (
                  <g key={`obs-${idx}`}>
                    <rect
                      x={x}
                      y={y}
                      width="22"
                      height={Math.max(2, barHeight)}
                      fill="#0F766E"
                      rx="2"
                    />
                    <text
                      x={x + 11}
                      y={y - 4}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#0F172A"
                    >
                      {val}
                    </text>
                    <text
                      x={x + 11}
                      y="182"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#64748B"
                    >
                      D-{14 - idx}
                    </text>
                  </g>
                );
              })}

              {/* Sim Clock Divider */}
              <line
                x1="544"
                y1="20"
                x2="544"
                y2="172"
                stroke="#0F172A"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <text
                x="544"
                y="14"
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="#0F172A"
              >
                {twin.simDate}
              </text>

              {/* Projected 7 bars */}
              {chartData.projected.map((val, idx) => {
                const barHeight = (val / chartData.maxVal) * 135;
                const x = 556 + idx * 36;
                const y = 165 - barHeight;
                return (
                  <g key={`proj-${idx}`}>
                    <rect
                      x={x}
                      y={y}
                      width="24"
                      height={Math.max(2, barHeight)}
                      fill="#FDE68A"
                      stroke="#B45309"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                      rx="2"
                    />
                    <text
                      x={x + 12}
                      y={y - 4}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill="#B45309"
                    >
                      {val}
                    </text>
                    <text
                      x={x + 12}
                      y="182"
                      textAnchor="middle"
                      fontSize="9"
                      fill="#B45309"
                    >
                      +{idx + 1}d
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>
      )}

      {/* Forecast Table */}
      <section className="rounded border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Facility-Medicine Forecast &amp; Risk Queue ({displayedLines.length} lines)
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to plot its 14-day observed history vs. 7-day WMA projection above.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Facility</th>
                <th className="px-3 py-2.5">Medicine</th>
                <th className="px-2.5 py-2.5 text-right">Usable</th>
                <th className="px-2.5 py-2.5 text-right">WMA/d</th>
                <th className="px-2.5 py-2.5 text-right">7d Demand</th>
                <th className="px-2.5 py-2.5 text-right">14d Demand</th>
                <th className="px-2.5 py-2.5 text-right">7d Shortfall</th>
                <th className="px-2.5 py-2.5 text-right">MAE / MAPE</th>
                <th className="px-3 py-2.5 text-right">Cover / Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedLines.map((line) => {
                const key = `${line.facilityId}::${line.medicineId}`;
                const isSelected =
                  activeLine &&
                  `${activeLine.facilityId}::${activeLine.medicineId}` === key;
                const style = RISK_TIER_STYLES[line.riskTierBaseline];
                return (
                  <tr
                    key={key}
                    onClick={() => setSelectedKey(key)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F0FDFA]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-3 py-2">
                      <div className="font-semibold text-[#0F172A]">
                        {line.facilityId} — {line.facilityName}
                      </div>
                      <div className="text-[11px] text-slate-500">{line.facilityType}</div>
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium text-[#0F172A]">
                        {localizeMedById(line.medicineId, line.medicineName).name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {line.medicineId} · {line.criticality}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-[#0F172A]">
                      {line.usableStock.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                      {line.wma7Daily}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                      {line.expected7dBaseline.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2 text-right tabular-nums text-slate-700">
                      {line.expected14dBaseline.toLocaleString()}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold tabular-nums text-[#B91C1C]">
                      {line.shortage7dUnits > 0 ? line.shortage7dUnits.toLocaleString() : '0'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono text-[11px] tabular-nums text-slate-600">
                      {line.mae !== null
                        ? `${line.mae} / ${line.mapePercent !== null ? `${line.mapePercent}%` : '—'}`
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-semibold tabular-nums ${style.badgeClasses}`}
                      >
                        {line.coverageDaysBaseline}d · {line.riskTierBaseline}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
