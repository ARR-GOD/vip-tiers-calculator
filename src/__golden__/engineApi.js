// Everything the golden test exercises, from one place: the shared engine
// (@loyoly/program-engine) as Loyoly Setup now uses it, plus the app's demo
// customers. The scenario P&L is the engine's computeScenarioPnL, which the
// Dashboard step now calls.
export * from '@loyoly/program-engine';
export { parseSampleData } from '../data/sampleData';
