// Golden harness: six varied programs run through every calculation the app
// shows (Missions, Rewards, Tiers, Dashboard P&L per scenario, CFO points
// view, referral, checklist, setup sheet). The output is pinned in
// engine.golden.json: any change in it is a change of a calculation result.
import * as E from './engineApi';

// Deterministic customer base (no Math.random): LCG seeded per program.
export function syntheticCustomers(n, seed, aov) {
  let x = seed >>> 0;
  const rnd = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  return Array.from({ length: n }, (_, i) => {
    const orders = 1 + Math.floor(rnd() ** 3 * 40);
    const basket = aov * (0.5 + rnd());
    return { customer_id: `c${seed}_${i}`, total_ordered_TTC: Math.round(orders * basket * 100) / 100, number_of_orders: orders };
  });
}

export function goldenPrograms() {
  const sample = E.parseSampleData();

  // 1. Mode, gamme moyenne, scénario base, base Dynveo
  const p1 = E.applyOnboardingDefaults({ industry: 'fashion', priceRange: 'medium', goals: [] }, 'fr');

  // 2. Beauté premium, objectif panier, scénario optimiste, paliers au nb de commandes
  const p2 = E.applyOnboardingDefaults({ industry: 'beauty', priceRange: 'premium', goals: ['aov'] }, 'en');
  p2.config = { ...p2.config, tierBasis: 'orders', cms: 'shopify_plus', crm: 'klaviyo', international: true, multiLanguage: true, multiCurrency: false, physicalStore: false };
  p2.settings = { ...p2.settings, scenario: 'high', participationRate: 55 };

  // 3. Alimentation petit prix (10 pts/€ auto), scénario conservateur, segmentation mixte, boutique physique
  const p3 = E.applyOnboardingDefaults({ industry: 'food', priceRange: 'low', goals: ['retention', 'referral'] }, 'fr');
  p3.config = { ...p3.config, tierBasis: 'points', cms: 'shopify', crm: 'none', international: false, physicalStore: true, posSystem: 'shopify_pos' };
  p3.settings = { ...p3.settings, scenario: 'low', segmentationType: 'mixed', caWeight: 0.7, participationRate: 30 };

  // 4. Électronique via fiche HubSpot (plan Lite → programme mass), parrainage désactivé
  const company4 = { industry: 'Electronics', plan: 'Fidélité Lite', annualrevenue: '1200000', annual_orders: '9000' };
  const p4 = E.applyCsmDefaults(company4, 'fr');
  p4.referralConfig = { ...p4.referralConfig, enabled: false };
  p4.onboardingAnswers = E.buildCsmOnboardingAnswers(company4);

  // 5. Marque luxe via analyse de marque (sans points), parrainage manuel en %
  const p5 = E.applyBrandDefaults({ estimated_aov: 340, estimated_margin: 0.72, recommended_program: 'luxury', suggested_tier_names: ['Ivoire', 'Onyx', 'Diamant'] }, 'fr');
  p5.referralConfig = { ...p5.referralConfig, rewardsAuto: false, referrerType: 'percent', referrerValue: 15, refereeType: 'fixed', refereeValue: 25, estimatedReferralsPerMonth: 4, conversionRate: 35, avgFirstOrderValue: 300 };
  p5.config = { ...p5.config, cms: 'prestashop', crm: 'brevo', international: false, physicalStore: true, posSystem: 'cegid' };

  // 6. Maison haut de gamme, 4 paliers, 10 pts/€ manuel, mission perso, récompense promo %, burn 12 %
  const p6 = E.applyOnboardingDefaults({ industry: 'home', priceRange: 'high', goals: ['engagement'] }, 'fr');
  p6.settings = { ...p6.settings, earnRate: 10, earnRateManual: true, scenario: 'high', participationRate: 25, grossMargin: 48 };
  p6.tiers = [...p6.tiers, { name: 'Platine', color: '#7C3AED', spendThreshold: 9000, orderThreshold: 40, pointsMultiplier: 3, avgUtilization: 35 }];
  p6.rewards = [
    ...p6.rewards.map(r => ({ ...r, assignedTiers: [...r.assignedTiers, r.assignedTiers[2]] })),
    { id: 'promo15', type: 'promo_percent', nameFr: '-15 % sur la commande', nameEn: '15% off', rewardUsage: 'both', pointsBase: 200, realCostAuto: true, minPurchaseAuto: true, assignedTiers: [false, true, true, true] },
  ];
  p6.customMissions = [{ id: 'custom_ugc', nameFr: 'Photo produit', enabled: true, basePoints: 30, completionRate: 12, frequency: 3 }];
  p6.burnRate = 12;

  return [
    { name: 'fashion-medium', program: E.normalizeProgram(p1), customers: sample },
    { name: 'beauty-premium-orders', program: E.normalizeProgram(p2), customers: syntheticCustomers(500, 2, 165) },
    { name: 'food-low-points-mixed', program: E.normalizeProgram(p3), customers: syntheticCustomers(800, 3, 22) },
    { name: 'electronics-hubspot-mass', program: E.normalizeProgram(p4), customers: syntheticCustomers(300, 4, 133) },
    { name: 'luxury-brand-no-points', program: E.normalizeProgram(p5), customers: syntheticCustomers(150, 5, 340) },
    { name: 'home-4-tiers-custom', program: E.normalizeProgram(p6), customers: syntheticCustomers(600, 6, 180) },
  ];
}

