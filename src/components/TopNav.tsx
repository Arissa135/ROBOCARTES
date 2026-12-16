import React, { useEffect, useRef } from 'react';
import { CameraMode, GameStage, Tier } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface TopNavProps {
  studentName: string;
  studentClass: string;
  studentTier: Tier | '';
  stage: GameStage;
  audioOn: boolean;
  cameraMode: CameraMode;
  onToggleAudio: () => void;
  onChangeCameraMode: (mode: CameraMode) => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

const STAGE_STEP: Record<GameStage, number> = {
  login: 0,
  'gangsa-prep': 1,
  'perak-prep': 1,
  activity1: 2,
  play: 3,
  victory: 3,
};

export const TopNav: React.FC<TopNavProps> = ({
  studentName,
  studentClass,
  studentTier,
  stage,
  audioOn,
  cameraMode,
  onToggleAudio,
  onChangeCameraMode,
  onOpenHelp,
  onOpenSettings,
  onLogout,
}) => {
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const syncHeight = () => {
      const rect = el.getBoundingClientRect();
      document.documentElement.style.setProperty('--topnav-bottom', `${Math.ceil(rect.bottom)}px`);
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(el);
    window.addEventListener('resize', syncHeight);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncHeight);
    };
  }, [studentName, studentTier, stage]);

  const stepNum = STAGE_STEP[stage];
  const steps =
    studentTier === 'emas'
      ? [
          { num: 2, label: '1. Aktiviti 1' },
          { num: 3, label: '2. Larian Misi 3D' },
        ]
      : [
          { num: 1, label: studentTier === 'gangsa' ? '1. Video & Nota' : '1. Kad Imbasan' },
          { num: 2, label: '2. Aktiviti 1' },
          { num: 3, label: '3. Larian Misi 3D' },
        ];

  return (
    <header ref={headerRef} className="fixed top-0 left-0 right-0 z-30 pointer-events-none px-3 sm:px-4 pt-2.5">
      <div className="max-w-7xl mx-auto bg-white/95 border border-slate-200 rounded-2xl px-3 py-2 shadow-md flex flex-wrap items-center justify-between gap-2 pointer-events-auto">
        {/* Zone 1: Full Game Title Wordmark */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-sky-500 text-white font-display font-bold text-xs sm:text-sm flex items-center justify-center shadow-sm">
            3D
          </div>
          <span className="font-display font-bold text-[11px] sm:text-xs xl:text-sm text-slate-900 whitespace-nowrap">
            ROBOCARTES: MISI MEMBURU PERMATA
          </span>
        </div>

        {/* Zone 2: Read-Only Sequential Progress Indicator (no skipping / going backwards) */}
        {studentName && studentTier ? (
          <div
            aria-label="Urutan Kemajuan Murid"
            className="hidden lg:flex items-center gap-1.5 text-[11px] font-display font-bold text-slate-500 whitespace-nowrap"
          >
            <span className="text-slate-700 truncate max-w-[140px]">
              {studentName} ({studentClass})
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            {steps.map((s, idx) => {
              const active = stepNum === s.num;
              const passed = stepNum > s.num;
              return (
                <React.Fragment key={s.label}>
                  {idx > 0 && (
                    <span aria-hidden="true" className="text-slate-300">
                      ➔
                    </span>
                  )}
                  <span
                    className={
                      active
                        ? 'text-sky-700 underline underline-offset-4'
                        : passed
                        ? 'text-emerald-700'
                        : 'text-slate-400'
                    }
                  >
                    {passed ? `✓ ${s.label}` : s.label}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        ) : (
          <div className="hidden lg:flex items-center gap-2 text-xs font-medium text-slate-500 whitespace-nowrap">
            <span>Matematik Tingkatan 2</span>
            <span aria-hidden="true">·</span>
            <span>Bab 7 Koordinat (SK 7.1.1 hingga 7.1.4)</span>
          </div>
        )}

        {/* Zone 3: Functional Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {(stage === 'play' || stage === 'activity1') && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeCameraMode(cameraMode === 'follow' ? 'topdown' : 'follow');
              }}
              className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-sky-800 font-display font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
              title="Tukar sudut kamera 3D"
            >
              {cameraMode === 'follow' ? '📷 Kamera Ikut' : '📷 Kamera Atas'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenHelp();
            }}
            className="px-2 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-display font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
          >
            ❓ Cara Main
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            className="px-2 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-display font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
          >
            {audioOn ? '🔊 Muzik' : '🔇 Senyap'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSettings();
            }}
            className="px-2 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-display font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
          >
            ⚙️ Guru
          </button>

          {studentName && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onLogout();
              }}
              className="px-2 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 font-display font-semibold text-[11px] whitespace-nowrap transition-colors cursor-pointer"
            >
              Keluar
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
