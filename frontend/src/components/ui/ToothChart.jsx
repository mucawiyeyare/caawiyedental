import React, { useState, useEffect } from 'react';
import { X, Check, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Anatomical 32 Permanent Teeth Mapping across International & USA standards:
 * - Universal Numbering System (1 to 32) - USA Standard
 * - FDI World Dental Federation (11-48) - International Two-Digit Standard
 * - Palmer Notation (1 to 8 per quadrant)
 */
export const QUADRANT_TEETH = {
  // Upper Right (Maxillary Right) - Patient Right (Viewer Left): 3rd molar -> central incisor
  upperRight: [
    { fdi: '18', universal: '1',  palmer: '8', name: 'Upper Right 3rd Molar (Wisdom)', quad: 'UR' },
    { fdi: '17', universal: '2',  palmer: '7', name: 'Upper Right 2nd Molar', quad: 'UR' },
    { fdi: '16', universal: '3',  palmer: '6', name: 'Upper Right 1st Molar', quad: 'UR' },
    { fdi: '15', universal: '4',  palmer: '5', name: 'Upper Right 2nd Premolar', quad: 'UR' },
    { fdi: '14', universal: '5',  palmer: '4', name: 'Upper Right 1st Premolar', quad: 'UR' },
    { fdi: '13', universal: '6',  palmer: '3', name: 'Upper Right Canine', quad: 'UR' },
    { fdi: '12', universal: '7',  palmer: '2', name: 'Upper Right Lateral Incisor', quad: 'UR' },
    { fdi: '11', universal: '8',  palmer: '1', name: 'Upper Right Central Incisor', quad: 'UR' }
  ],
  // Upper Left (Maxillary Left) - Patient Left (Viewer Right): central incisor -> 3rd molar
  upperLeft: [
    { fdi: '21', universal: '9',  palmer: '1', name: 'Upper Left Central Incisor', quad: 'UL' },
    { fdi: '22', universal: '10', palmer: '2', name: 'Upper Left Lateral Incisor', quad: 'UL' },
    { fdi: '23', universal: '11', palmer: '3', name: 'Upper Left Canine', quad: 'UL' },
    { fdi: '24', universal: '12', palmer: '4', name: 'Upper Left 1st Premolar', quad: 'UL' },
    { fdi: '25', universal: '13', palmer: '5', name: 'Upper Left 2nd Premolar', quad: 'UL' },
    { fdi: '26', universal: '14', palmer: '6', name: 'Upper Left 1st Molar', quad: 'UL' },
    { fdi: '27', universal: '15', palmer: '7', name: 'Upper Left 2nd Molar', quad: 'UL' },
    { fdi: '28', universal: '16', palmer: '8', name: 'Upper Left 3rd Molar (Wisdom)', quad: 'UL' }
  ],
  // Lower Right (Mandibular Right) - Patient Right (Viewer Left): 3rd molar -> central incisor
  lowerRight: [
    { fdi: '48', universal: '32', palmer: '8', name: 'Lower Right 3rd Molar (Wisdom)', quad: 'LR' },
    { fdi: '47', universal: '31', palmer: '7', name: 'Lower Right 2nd Molar', quad: 'LR' },
    { fdi: '46', universal: '30', palmer: '6', name: 'Lower Right 1st Molar', quad: 'LR' },
    { fdi: '45', universal: '29', palmer: '5', name: 'Lower Right 2nd Premolar', quad: 'LR' },
    { fdi: '44', universal: '28', palmer: '4', name: 'Lower Right 1st Premolar', quad: 'LR' },
    { fdi: '43', universal: '27', palmer: '3', name: 'Lower Right Canine', quad: 'LR' },
    { fdi: '42', universal: '26', palmer: '2', name: 'Lower Right Lateral Incisor', quad: 'LR' },
    { fdi: '41', universal: '25', palmer: '1', name: 'Lower Right Central Incisor', quad: 'LR' }
  ],
  // Lower Left (Mandibular Left) - Patient Left (Viewer Right): central incisor -> 3rd molar
  lowerLeft: [
    { fdi: '31', universal: '24', palmer: '1', name: 'Lower Left Central Incisor', quad: 'LL' },
    { fdi: '32', universal: '23', palmer: '2', name: 'Lower Left Lateral Incisor', quad: 'LL' },
    { fdi: '33', universal: '22', palmer: '3', name: 'Lower Left Canine', quad: 'LL' },
    { fdi: '34', universal: '21', palmer: '4', name: 'Lower Left 1st Premolar', quad: 'LL' },
    { fdi: '35', universal: '20', palmer: '5', name: 'Lower Left 2nd Premolar', quad: 'LL' },
    { fdi: '36', universal: '19', palmer: '6', name: 'Lower Left 1st Molar', quad: 'LL' },
    { fdi: '37', universal: '18', palmer: '7', name: 'Lower Left 2nd Molar', quad: 'LL' },
    { fdi: '38', universal: '17', palmer: '8', name: 'Lower Left 3rd Molar (Wisdom)', quad: 'LL' }
  ]
};

const ALL_TEETH = [
  ...QUADRANT_TEETH.upperRight,
  ...QUADRANT_TEETH.upperLeft,
  ...QUADRANT_TEETH.lowerRight,
  ...QUADRANT_TEETH.lowerLeft
];

const ToothChart = ({ selectedTooth = '', onSelectTooth, initialSystem = null }) => {
  const { tenant, user } = useAuth();

  // Determine clinic default standard
  const clinicDefaultStandard = (() => {
    const raw = initialSystem || tenant?.tooth_numbering_system || user?.tenant?.tooth_numbering_system || '';
    if (raw.toLowerCase().includes('universal')) return 'universal';
    if (raw.toLowerCase().includes('palmer')) return 'palmer';
    return 'fdi';
  })();

  const [activeSystem, setActiveSystem] = useState(clinicDefaultStandard);

  useEffect(() => {
    if (initialSystem) {
      if (initialSystem.toLowerCase().includes('universal')) setActiveSystem('universal');
      else if (initialSystem.toLowerCase().includes('palmer')) setActiveSystem('palmer');
      else setActiveSystem('fdi');
    } else if (tenant?.tooth_numbering_system) {
      const raw = tenant.tooth_numbering_system.toLowerCase();
      if (raw.includes('universal')) setActiveSystem('universal');
      else if (raw.includes('palmer')) setActiveSystem('palmer');
      else setActiveSystem('fdi');
    }
  }, [initialSystem, tenant?.tooth_numbering_system]);

  // Parse current selection
  const parseSelection = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map(String);
    if (typeof val === 'string') {
      return val.split(',').map(s => s.trim().replace(/^#/, '')).filter(Boolean);
    }
    return [];
  };

  const selectedList = parseSelection(selectedTooth);

  // Check if a tooth is selected (matches either Universal, FDI, or Palmer)
  const isToothSelected = (toothObj) => {
    if (selectedList.includes('Full Mouth')) return true;
    if (selectedList.includes('Upper Arch') && (toothObj.quad === 'UR' || toothObj.quad === 'UL')) return true;
    if (selectedList.includes('Lower Arch') && (toothObj.quad === 'LR' || toothObj.quad === 'LL')) return true;

    return (
      selectedList.includes(toothObj.universal) ||
      selectedList.includes(toothObj.fdi) ||
      selectedList.includes(`${toothObj.quad}${toothObj.palmer}`) ||
      selectedList.includes(toothObj.palmer)
    );
  };

  // Get primary label for the active system
  const getToothLabel = (toothObj, system = activeSystem) => {
    if (system === 'universal') return `#${toothObj.universal}`;
    if (system === 'palmer') return `${toothObj.quad}${toothObj.palmer}`;
    return toothObj.fdi;
  };

  const toggleTooth = (toothObj) => {
    // Unpack presets if one was active
    let currentTeeth = [];
    if (selectedList.includes('Full Mouth')) {
      currentTeeth = ALL_TEETH.map(t => getToothLabel(t, activeSystem));
    } else if (selectedList.includes('Upper Arch')) {
      currentTeeth = [...QUADRANT_TEETH.upperRight, ...QUADRANT_TEETH.upperLeft].map(t => getToothLabel(t, activeSystem));
    } else if (selectedList.includes('Lower Arch')) {
      currentTeeth = [...QUADRANT_TEETH.lowerRight, ...QUADRANT_TEETH.lowerLeft].map(t => getToothLabel(t, activeSystem));
    } else {
      // Map currently selected tokens to active system labels
      currentTeeth = ALL_TEETH
        .filter(t => isToothSelected(t))
        .map(t => getToothLabel(t, activeSystem));
    }

    const targetLabel = getToothLabel(toothObj, activeSystem);
    const exists = isToothSelected(toothObj);

    let updated = [];
    if (exists) {
      updated = currentTeeth.filter(lbl => lbl !== targetLabel);
    } else {
      updated = [...currentTeeth, targetLabel];
    }

    // Sort naturally
    updated.sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    onSelectTooth(updated.join(', '));
  };

  const setPreset = (preset) => {
    if (selectedTooth === preset) {
      onSelectTooth('');
    } else {
      onSelectTooth(preset);
    }
  };

  const clearSelection = () => {
    onSelectTooth('');
  };

  const renderToothButton = (toothObj) => {
    const isSelected = isToothSelected(toothObj);
    const primaryLabel = getToothLabel(toothObj, activeSystem);
    const secondaryLabel = activeSystem === 'universal'
      ? `FDI ${toothObj.fdi}`
      : activeSystem === 'fdi'
      ? `#${toothObj.universal}`
      : `FDI ${toothObj.fdi}`;

    return (
      <button
        key={toothObj.fdi}
        type="button"
        onClick={() => toggleTooth(toothObj)}
        className={`w-9 sm:w-10 h-12 flex flex-col items-center justify-between p-1 rounded-xl text-xs font-bold transition-all border shadow-2xs cursor-pointer select-none ${
          isSelected
            ? 'bg-blue-600 text-white border-blue-700 ring-2 ring-blue-300 ring-offset-1 scale-105 z-10'
            : 'bg-white text-slate-800 border-slate-200 hover:bg-blue-50 hover:border-blue-300 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100 dark:hover:bg-slate-800'
        }`}
        title={`${toothObj.name} • Universal: #${toothObj.universal} • FDI: ${toothObj.fdi} • Palmer: ${toothObj.quad}${toothObj.palmer}`}
      >
        <span className="text-[11px] font-mono font-bold leading-none">{primaryLabel}</span>
        <div
          className={`w-3.5 h-3.5 rounded-xs border transition-colors ${
            isSelected ? 'bg-white/40 border-white' : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700'
          }`}
        />
        <span
          className={`text-[8.5px] font-mono leading-none ${
            isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {secondaryLabel}
        </span>
      </button>
    );
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
      
      {/* ── Top Bar: Dynamic Standard Selector + Presets ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
        
        {/* Dynamic Standard Switcher */}
        <div className="flex items-center gap-1.5 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2">Standard:</span>
          
          <button
            type="button"
            onClick={() => setActiveSystem('universal')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSystem === 'universal'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Universal (1–32)
          </button>

          <button
            type="button"
            onClick={() => setActiveSystem('fdi')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSystem === 'fdi'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            FDI (11–48)
          </button>

          <button
            type="button"
            onClick={() => setActiveSystem('palmer')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeSystem === 'palmer'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Palmer
          </button>
        </div>

        {/* Action Presets */}
        <div className="flex items-center flex-wrap gap-1.5">
          {['Upper Arch', 'Lower Arch', 'Full Mouth'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setPreset(option)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                selectedTooth === option
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {option}
            </button>
          ))}

          {selectedList.length > 0 && (
            <button
              type="button"
              onClick={clearSelection}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-900 transition cursor-pointer"
            >
              Clear Selection
            </button>
          )}
        </div>

      </div>

      {/* ── Maxillary / Upper Arch ── */}
      <div>
        <div className="text-[10px] font-bold text-center text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1.5">
          Upper Arch (Maxilla) • {activeSystem === 'universal' ? 'Teeth 1–8 (Right) & 9–16 (Left)' : 'Q1 (Right) & Q2 (Left)'}
        </div>
        <div className="flex justify-center items-center gap-1 sm:gap-2">
          {/* Upper Right Quadrant */}
          <div className="flex gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-2xs">
            {QUADRANT_TEETH.upperRight.map(renderToothButton)}
          </div>
          <div className="h-10 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
          {/* Upper Left Quadrant */}
          <div className="flex gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-2xs">
            {QUADRANT_TEETH.upperLeft.map(renderToothButton)}
          </div>
        </div>
      </div>

      {/* ── Mandibular / Lower Arch ── */}
      <div>
        <div className="flex justify-center items-center gap-1 sm:gap-2">
          {/* Lower Right Quadrant */}
          <div className="flex gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-2xs">
            {QUADRANT_TEETH.lowerRight.map(renderToothButton)}
          </div>
          <div className="h-10 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
          {/* Lower Left Quadrant */}
          <div className="flex gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-100 dark:border-slate-800 shadow-2xs">
            {QUADRANT_TEETH.lowerLeft.map(renderToothButton)}
          </div>
        </div>
        <div className="text-[10px] font-bold text-center text-slate-400 dark:text-slate-500 uppercase tracking-widest mt-1.5">
          Lower Arch (Mandible) • {activeSystem === 'universal' ? 'Teeth 32–25 (Right) & 24–17 (Left)' : 'Q4 (Right) & Q3 (Left)'}
        </div>
      </div>

      {/* ── Selected Teeth Summary Pill Area ── */}
      {selectedList.length > 0 ? (
        <div className="p-2.5 bg-blue-50/80 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-900/60 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-blue-900 dark:text-blue-200">
              Selected Target Teeth ({selectedList.length}):
            </span>
            <span className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">Click any tooth to remove</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedList.map((token) => {
              const matched = ALL_TEETH.find(
                (t) =>
                  t.universal === token ||
                  t.fdi === token ||
                  `${t.quad}${t.palmer}` === token ||
                  t.palmer === token
              );
              const displayName = matched
                ? activeSystem === 'universal'
                  ? `Tooth #${matched.universal} (FDI ${matched.fdi})`
                  : activeSystem === 'fdi'
                  ? `Tooth ${matched.fdi} (#${matched.universal})`
                  : `Tooth ${matched.quad}${matched.palmer}`
                : token;

              return (
                <span
                  key={token}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-lg text-xs font-mono font-bold shadow-2xs"
                >
                  <span>{displayName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (matched) toggleTooth(matched);
                      else {
                        const next = selectedList.filter((s) => s !== token).join(', ');
                        onSelectTooth(next);
                      }
                    }}
                    className="text-slate-400 hover:text-rose-600 transition"
                    title="Remove tooth"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center text-xs text-slate-400 dark:text-slate-500 py-1.5 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          No tooth selected. Click one or more target teeth above to assign procedures (e.g. #14, #19, or choose Arch / Full Mouth).
        </div>
      )}

    </div>
  );
};

export default ToothChart;