// Every figure the 9 steps display for one program.
export function runProgram({ program, customers }) {
  const { config, settings, tiers, rewards, missions, customMissions, burnRate, referralConfig } = program;
  const mult = E.ENGAGEMENT_SCENARIOS[settings.scenario]?.multiplier ?? 1;
  const scored = E.computeCustomerScores(customers, settings.segmentationType, settings.caWeight);
  const assigned = E.assignTiers(scored, tiers, config.tierBasis, { earnRate: E.pointsModel(settings).earnRate });
  const tierStats = E.computeTierStats(assigned, tiers);
  const nonMembers = E.computeNonMemberStats(assigned);
  const totalCustomerRevenue = customers.reduce((s, c) => s + (c.total_ordered_TTC || 0), 0);
  const tierCosts = E.rewardCostByTier({ rewards, tiers, tierStats, settings });
  const referralEcon = E.computeReferralEconomics(referralConfig, settings.aov);
  const pointsEconomy = E.computePointsEconomy(tierStats, tiers, missions, customMissions, settings, burnRate, mult);
  const costPerPoint = E.realCostPerPoint(rewards, settings);
  return {
    program,
    earnRate: E.pointsModel(settings).earnRate,
    tierStats,
    nonMembers,
    missionsByTier: E.computeMissionPointsByTier(missions, customMissions, tiers, tierStats, settings, mult),
    purchasePoints: tiers.map((tier, i) => E.computePurchasePoints(tierStats[i], tier, settings)),
    tierCosts,
    tierFinancials: tiers.map((_, i) => E.computeTierFinancials(tierCosts[i], tierStats[i], settings.grossMargin)),
    referral: E.resolveReferral(referralConfig, settings.aov),
    referralEcon,
    scenarios: E.computeScenarioPnL({ rewards, tiers, tierStats, settings, referralEcon, totalCustomerRevenue, participationRate: settings.participationRate }),
    pointsEconomy,
    costPerPoint,
    provision: costPerPoint === null ? null : pointsEconomy.totalDormant * costPerPoint,
    checklist: E.buildChecklist(E.checklistSetup(program), [], 'fr'),
    setupSheet: E.buildSetupSheet({ ...program, clientName: 'Golden', author: 'golden', lang: 'fr', date: new Date('2026-12-01T00:00:00Z') }),
  };
}

// A v1 state (cashback era) migrated to the current format.
export function runMigration() {
  return E.migrateProgramState({
    settings: { aov: 70, grossMargin: 50, cashbackRate: 5, pointsPerEuro: 100 },
    tiers: [{ name: 'A', spendThreshold: 0 }, { name: 'B', spendThreshold: 400 }],
    missions: [{ id: 'm', points: 50 }, { id: 'purchase', isPurchaseMission: true }],
    rewards: [
      { id: 'r1', type: 'gift_voucher', pointsCost: 500, realCost: 5, assignedTiers: [true, true], utilizationByTier: [20, 30] },
      { id: 'r2', type: 'bonus_points', pointsBonus: 200, assignedTiers: [false, true] },
    ],
    burnRate: 30,
  });
}
