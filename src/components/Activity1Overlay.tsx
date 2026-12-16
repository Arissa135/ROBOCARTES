import React, { useEffect, useMemo, useState } from 'react';
import { ACTIVITY1_CHECKPOINTS } from '../data/curriculum';
import { BeaconSpec, CollectibleSpec, GridPoint, LiveTelemetry, Tier } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface Activity1OverlayProps {
  tier: Tier;
  telemetry: LiveTelemetry;
  visitedBeacons: string[];
  activeCheckpointId: string | null;
  warmupScore: number;
  onInitArena: (
    start: GridPoint,
    beacons: BeaconSpec[],
    collectibles: CollectibleSpec[],
    demoPair: { a: GridPoint; b: GridPoint; showTriangle: boolean }
  ) => void;
  onHighlightPair: (a: GridPoint, b: GridPoint, showTriangle: boolean) => void;
  onCheckpointSolved: (beaconId: string) => void;
  onDismissCheckpoint: () => void;
  onAutoPilotTo: (pt: GridPoint) => void;
  onVirtualInput: (x: number, y: number) => void;
  onJump: () => void;
  onDash: () => void;
  onSetActivityPaused: (paused: boolean) => void;
  onComplete: () => void;
}

const MATCH_PALETTE = [
  'bg-sky-100 border-sky-400 text-sky-900',
  'bg-purple-100 border-purple-400 text-purple-900',
  'bg-emerald-100 border-emerald-400 text-emerald-900',
];

function normalizeFill(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildRandomizedCheckpoints(tier: Tier, start: GridPoint): BeaconSpec[] {
  const templates = ACTIVITY1_CHECKPOINTS[tier];
  const placed: GridPoint[] = [];

  return templates.map((tpl, idx) => {
    let chosen: GridPoint | null = null;
    for (let attempt = 0; attempt < 160; attempt++) {
      const rx = Math.floor(Math.random() * 15) - 7; // -7..7
      const ry = Math.floor(Math.random() * 15) - 7;
      if (Math.hypot(rx - start.x, ry - start.y) < 2.4) continue;
      if (placed.some((p) => Math.hypot(rx - p.x, ry - p.y) < 2.8)) continue;
      chosen = { x: rx, y: ry };
      break;
    }
    if (!chosen) {
      chosen = { x: tpl.x, y: tpl.y };
    }
    placed.push(chosen);
    return {
      ...tpl,
      x: chosen.x,
      y: chosen.y,
      label: `Pos ${idx + 1} (${chosen.x}, ${chosen.y})`,
      demoFrom: start,
    };
  });
}

function buildRandomCollectibles(start: GridPoint, beacons: BeaconSpec[]): CollectibleSpec[] {
  const types: CollectibleSpec['type'][] = [
    'star',
    'ring',
    'star',
    'crystal',
    'star',
    'magnet',
    'star',
    'ring',
  ];
  const items: CollectibleSpec[] = [];
  for (let i = 0; i < types.length; i++) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const rx = Math.floor(Math.random() * 13) - 6;
      const ry = Math.floor(Math.random() * 13) - 6;
      if (Math.hypot(rx - start.x, ry - start.y) < 1.8) continue;
      if (beacons.some((b) => Math.hypot(rx - b.x, ry - b.y) < 1.5)) continue;
      if (items.some((c) => Math.hypot(rx - c.x, ry - c.y) < 1.6)) continue;
      items.push({ x: rx, y: ry, type: types[i] });
      break;
    }
  }
  return items;
}

