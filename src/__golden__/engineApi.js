// Everything the golden test exercises, from one place. Before the extraction
// it points at the app's own modules; afterwards at @loyoly/program-engine.
export {
  computeCustomerScores, assignTiers, computeTierStats, computeNonMemberStats,
  computeMissionPointsByTier, computePurchasePoints, rewardCostByTier, sumRewardCosts,
  computeTierFinancials, computeReferralEconomics, computePointsEconomy, realCostPerPoint,
} from '../utils/calculations';
export { pointsModel } from '../utils/pointsModel';
export { resolveReferral } from '../utils/referralModel';
export { applyOnboardingDefaults } from '../data/onboardingPresets';
export { applyCsmDefaults, buildCsmOnboardingAnswers } from '../data/csmPresets';
export { applyBrandDefaults } from '../data/brandPresets';
export { normalizeProgram } from '../data/programDefaults';
export { ENGAGEMENT_SCENARIOS } from '../data/defaults';
export { buildChecklist, checklistSetup } from '../utils/checklist';
export { buildSetupSheet } from '../utils/setupSheet';
export { migrateProgramState } from '../utils/programStore';
export { parseSampleData } from '../data/sampleData';

import { rewardCostByTier, sumRewardCosts } from '../utils/calculations';
import { ENGAGEMENT_SCENARIOS } from '../data/defaults';

// Verbatim copy of the scenario P&L computed inline in Step5_Dashboard.jsx
// (scenarioRows), so the current figures can be pinned before it moves.
export function computeScenarioPnL({ rewards, tiers, tierStats, settings, referralEcon, totalCustomerRevenue, participationRate }) {
  const part = participationRate / 100;
  return ['low', 'medium', 'high'].map(key => {
    const s = { key, mult: ENGAGEMENT_SCENARIOS[key].multiplier };
    const costs = sumRewardCosts(rewardCostByTier(
      { rewards, tiers, tierStats, settings },
      { scenarioMultiplier: s.mult, participation: part },
    ));
    const caLoyalty     = totalCustomerRevenue * part;
    const caReferral    = referralEcon.revenuePerYear * s.mult;
    const referralCost  = referralEcon.totalCostPerYear * s.mult;
    const caTotal       = caLoyalty + caReferral;
    const margin        = caTotal * (settings.grossMargin / 100);
    const rewardsCost   = costs.totalCost + referralCost;
    const netProfit     = margin - rewardsCost;
    return { ...s,
      caLoyalty, caReferral, caTotal, margin, rewardsCost, netProfit,
      burnCost: costs.burnCost, perkCost: costs.perkCost };
  });
}
