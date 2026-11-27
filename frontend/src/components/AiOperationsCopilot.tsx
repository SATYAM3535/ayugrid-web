import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu,
  MessageSquare,
  RefreshCw,
  ScanText,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  CommittedOcrBatch,
  DistrictKPIs,
  DistrictTwin,
} from '../data/districtTwin';
import {
  DecisionIntelligenceResponse,
  fetchDecisionIntelligence,
} from '../engine/geminiClient';
import { runRedistributionOptimization } from '../engine/optimizerFallback';
import { useLanguage } from '../i18n/LanguageContext';
import { RegisterDigitizationPanel } from './RegisterDigitizationPanel';

interface AiOperationsCopilotProps {
  twin: DistrictTwin;
  kpis: DistrictKPIs;
  onCommitOcrRecords: (records: CommittedOcrBatch[]) => void;
  committedCountForDistrict: number;
}

type CopilotTab = 'briefing' | 'register-ocr';

const QUICK_QUESTIONS = [
  'Why is PHC-09 remaining unmet?',
  'How much usable stock remains at donor facilities after transfers?',
  'Which near-expiry batches are prioritized in this plan?',
];

export const AiOperationsCopilot: React.FC<AiOperationsCopilotProps> = ({
  twin,
  kpis,
  onCommitOcrRecords,
  committedCountForDistrict,
}) => {
  const { t, localizeMedById } = useLanguage();
  const [activeTab, setActiveTab] = useState<CopilotTab>('briefing');
  const [question, setQuestion] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [briefing, setBriefing] = useState<DecisionIntelligenceResponse | null>(
    null,
  );

  const loadBriefing = useCallback(
    async (customQuestion?: string) => {
      setIsLoading(true);
      try {
        const optimization = await runRedistributionOptimization(twin, true, 7);
        const res = await fetchDecisionIntelligence(
          twin,
          kpis,
          optimization,
          customQuestion,
        );
        setBriefing(res);
      } finally {
        setIsLoading(false);
      }
    },
    [twin, kpis],
  );

  useEffect(() => {
    void loadBriefing();
  }, [loadBriefing]);

  const handleAskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    void loadBriefing(question);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            {t('aicTitle')}
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F172A]">
            {twin.district} — {t('aicHeading')}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Grounded operational explanations over pre-computed OR-Tools plans and human-verified register digitization.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('briefing')}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-semibold ${
              activeTab === 'briefing'
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Decision Intelligence</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register-ocr')}
            className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 font-semibold ${
              activeTab === 'register-ocr'
                ? 'border-[#0F766E] bg-[#0F766E] text-white'
                : 'border-slate-300 bg-white text-[#0F172A] hover:bg-slate-50'
            }`}
          >
            <ScanText className="h-3.5 w-3.5" />
            <span>Register OCR Review</span>
          </button>
        </div>
      </div>

      {activeTab === 'register-ocr' ? (
        <RegisterDigitizationPanel
          twin={twin}
          onCommitRecords={onCommitOcrRecords}
          committedCountForDistrict={committedCountForDistrict}
        />
      ) : (
        <div className="space-y-5">
          {/* Mandatory Advisory Notice */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#99F6E4] bg-[#F0FDFA] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#0F766E]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t('advisoryNotice')}</span>
            </div>
            {briefing && (
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                {briefing.mode === 'gemini' ? 'Live Gemini' : 'Fallback Mode'} ·{' '}
                {briefing.model}
              </span>
            )}
          </div>

          {/* Officer Prompt Box */}
          <section className="rounded border border-slate-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="aic-question-input"
                className="text-xs font-bold uppercase tracking-wider text-[#0F172A]"
              >
                Query Grounded Simulation &amp; Optimizer State
              </label>
              <button
                type="button"
                onClick={() => void loadBriefing(question || undefined)}
                disabled={isLoading}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Refresh Briefing</span>
              </button>
            </div>

            <form onSubmit={handleAskSubmit} className="flex flex-wrap gap-2">
              <input
                id="aic-question-input"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about transfer rationale, post-transfer donor balances, or blocked demand..."
                className="min-w-[260px] flex-1 rounded border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded border border-[#0F766E] bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{isLoading ? 'Generating...' : 'Ask Briefing'}</span>
              </button>
            </form>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuestion(q);
                    void loadBriefing(q);
                  }}
                  className="rounded border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>

          {briefing && (
            <>
              {/* Executive Briefing + Direct Q&A Answer */}
              <section className="rounded border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                    <Cpu className="h-4 w-4 text-[#0F766E]" />
                    <span>District Operational Briefing ({twin.simDate})</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {briefing.status_message}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#0F172A]">
                  {briefing.executive_summary}
                </p>

                {briefing.question_answer && (
                  <div className="rounded border border-[#99F6E4] bg-[#F0FDFA] p-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                      Response to Officer Query
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#0F172A]">
                      {briefing.question_answer}
                    </p>
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3">
                  <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Operational Constraints &amp; Assumptions
                  </div>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                    {briefing.unmet_and_assumptions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              </section>

              {/* Transfer Explanations Table */}
              <section className="rounded border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Grounded Transfer Rationale &amp; Post-Transfer Donor Balances
                  </h2>
                  <p className="text-xs text-slate-500">
                    Every quantity matches the pre-computed OR-Tools redistribution plan.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-[#F8FAFC] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Transfer</th>
                        <th className="px-3 py-2.5">Route &amp; Medicine</th>
                        <th className="px-2.5 py-2.5 text-right">Dispatch Qty</th>
                        <th className="px-2.5 py-2.5 text-right">Donor Remaining</th>
                        <th className="px-3 py-2.5">Risk Addressed &amp; Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {briefing.transfer_explanations.map((exp) => (
                        <tr key={exp.transferId} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-mono text-[11px] font-bold text-[#0F172A]">
                            {exp.transferId}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-[#0F172A]">
                              {exp.fromFacilityId} → {exp.toFacilityId}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {localizeMedById('', exp.medicineName, exp.unit).name}
                            </div>
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-bold tabular-nums text-[#0F766E]">
                            {exp.quantity} {exp.unit}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-semibold tabular-nums text-[#0F172A]">
                            {exp.donorRemainingAfter !== null
                              ? `${exp.donorRemainingAfter.toLocaleString()} ${exp.unit}`
                              : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-700">
                            <div className="font-semibold text-[#0F172A]">
                              {exp.riskAddressed}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {exp.explanation}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </div>
  );
};