export const Activity1Overlay: React.FC<Activity1OverlayProps> = ({
  tier,
  telemetry,
  visitedBeacons,
  activeCheckpointId,
  warmupScore,
  onInitArena,
  onHighlightPair,
  onCheckpointSolved,
  onDismissCheckpoint,
  onAutoPilotTo,
  onVirtualInput,
  onJump,
  onDash,
  onSetActivityPaused,
  onComplete,
}) => {
  const [introOpen, setIntroOpen] = useState(true);
  const [wrongOpts, setWrongOpts] = useState<string[]>([]);
  const [fillValue, setFillValue] = useState('');
  const [fillError, setFillError] = useState(false);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchLinks, setMatchLinks] = useState<Record<string, string>>({});
  const [matchError, setMatchError] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [shake, setShake] = useState(false);
  const [showDpad, setShowDpad] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const startPoint = useMemo<GridPoint>(() => ({ x: 0, y: 0 }), []);

  const checkpoints = useMemo(
    () => buildRandomizedCheckpoints(tier, startPoint),
    [tier, startPoint]
  );

  const collectibles = useMemo(
    () => buildRandomCollectibles(startPoint, checkpoints),
    [startPoint, checkpoints]
  );

  useEffect(() => {
    onSetActivityPaused(introOpen || Boolean(activeCheckpointId));
    return () => onSetActivityPaused(false);
  }, [introOpen, activeCheckpointId, onSetActivityPaused]);

  useEffect(() => {
    const first = checkpoints[0];
    onInitArena(startPoint, checkpoints, collectibles, {
      a: first.demoFrom,
      b: { x: first.x, y: first.y },
      showTriangle: first.showTriangle,
    });
  }, [startPoint, checkpoints, collectibles, onInitArena]);

  const activeCheckpoint = checkpoints.find((c) => c.id === activeCheckpointId) || null;

  const shuffledRightMatch = useMemo(() => {
    if (!activeCheckpoint?.matchPairs) return [];
    const copy = activeCheckpoint.matchPairs.map((p) => ({ id: p.id, text: p.right }));
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 5 + activeCheckpoint.id.charCodeAt(1)) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [activeCheckpoint]);

  useEffect(() => {
    setWrongOpts([]);
    setFillValue('');
    setFillError(false);
    setSelectedLeftId(null);
    setMatchLinks({});
    setMatchError(false);
    setShowHint(false);
    if (activeCheckpoint) {
      onHighlightPair(
        activeCheckpoint.demoFrom,
        { x: activeCheckpoint.x, y: activeCheckpoint.y },
        activeCheckpoint.showTriangle
      );
    }
  }, [activeCheckpointId, activeCheckpoint, onHighlightPair]);

  const allDone = checkpoints.every((c) => visitedBeacons.includes(c.id));
  const nextPendingPos = checkpoints.find((c) => !visitedBeacons.includes(c.id)) || checkpoints[0];

  const triggerWrongFeedback = () => {
    soundEngine.playWrong();
    setShake(true);
    window.setTimeout(() => setShake(false), 320);
  };

  const handleChoiceAnswer = (opt: string) => {
    if (!activeCheckpoint || wrongOpts.includes(opt)) return;
    if (opt === activeCheckpoint.correct) {
      soundEngine.playCongrats();
      onCheckpointSolved(activeCheckpoint.id);
    } else {
      triggerWrongFeedback();
      setWrongOpts((prev) => [...prev, opt]);
    }
  };

  const handleFillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCheckpoint || !activeCheckpoint.acceptedAnswers) return;
    const cleaned = normalizeFill(fillValue);
    if (!cleaned) {
      setFillError(true);
      triggerWrongFeedback();
      return;
    }
    const matched = activeCheckpoint.acceptedAnswers.some(
      (ans) => normalizeFill(ans) === cleaned
    );
    if (matched) {
      soundEngine.playCongrats();
      onCheckpointSolved(activeCheckpoint.id);
    } else {
      setFillError(true);
      triggerWrongFeedback();
    }
  };

  const handleMatchRightClick = (rightId: string) => {
    if (!selectedLeftId) return;
    soundEngine.playClick();
    setMatchError(false);
    setMatchLinks((prev) => {
      const next = { ...prev };
      // Unassign rightId from any previous left item so pairing stays 1-to-1
      for (const k of Object.keys(next)) {
        if (next[k] === rightId) delete next[k];
      }
      next[selectedLeftId] = rightId;
      return next;
    });
    setSelectedLeftId(null);
  };

  const handleCheckMatch = () => {
    if (!activeCheckpoint?.matchPairs) return;
    const pairs = activeCheckpoint.matchPairs;
    const allCorrect = pairs.every((p) => matchLinks[p.id] === p.id);
    if (allCorrect) {
      soundEngine.playCongrats();
      onCheckpointSolved(activeCheckpoint.id);
    } else {
      setMatchError(true);
      triggerWrongFeedback();
      // Keep correct pairs, clear wrong pairs so student can adjust easily
      setMatchLinks((prev) => {
        const cleaned: Record<string, string> = {};
        for (const p of pairs) {
          if (prev[p.id] === p.id) cleaned[p.id] = p.id;
        }
        return cleaned;
      });
    }
  };

  const kindLabel =
    activeCheckpoint?.kind === 'truefalse'
      ? '✓/✗ Soalan Fakta'
      : activeCheckpoint?.kind === 'fill'
      ? '✏️ Isi Tempat Kosong'
      : activeCheckpoint?.kind === 'match'
      ? '🔗 Suaikan Pasangan'
      : '🔘 Pilihan Jawapan';

  return (
    <>
      {/* TOP TELEMETRY & 10 POS NAVIGATOR (ANCHORED BELOW TOPNAV) */}
      <div
        className="fixed inset-x-0 z-20 px-3 sm:px-4 pointer-events-none"
        style={{ top: 'calc(var(--topnav-bottom, 64px) + 8px)' }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-start justify-between gap-2">
          <div className="bg-white/95 border border-slate-200 rounded-2xl px-3 py-1.5 shadow-md flex items-center gap-2.5 text-xs font-display font-bold pointer-events-auto">
            <span className="text-amber-600">⭐ Latihan: {warmupScore}</span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-700">
              Pos: {visitedBeacons.length}/{checkpoints.length}
            </span>
            <span className="text-slate-300">|</span>
            <span className="font-coord text-sky-700">
              ({telemetry.robotX}, {telemetry.robotY})
            </span>
          </div>

          <div className="bg-white/95 border border-slate-200 rounded-2xl px-2.5 py-1.5 shadow-md flex flex-wrap items-center justify-end gap-1 pointer-events-auto">
            {!allDone && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onHighlightPair(
                    nextPendingPos.demoFrom,
                    { x: nextPendingPos.x, y: nextPendingPos.y },
                    nextPendingPos.showTriangle
                  );
                  onAutoPilotTo({ x: nextPendingPos.x, y: nextPendingPos.y });
                }}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap mr-1"
              >
                📍 Pandu ke {nextPendingPos.label.split(' ')[0]} {nextPendingPos.label.split(' ')[1]}
              </button>
            )}
            {checkpoints.map((cp, idx) => {
              const done = visitedBeacons.includes(cp.id);
              return (
                <button
                  key={cp.id}
                  type="button"
                  title={cp.label}
                  onClick={() => {
                    soundEngine.playClick();
                    onHighlightPair(cp.demoFrom, { x: cp.x, y: cp.y }, cp.showTriangle);
                    onAutoPilotTo({ x: cp.x, y: cp.y });
                  }}
                  className={`w-7 h-7 rounded-lg text-[11px] font-coord font-bold border cursor-pointer transition-colors flex items-center justify-center ${
                    done
                      ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                      : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* OPTIONAL FLOATING D-PAD */}
      {showDpad && (
        <div className="fixed bottom-32 left-3 sm:left-4 z-20 pointer-events-auto">
          <div className="bg-white/92 border border-slate-200 rounded-2xl p-1.5 shadow-lg grid grid-cols-3 gap-1 w-28 h-28">
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualInput(0, 1)}
              onPointerUp={() => onVirtualInput(0, 0)}
              onPointerLeave={() => onVirtualInput(0, 0)}
              className="rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer"
            >
              ▲
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualInput(-1, 0)}
              onPointerUp={() => onVirtualInput(0, 0)}
              onPointerLeave={() => onVirtualInput(0, 0)}
              className="rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer"
            >
              ◀
            </button>
            <div className="rounded-lg bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-400">
              3D
            </div>
            <button
              type="button"
              onPointerDown={() => onVirtualInput(1, 0)}
              onPointerUp={() => onVirtualInput(0, 0)}
              onPointerLeave={() => onVirtualInput(0, 0)}
              className="rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer"
            >
              ▶
            </button>
            <div />
            <button
              type="button"
              onPointerDown={() => onVirtualInput(0, -1)}
              onPointerUp={() => onVirtualInput(0, 0)}
              onPointerLeave={() => onVirtualInput(0, 0)}
              className="rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold text-xs cursor-pointer"
            >
              ▼
            </button>
            <div />
          </div>
        </div>
      )}

      {/* UNIFIED BOTTOM INSTRUCTION STRIP + ACTION DOCK (NEVER OVERLAPS) */}
      <div className="fixed bottom-3 inset-x-0 z-20 px-3 pointer-events-none flex flex-col items-center gap-2">
        <div className="bg-slate-900/90 text-white rounded-xl px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold shadow-md text-center max-w-[94vw]">
          {allDone
            ? 'Hebat! Semua 10 Pos Ulang Kaji selesai. Klik "Mula Larian Misi 3D 🚀" di bawah!'
            : `Ulang Kaji 7.1.1–7.1.3: Gerak ke mana-mana Pos (1–10) atau klik nombor Pos di kanan atas untuk pandu automatik (${visitedBeacons.length}/10).`}
        </div>

        <div className="bg-white/95 border border-slate-200 rounded-2xl px-2.5 py-1.5 shadow-xl pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-[96vw]">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowDpad((v) => !v);
            }}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-display font-bold cursor-pointer whitespace-nowrap ${
              showDpad
                ? 'bg-sky-100 border-sky-300 text-sky-900'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            🎮 Pad Arah
          </button>

          <button
            type="button"
            onClick={onJump}
            className="px-3 py-1.5 rounded-xl btn-arcade-amber font-display font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            ⬆ Lompat (Space)
          </button>

          <button
            type="button"
            onClick={onDash}
            disabled={telemetry.dashCooldown > 0}
            className={`px-3 py-1.5 rounded-xl font-display font-bold text-xs whitespace-nowrap ${
              telemetry.dashCooldown > 0
                ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                : 'btn-arcade-sky cursor-pointer'
            }`}
          >
            {telemetry.dashCooldown > 0
              ? `⚡ Cas ${telemetry.dashCooldown.toFixed(1)}s`
              : '⚡ Pecut (Shift)'}
          </button>

          <button
            type="button"
            disabled={!allDone}
            onClick={() => {
              if (!allDone) return;
              soundEngine.playClick();
              onComplete();
            }}
            className={`px-3.5 py-1.5 rounded-xl font-display font-bold text-xs whitespace-nowrap ${
              allDone
                ? 'btn-arcade-mint cursor-pointer'
                : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          >
            {allDone
              ? 'Mula Larian Misi 3D 🚀'
              : `Selesaikan Pos (${visitedBeacons.length}/${checkpoints.length})`}
          </button>
        </div>
      </div>

      {/* INTRO POP-UP: CARA BERMAIN AKTIVITI 1 */}
      {introOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white border-2 border-amber-400 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl animate-pop space-y-4">
            <div className="text-center space-y-1 border-b border-slate-100 pb-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center text-2xl">
                📍
              </div>
              <p className="text-xs font-bold text-amber-700">
                Aktiviti 1 · Tahap {tier.charAt(0).toUpperCase() + tier.slice(1)} · Ulang Kaji 7.1.1–7.1.3
              </p>
              <h2 className="text-xl font-display font-bold text-slate-900">
                Cara Bermain Latihan 10 Pos 3D
              </h2>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-slate-700">
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 space-y-1">
                <div className="font-display font-bold text-sky-900">1. Teroka 10 Pos Rawak di Satah 3D</div>
                <p>
                  Gunakan kekunci <strong>W A S D / Anak Panah</strong>,{' '}
                  <strong>klik petak 3D</strong>, atau klik butang{' '}
                  <strong>Pandu ke Pos</strong> di kanan atas.
                </p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1">
                <div className="font-display font-bold text-amber-900">
                  2. Pelbagai Jenis Soalan Ulang Kaji (7.1.1–7.1.3)
                </div>
                <p>
                  Setiap Pos menguji ingatan dengan format berbeza:{' '}
                  <strong>Suaikan</strong>, <strong>Isi Tempat Kosong</strong>,{' '}
                  <strong>Fakta Betul/Salah</strong> &amp; <strong>Pilihan Jawapan</strong>!
                </p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 space-y-1">
                <div className="font-display font-bold text-emerald-900">
                  3. Lengkapkan 10 Pos untuk Larian Misi 3D
                </div>
                <p>
                  Kutip bintang sambil aktifkan kesemua <strong>10 Pos</strong> bagi membuka mod
                  larian 3D!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setIntroOpen(false);
              }}
              className="w-full py-3 rounded-2xl btn-arcade-mint font-display font-bold text-sm cursor-pointer"
            >
              Saya Bersedia! Mula Aktiviti 1 🚀
            </button>
          </div>
        </div>
      )}

      {/* MULTI-FORMAT POS RECAP POPUP */}
      {!introOpen && activeCheckpoint && (
        <div className="fixed inset-0 z-30 bg-slate-900/40 flex items-center justify-center p-4 pointer-events-auto">
          <div
            className={`bg-white border-2 border-amber-400 rounded-3xl max-w-lg w-full p-5 shadow-2xl animate-pop space-y-3.5 max-h-[88vh] overflow-y-auto ${
              shake ? 'animate-shake' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-lg">
                    {activeCheckpoint.label}
                  </span>
                  <span className="text-[11px] font-bold text-sky-800 bg-sky-100 border border-sky-200 px-2 py-0.5 rounded-lg">
                    {activeCheckpoint.standard}
                  </span>
                  <span className="text-[11px] font-bold text-purple-800 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded-lg">
                    {kindLabel}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-slate-900">
                  Ulang Kaji &amp; Aktifkan Pos (+30 Mata)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onDismissCheckpoint();
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-bold text-xs whitespace-nowrap cursor-pointer"
              >
                ⬅ Kembali
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-800 font-semibold leading-relaxed">
              {activeCheckpoint.prompt}
            </p>

            {/* FORMAT 1: TRUE / FALSE */}
            {activeCheckpoint.kind === 'truefalse' && activeCheckpoint.options && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                {activeCheckpoint.options.map((opt) => {
                  const isWrong = wrongOpts.includes(opt);
                  const isBetul = opt === 'Betul';
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isWrong}
                      onClick={() => handleChoiceAnswer(opt)}
                      className={`p-3.5 rounded-2xl border-2 font-display font-bold text-sm transition-colors cursor-pointer ${
                        isWrong
                          ? 'bg-rose-100 border-rose-300 text-rose-800 line-through opacity-65 cursor-not-allowed'
                          : isBetul
                          ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900'
                          : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-900'
                      }`}
                    >
                      {isBetul ? '✓ Betul' : '✗ Salah'}
                    </button>
                  );
                })}
              </div>
            )}

            {/* FORMAT 2: MCQ */}
            {activeCheckpoint.kind === 'mcq' && activeCheckpoint.options && (
              <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                {activeCheckpoint.options.map((opt) => {
                  const isWrong = wrongOpts.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isWrong}
                      onClick={() => handleChoiceAnswer(opt)}
                      className={`p-3 rounded-2xl border-2 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer text-left ${
                        isWrong
                          ? 'bg-rose-100 border-rose-300 text-rose-800 line-through opacity-65 cursor-not-allowed'
                          : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-slate-800'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            )}

            {/* FORMAT 3: FILL IN THE BLANK */}
            {activeCheckpoint.kind === 'fill' && (
              <form onSubmit={handleFillSubmit} className="space-y-3 pt-1">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs sm:text-sm text-slate-800 font-semibold leading-loose">
                  <span>{activeCheckpoint.blankPrefix}</span>
                  <input
                    type="text"
                    autoFocus
                    value={fillValue}
                    onChange={(e) => {
                      setFillValue(e.target.value);
                      setFillError(false);
                    }}
                    placeholder={activeCheckpoint.blankPlaceholder || '...'}
                    className="inline-block w-28 sm:w-32 mx-1 px-2.5 py-1 rounded-xl border-2 border-sky-400 bg-white text-sky-900 font-coord font-bold text-center outline-none focus:border-sky-600"
                  />
                  <span>{activeCheckpoint.blankSuffix}</span>
                </div>
                {fillError && (
                  <p className="text-xs font-bold text-rose-700 text-center">
                    Jawapan belum tepat. Semak petunjuk dan cuba lagi!
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-2xl btn-arcade-mint font-display font-bold text-sm cursor-pointer"
                >
                  Semak Jawapan ✓
                </button>
              </form>
            )}

            {/* FORMAT 4: MATCHING PAIRS */}
            {activeCheckpoint.kind === 'match' && activeCheckpoint.matchPairs && (
              <div className="space-y-3 pt-1">
                <p className="text-[11px] font-semibold text-slate-500">
                  Cara jawab: Klik satu item di <strong>Kiri</strong>, kemudian klik pasangannya di{' '}
                  <strong>Kanan</strong>.
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {/* Left Column */}
                  <div className="space-y-2">
                    {activeCheckpoint.matchPairs.map((pair, pIdx) => {
                      const isSelected = selectedLeftId === pair.id;
                      const linkedRightId = matchLinks[pair.id];
                      const palette = MATCH_PALETTE[pIdx % MATCH_PALETTE.length];
                      return (
                        <button
                          key={pair.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setMatchError(false);
                            if (linkedRightId && !isSelected) {
                              setMatchLinks((prev) => {
                                const next = { ...prev };
                                delete next[pair.id];
                                return next;
                              });
                            }
                            setSelectedLeftId(isSelected ? null : pair.id);
                          }}
                          className={`w-full p-2.5 rounded-xl border-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-amber-100 border-amber-500 text-amber-950 ring-2 ring-amber-300'
                              : linkedRightId
                              ? palette
                              : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <span className="inline-block mr-1.5 font-coord text-[11px] opacity-75">
                            [{pIdx + 1}]
                          </span>
                          {pair.left}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Column */}
                  <div className="space-y-2">
                    {shuffledRightMatch.map((item) => {
                      const linkedLeftIdx = activeCheckpoint.matchPairs!.findIndex(
                        (p) => matchLinks[p.id] === item.id
                      );
                      const isPaired = linkedLeftIdx >= 0;
                      const palette = isPaired
                        ? MATCH_PALETTE[linkedLeftIdx % MATCH_PALETTE.length]
                        : '';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleMatchRightClick(item.id)}
                          className={`w-full p-2.5 rounded-xl border-2 text-left text-xs font-bold transition-colors cursor-pointer ${
                            isPaired
                              ? palette
                              : selectedLeftId
                              ? 'bg-sky-50 hover:bg-sky-100 border-sky-300 text-slate-800'
                              : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}
                        >
                          {isPaired && (
                            <span className="inline-block mr-1.5 font-coord text-[11px]">
                              [{linkedLeftIdx + 1}]
                            </span>
                          )}
                          {item.text}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {matchError && (
                  <p className="text-xs font-bold text-rose-700 text-center">
                    Ada padanan yang belum tepat — padanan salah telah dikosongkan untuk dicuba semula!
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    Object.keys(matchLinks).length < activeCheckpoint.matchPairs.length
                  }
                  onClick={handleCheckMatch}
                  className={`w-full py-2.5 rounded-2xl font-display font-bold text-sm ${
                    Object.keys(matchLinks).length < activeCheckpoint.matchPairs.length
                      ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                      : 'btn-arcade-mint cursor-pointer'
                  }`}
                >
                  Semak Padanan ({Object.keys(matchLinks).length}/{activeCheckpoint.matchPairs.length})
                </button>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playHint();
                  setShowHint((h) => !h);
                }}
                className="text-xs font-bold text-amber-700 underline cursor-pointer"
              >
                {showHint ? 'Tutup Petunjuk' : 'Perlukan Petunjuk? 💡'}
              </button>
            </div>

            {showHint && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                {activeCheckpoint.hint}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
