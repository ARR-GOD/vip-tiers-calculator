import { useState } from 'react';
import { ArrowRight, SkipForward } from 'lucide-react';
import { INDUSTRIES, PRICE_RANGES, GOALS } from '@loyoly/program-engine';

export default function Step0_ProgramSetup({ lang, answers, onComplete, onSkip }) {
  const t = lang === 'fr';
  const [industry, setIndustry] = useState(answers?.industry || '');
  const [priceRange, setPriceRange] = useState(answers?.priceRange || '');
  const [goals, setGoals] = useState(answers?.goals || []);

  const toggleGoal = (id) => {
    setGoals(prev => prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]);
  };

  const canContinue = industry && priceRange;

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <div className="text-center">
        <div className="section-subheader">{t ? 'CONFIGURATION' : 'SETUP'}</div>
        <h2 className="text-[28px] font-bold text-[#52473C]">
          {t ? 'Configurez votre programme VIP' : 'Configure your VIP Program'}
        </h2>
        <p className="text-[15px] text-[#645648] mt-1.5">
          {t ? 'Ces réponses pré-rempliront les étapes suivantes. Vous pourrez tout modifier.' : 'These answers will pre-fill the next steps. You can change everything later.'}
        </p>
      </div>

      {/* Industry */}
      <div className="card">
        <div className="section-subheader">{t ? 'SECTEUR D\'ACTIVITÉ' : 'INDUSTRY'}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {INDUSTRIES.map(ind => (
            <button key={ind.id} onClick={() => setIndustry(ind.id)}
              className={`selection-card flex flex-col items-center gap-1.5 text-[13px] font-medium
                ${industry === ind.id ? 'selected' : ''}`}>
              <span>{t ? ind.nameFr : ind.nameEn}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="card">
        <div className="section-subheader">{t ? 'GAMME DE PRIX' : 'PRICE RANGE'}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PRICE_RANGES.map(pr => (
            <button key={pr.id} onClick={() => setPriceRange(pr.id)}
              className={`selection-card text-[13px] font-medium text-center
                ${priceRange === pr.id ? 'selected' : ''}`}>
              {t ? pr.labelFr : pr.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Goals */}
      <div className="card">
        <div className="section-subheader">
          {t ? 'OBJECTIFS' : 'GOALS'}
          <span className="text-[#8A7D6B] font-normal ml-1 text-[10px] normal-case tracking-normal">({t ? 'optionnel' : 'optional'})</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map(g => (
            <button key={g.id} onClick={() => toggleGoal(g.id)}
              className={`selection-card flex items-center gap-2 text-[13px] font-medium
                ${goals.includes(g.id) ? 'selected' : ''}`}>
              <span>{t ? g.labelFr : g.labelEn}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-2">
        <button onClick={onSkip} className="btn-ghost">
          <SkipForward size={14} />
          {t ? 'Passer' : 'Skip'}
        </button>
        <button onClick={() => onComplete({ industry, priceRange, goals })}
          disabled={!canContinue}
          className="btn-primary">
          {t ? 'Appliquer & continuer' : 'Apply & continue'}
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
