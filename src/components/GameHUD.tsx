import React, { useEffect, useMemo, useState } from 'react';
import { LiveTelemetry, QuestionItem, Tier } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface GameHUDProps {
  tier: Tier;
  question: QuestionItem;
  questionIndex: number;
  totalQuestions: number;
  score: number;
  combo: number;
  lives: number;
  totalPickedCount: number;
  crystalsPickedCount: number;
  telemetry: LiveTelemetry;
  gemReachedSignal: number;
  sheetSyncedNotice: string;
  onMoveLane: (dir: -1 | 1) => void;
  onJump: () => void;
  onSlide: () => void;
  onDash: () => void;
  onSetRunnerPaused: (paused: boolean) => void;
  onAnswerCorrect: (bonusPoints: number) => void;
  onAnswerWrong: () => void;
  onReviveLives: () => void;
  onNextMission: () => void;
  onRestartTier: () => void;
  onLogout: () => void;
  isVictory: boolean;
  correctCount: number;
  runSessionId: number;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  tier,
  question,
  questionIndex,
  totalQuestions,
  score,
  combo,
  lives,
  totalPickedCount,
  crystalsPickedCount,
  telemetry,
  gemReachedSignal,
  sheetSyncedNotice,
  onMoveLane,
  onJump,
  onSlide,
  onDash,
  onSetRunnerPaused,
  onAnswerCorrect,
  onAnswerWrong,
  onReviveLives,
  onNextMission,
  onRestartTier,
  onLogout,
  isVictory,
  correctCount,
  runSessionId,
}) => {
  const [runnerIntroOpen, setRunnerIntroOpen] = useState(true);
  const [bottomDockOpen, setBottomDockOpen] = useState(true);
  const [questionPopupOpen, setQuestionPopupOpen] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [wrongOptions, setWrongOptions] = useState<string[]>([]);
  const [lastSelected, setLastSelected] = useState('');
  const [shakePanel, setShakePanel] = useState(false);
  const [bonusTimer, setBonusTimer] = useState(15);
  const [solvedBanner, setSolvedBanner] = useState<{
    points: number;
    explanation: string;
  } | null>(null);

  const shuffledOptions = useMemo(() => {
    const copy = [...question.options];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 7 + questionIndex * 3 + tier.length) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [question, questionIndex, tier]);

  // Show Intro modal whenever a new runner session starts
  useEffect(() => {
    setRunnerIntroOpen(true);
  }, [runSessionId]);

  // Reset per-question state when advancing to next checkpoint
  useEffect(() => {
    setShowHint(false);
    setWrongOptions([]);
    setLastSelected('');
    setQuestionPopupOpen(false);
    setBonusTimer(15);
  }, [questionIndex, tier]);

  // Pause 3D runner during Intro modal, Checkpoint Question modal, lives == 0, or victory
  useEffect(() => {
    if (runnerIntroOpen || isVictory || lives <= 0 || questionPopupOpen) {
      onSetRunnerPaused(true);
    } else {
      onSetRunnerPaused(false);
    }
  }, [runnerIntroOpen, isVictory, lives, questionPopupOpen, onSetRunnerPaused]);

  // Open centered Question Modal automatically when RoboCartes hits a Checkpoint Arch
  useEffect(() => {
    if (gemReachedSignal > 0 && !isVictory) {
      setQuestionPopupOpen(true);
      setBonusTimer(15);
    }
  }, [gemReachedSignal, isVictory]);

  // Fast-answer bonus countdown while paused at checkpoint
  useEffect(() => {
    if (!questionPopupOpen || isVictory) return;
    const id = window.setInterval(() => {
      setBonusTimer((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [questionPopupOpen, isVictory]);

  const handleOptionClick = (opt: string) => {
    if (wrongOptions.includes(opt) || !questionPopupOpen) return;
    setLastSelected(opt);

    if (opt === question.correct) {
      const speedBonus = bonusTimer > 0 ? 35 : 0;
      const comboBonus = combo + 1 >= 2 ? 25 : 0;
      const totalEarned = 100 + speedBonus + comboBonus;

      setQuestionPopupOpen(false);
      soundEngine.playCongrats();

      if (lives <= 0) {
        onReviveLives();
      }
      onAnswerCorrect(totalEarned);

      setSolvedBanner({
        points: totalEarned,
        explanation: question.explanation,
      });
      window.setTimeout(() => {
        setSolvedBanner(null);
      }, 2800);

      onNextMission();
    } else {
      soundEngine.playWrong();
      setWrongOptions((prev) => [...prev, opt]);
      setShakePanel(true);
      setTimeout(() => setShakePanel(false), 320);
      onAnswerWrong();
    }
  };

  // Number keys 1-4 quick-answer when centered Checkpoint Question Modal is open
  useEffect(() => {
    if (!questionPopupOpen || isVictory) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        const idx = Number(e.key) - 1;
        const opt = shuffledOptions[idx];
        if (opt && !wrongOptions.includes(opt)) {
          e.preventDefault();
          handleOptionClick(opt);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (isVictory) {
    const tierLabel = tier.charAt(0).toUpperCase() + tier.slice(1);
    const badges: string[] = [];
    if (correctCount >= 8) badges.push('🏅 Pakar Koordinat');
    if (crystalsPickedCount >= 3) badges.push('💠 Pemburu Kristal');
    if (totalPickedCount >= 20) badges.push('⭐ Pelari Terunggul');
    if (lives === 3) badges.push('🛡️ Kebal Halangan');

    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white/95 border border-emerald-300 rounded-3xl max-w-md w-full p-6 text-center shadow-2xl pointer-events-auto animate-pop space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-3xl">
            🏆
          </div>
          <div>
            <p className="text-xs font-bold text-emerald-700">
              ROBOCARTES: MISI MEMBURU PERMATA · Tahap {tierLabel}
            </p>
            <h2 className="text-2xl font-display font-bold text-slate-900 mt-1">
              Semua 10 Checkpoint Selesai!
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 border border-slate-200 rounded-2xl p-3">
            <div>
              <div className="text-[11px] text-slate-500 font-semibold">Soalan Betul</div>
              <div className="font-display font-bold text-base text-slate-900">
                {correctCount}/{totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-semibold">Jarak Larian</div>
              <div className="font-display font-bold text-base text-sky-700">
                {telemetry.runnerDistance}m
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 font-semibold">Skor Akhir</div>
              <div className="font-display font-bold text-base text-amber-600">{score}</div>
            </div>
          </div>

          {badges.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {badges.map((b) => (
                <span
                  key={b}
                  className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold"
                >
                  {b}
                </span>
              ))}
            </div>
          )}

          {sheetSyncedNotice && (
            <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
              {sheetSyncedNotice}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onRestartTier();
              }}
              className="py-3 rounded-2xl btn-arcade-amber font-display font-bold text-sm cursor-pointer"
            >
              Main Semula Tahap {tierLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onLogout();
              }}
              className="py-3 rounded-2xl btn-arcade-sky font-display font-bold text-sm cursor-pointer"
            >
              Tukar Murid / Tahap
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* TOP TELEMETRY & CHECKPOINT PROGRESS STRIPS (ANCHORED BELOW TOPNAV) */}
      <div
        className="fixed inset-x-0 z-20 px-3 sm:px-4 pointer-events-none"
        style={{ top: 'calc(var(--topnav-bottom, 64px) + 8px)' }}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            <div className="bg-white/95 border border-slate-200 rounded-2xl px-3 py-1.5 shadow-md flex flex-wrap items-center gap-2.5 pointer-events-auto text-xs">
              <span className="font-display font-bold text-slate-800">
                ⭐ <span className="font-coord text-amber-600">{score}</span>
              </span>
              <span className="text-slate-300">|</span>
              <span title="Tenaga RoboCartes">
                {lives >= 3 ? '🔋🔋🔋' : lives === 2 ? '🔋🔋🪫' : lives === 1 ? '🔋🪫🪫' : '🪫🪫🪫'}
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-coord font-bold text-sky-700" title="Koordinat Semasa (Lorong x, Jarak y)">
                ({telemetry.robotX}, {telemetry.robotY})
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-coord font-bold text-purple-700">
                Item {totalPickedCount}
              </span>
              {combo >= 2 && (
                <>
                  <span className="text-slate-300">|</span>
                  <span className="font-display font-bold text-orange-600">🔥 x{combo}</span>
                </>
              )}
            </div>

            {(telemetry.turboSeconds > 0 || telemetry.magnetSeconds > 0) && (
              <div className="flex items-center gap-1.5">
                {telemetry.turboSeconds > 0 && (
                  <div className="bg-sky-600 text-white rounded-xl px-2.5 py-0.5 text-[11px] font-display font-bold shadow">
                    ⚡ TURBO {telemetry.turboSeconds}s
                  </div>
                )}
                {telemetry.magnetSeconds > 0 && (
                  <div className="bg-purple-600 text-white rounded-xl px-2.5 py-0.5 text-[11px] font-display font-bold shadow">
                    🧲 MAGNET {telemetry.magnetSeconds}s
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white/95 border border-slate-200 rounded-2xl px-3 py-1.5 shadow-md flex items-center gap-2.5 text-xs pointer-events-auto">
            <span className="font-display font-bold text-sky-800 whitespace-nowrap">
              Checkpoint {questionIndex + 1}/{totalQuestions}
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600 font-semibold whitespace-nowrap">{question.standard}</span>
            <div className="hidden sm:flex items-center gap-1.5">
              <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${telemetry.missionProgress}%` }}
                />
              </div>
              <span className="font-coord text-[11px] font-bold text-emerald-700 w-8 text-right">
                {telemetry.missionProgress}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* INTRO POP-UP: CARA BERMAIN LARIAN 3D (SUBWAY SURF MODE) */}
      {runnerIntroOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/50 flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white border-2 border-sky-400 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl animate-pop space-y-4">
            <div className="text-center space-y-1 border-b border-slate-100 pb-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-sky-100 border border-sky-300 flex items-center justify-center text-2xl">
                🏃
              </div>
              <p className="text-xs font-bold text-sky-700">
                Larian Misi 3D · 10 Checkpoint
              </p>
              <h2 className="text-xl font-display font-bold text-slate-900">
                Cara Bermain Larian Koordinat 3D
              </h2>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm text-slate-700">
              <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 space-y-1">
                <div className="font-display font-bold text-sky-900">1. Elak Halangan &amp; Kutip Bintang</div>
                <p>
                  • <strong>A / D</strong> atau <strong>◀ / ▶</strong> (atau sapu kiri/kanan): Tukar lorong (x = −2, 0, +2).
                </p>
                <p>
                  • <strong>W / Space</strong> (atau sapu atas): <strong>Lompat</strong> melepasi palang rendah.
                </p>
                <p>
                  • <strong>S / ▼</strong> (atau sapu bawah): <strong>Gelungsur</strong> di bawah palang laser merah!
                </p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 space-y-1">
                <div className="font-display font-bold text-emerald-900">
                  2. Jawab Soalan di Gerbang Checkpoint
                </div>
                <p>
                  Apabila tiba di setiap <strong>Gerbang Checkpoint</strong>, larian akan{' '}
                  <strong>berhenti seketika</strong> dan soalan muncul di tengah skrin. Jawab dengan betul untuk sambung berlari!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setRunnerIntroOpen(false);
              }}
              className="w-full py-3 rounded-2xl btn-arcade-mint font-display font-bold text-sm cursor-pointer"
            >
              Saya Bersedia! Mula Berlari 🚀
            </button>
          </div>
        </div>
      )}

      {/* BRIEF SOLVED BANNER AS RUN RESUMES */}
      {solvedBanner && (
        <div className="fixed top-32 left-1/2 -translate-x-1/2 z-30 pointer-events-none w-max max-w-[92vw]">
          <div className="bg-emerald-700/95 border border-emerald-300 text-white rounded-2xl px-4 py-2.5 shadow-xl animate-pop text-center">
            <div className="font-display font-bold text-sm">
              💎 Checkpoint Dibuka! +{solvedBanner.points} Markah · Sambung Larian!
            </div>
            <div className="text-[11px] text-emerald-100 mt-0.5">{solvedBanner.explanation}</div>
          </div>
        </div>
      )}

      {/* CENTERED PAUSE QUESTION MODAL WHEN REACHING A CHECKPOINT ARCH */}
      {questionPopupOpen && (
        <div className="fixed inset-0 z-30 bg-slate-900/45 flex items-center justify-center p-4 pointer-events-auto">
          <div
            className={`bg-white border-2 border-sky-400 rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl animate-pop space-y-3.5 ${
              shakePanel ? 'animate-shake' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-sky-700">
                  <span>
                    ⏸ Checkpoint {questionIndex + 1}/{totalQuestions} · {question.standard}
                  </span>
                  <span className="text-slate-300">|</span>
                  <span className={bonusTimer > 0 ? 'text-amber-600' : 'text-slate-400'}>
                    {bonusTimer > 0 ? `⏱ Bonus +35: ${bonusTimer}s` : 'Masa Bonus Tamat'}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 leading-snug mt-0.5">
                  {question.title}
                </h3>
              </div>

              {tier !== 'emas' && question.hint && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playHint();
                    setShowHint((h) => !h);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 font-bold text-xs whitespace-nowrap cursor-pointer"
                >
                  {showHint ? 'Tutup Hint' : 'Hint 💡'}
                </button>
              )}
            </div>

            <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
              {question.desc}{' '}
              <span className="font-coord font-bold text-sky-700">
                [A({question.ax}, {question.ay}) → B({question.bx}, {question.by})]
              </span>
            </p>

            {showHint && question.hint && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Petunjuk:</strong> {question.hint}
              </div>
            )}

            {lives <= 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                Tenaga habis — jawab soalan ini dengan betul untuk memulihkan +2 Tenaga dan sambung larian!
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {shuffledOptions.map((opt, idx) => {
                const isWrong = wrongOptions.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isWrong}
                    onClick={() => handleOptionClick(opt)}
                    className={`p-3 rounded-2xl border-2 font-display font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                      isWrong
                        ? 'bg-rose-100 border-rose-300 text-rose-800 line-through opacity-60 cursor-not-allowed'
                        : 'bg-sky-50 hover:bg-sky-100 active:bg-sky-200 border-sky-300 text-slate-900'
                    }`}
                  >
                    <span className="text-[11px] font-coord text-sky-700 bg-white px-1.5 py-0.5 rounded-md border border-sky-200">
                      {idx + 1}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {wrongOptions.length > 0 && (
              <p className="text-xs text-rose-700 font-semibold text-center">
                Jawapan <strong>{lastSelected}</strong> kurang tepat. Pilih jawapan yang betul untuk sambung larian!
              </p>
            )}
          </div>
        </div>
      )}

      {/* OUT OF LIVES RESCUE OVERLAY (IF CRASHED ON TRACK BEFORE CHECKPOINT) */}
      {lives <= 0 && !questionPopupOpen && (
        <div className="fixed inset-0 z-40 bg-slate-900/45 flex items-center justify-center p-4 pointer-events-auto">
          <div className="bg-white border-2 border-rose-300 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl animate-pop space-y-3.5 text-center">
            <div className="text-3xl">🪫</div>
            <h3 className="font-display font-bold text-xl text-slate-900">
              Tenaga RoboCartes Habis!
            </h3>
            <p className="text-xs sm:text-sm text-slate-600">
              Jawab soalan Checkpoint {questionIndex + 1} untuk pulihkan <strong>+2 Tenaga</strong> dan sambung larian 3D, atau mula semula tahap ini.
            </p>

            <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3 text-left text-xs space-y-1">
              <div className="font-bold text-sky-900">{question.title}</div>
              <div className="text-slate-700">{question.desc}</div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {shuffledOptions.map((opt) => {
                const isWrong = wrongOptions.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isWrong}
                    onClick={() => {
                      if (opt === question.correct) {
                        soundEngine.playPowerup();
                        onReviveLives();
                        onAnswerCorrect(80);
                        onNextMission();
                      } else {
                        soundEngine.playWrong();
                        setWrongOptions((p) => [...p, opt]);
                      }
                    }}
                    className={`py-2.5 px-2 rounded-xl border-2 font-display font-bold text-xs cursor-pointer ${
                      isWrong
                        ? 'bg-rose-100 border-rose-300 text-rose-700 line-through opacity-60'
                        : 'bg-white hover:bg-emerald-50 border-sky-300 text-slate-900'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onRestartTier();
              }}
              className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-bold text-xs cursor-pointer"
            >
              🔄 Mula Semula Larian Tahap Ini
            </button>
          </div>
        </div>
      )}

      {/* UNOBSTRUCTED RUNNING CONTROLS (STACKED CLEANLY SO TEXT NEVER OVERLAPS DOCK) */}
      {!questionPopupOpen && lives > 0 && (
        <div className="fixed bottom-3 inset-x-0 z-20 px-3 flex flex-col items-center gap-1.5 pointer-events-none">
          {bottomDockOpen && (
            <div className="bg-slate-900/90 text-white rounded-xl px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold shadow-md text-center max-w-[94vw]">
              Sapu / A-D = Tukar Lorong · W / Space = Lompat · S / ▼ = Gelungsur Laser · Menuju Checkpoint {questionIndex + 1}: {telemetry.missionProgress}%
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setBottomDockOpen((v) => !v);
            }}
            className="px-3 py-0.5 rounded-xl bg-white/95 border border-slate-200 text-slate-600 font-display font-bold text-[11px] shadow-sm pointer-events-auto cursor-pointer"
          >
            {bottomDockOpen ? '▾ Sembunyi Kawalan' : '▴ Buka Kawalan'}
          </button>

          {bottomDockOpen && (
            <div className="bg-white/95 border border-slate-200 rounded-2xl px-2.5 py-1.5 shadow-xl pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 max-w-[96vw]">
              <button
                type="button"
                onClick={() => onMoveLane(-1)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                ◀ Kiri
              </button>
              <button
                type="button"
                onClick={onJump}
                className="px-3 py-1.5 rounded-xl btn-arcade-amber font-display font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                ⬆ Lompat
              </button>
              <button
                type="button"
                onClick={onSlide}
                className="px-3 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 active:bg-purple-300 text-purple-900 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                ⬇ Gelungsur
              </button>
              <button
                type="button"
                onClick={() => onMoveLane(1)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-900 font-display font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                Kanan ▶
              </button>
              <button
                type="button"
                onClick={onDash}
                disabled={telemetry.dashCooldown > 0}
                className={`px-3 py-1.5 rounded-xl font-display font-bold text-xs whitespace-nowrap transition-colors ${
                  telemetry.dashCooldown > 0
                    ? 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                    : 'btn-arcade-sky cursor-pointer'
                }`}
              >
                {telemetry.dashCooldown > 0
                  ? `⚡ ${telemetry.dashCooldown.toFixed(1)}s`
                  : '⚡ Pecut'}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
};
