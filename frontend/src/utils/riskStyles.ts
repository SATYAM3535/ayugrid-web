import { DataFeedSource, FacilityRiskTier } from '../data/districtTwin';

export interface RiskStyleConfig {
  badgeClasses: string;
  cardBorderClasses: string;
  dotClasses: string;
  accentTextClasses: string;
  label: string;
}

export const RISK_TIER_STYLES: Record<FacilityRiskTier, RiskStyleConfig> = {
  Critical: {
    badgeClasses: 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]',
    cardBorderClasses: 'border-[#B91C1C] bg-white',
    dotClasses: 'bg-[#B91C1C]',
    accentTextClasses: 'text-[#B91C1C]',
    label: 'Critical (< 3d)',
  },
  Watch: {
    badgeClasses: 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
    cardBorderClasses: 'border-[#B45309] bg-white',
    dotClasses: 'bg-[#B45309]',
    accentTextClasses: 'text-[#B45309]',
    label: 'Watch (< 7d)',
  },
  Healthy: {
    badgeClasses: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
    cardBorderClasses: 'border-[#15803D] bg-white',
    dotClasses: 'bg-[#15803D]',
    accentTextClasses: 'text-[#15803D]',
    label: 'Healthy',
  },
  Surplus: {
    badgeClasses: 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
    cardBorderClasses: 'border-[#0F766E] bg-white',
    dotClasses: 'bg-[#0F766E]',
    accentTextClasses: 'text-[#0F766E]',
    label: 'Surplus (> 25d)',
  },
};

export const DATA_SOURCE_STYLES: Record<DataFeedSource, string> = {
  'e-Aushadhi Sync': 'border-slate-300 bg-[#F8FAFC] text-[#0F172A]',
  'DVMS Feed': 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  'Register OCR': 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]',
  'AyuGrid Transfer': 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]',
};
