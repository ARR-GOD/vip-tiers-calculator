// Smoke test: the 9 wizard steps render with the shared engine, for every
// golden program (server-side render, no browser, no sign-in needed).
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { goldenPrograms, runProgram } from './harness';
import { formatCurrency } from '@loyoly/program-engine';

vi.mock('../lib/supabase', () => ({ supabase: {}, getAnonSupabase: () => ({}), isTeamUser: () => true }));

import Step0_ProgramSetup from '../components/Step0_ProgramSetup';
import StepData_Import from '../components/StepData_Import';
import Step1_DataSettings from '../components/Step1_DataSettings';
import Step2_Missions from '../components/Step2_Missions';
import StepReferral from '../components/StepReferral';
import Step3_Rewards from '../components/Step3_Rewards';
import Step4_TierBuilder from '../components/Step4_TierBuilder';
import Step5_Dashboard from '../components/Step5_Dashboard';
import StepChecklist from '../components/StepChecklist';

const noop = () => {};

describe('the 9 steps render with @loyoly/program-engine', () => {
  for (const g of goldenPrograms()) {
    it(g.name, () => {
      const { config, settings, tiers, rewards, missions, customMissions, burnRate, referralConfig, onboardingAnswers } = g.program;
      const customers = g.customers;
      const lang = 'fr';
      const common = { lang, onPrev: noop, onNext: noop };
      const steps = [
        <Step0_ProgramSetup lang={lang} answers={onboardingAnswers} onComplete={noop} onSkip={noop} />,
        <StepData_Import {...common} customers={customers} setCustomers={noop} brandAnalysis={null} config={config} settings={settings} />,
        <Step1_DataSettings {...common} config={config} setConfig={noop} customers={customers} settings={settings} setSettings={noop} brandAnalysis={null} onboardingAnswers={onboardingAnswers} />,
        <Step2_Missions {...common} missions={missions} setMissions={noop} customMissions={customMissions} setCustomMissions={noop} tiers={tiers} customers={customers} settings={settings} setSettings={noop} config={config} />,
        <StepReferral referralConfig={referralConfig} setReferralConfig={noop} lang={lang} aov={settings.aov} customers={customers} industry={onboardingAnswers?.industry} />,
        <Step3_Rewards {...common} rewards={rewards} setRewards={noop} tiers={tiers} settings={settings} burnRate={burnRate} setBurnRate={noop} />,
        <Step4_TierBuilder {...common} tiers={tiers} setTiers={noop} rewards={rewards} setRewards={noop} customers={customers} settings={settings} config={config} />,
        <Step5_Dashboard {...common} tiers={tiers} customers={customers} settings={settings} setSettings={noop} config={config} missions={missions} customMissions={customMissions} rewards={rewards} burnRate={burnRate} referralConfig={referralConfig} clientName="Golden" author="golden" />,
        <StepChecklist lang={lang} programId={null} config={config} referralConfig={referralConfig} author="golden" agencyMode={false} onGoToSetup={noop} onPrev={noop} />,
      ];
      const html = steps.map(el => renderToString(el));
      html.forEach((h, i) => expect(h.length, `step ${i}`).toBeGreaterThan(200));

      // The Dashboard shows the pinned net profit of the active scenario.
      const golden = runProgram(g);
      const active = golden.scenarios.find(s => s.key === (settings.scenario || 'medium'));
      expect(html[7]).toContain(formatCurrency(active.netProfit));
      // The Tiers step shows every tier name.
      tiers.forEach(t => expect(html[6]).toContain(t.name));
    });
  }
});
