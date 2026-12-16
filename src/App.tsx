import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_SHEET_URL, QUESTION_BANK } from './data/curriculum';
import {
  BeaconSpec,
  CameraMode,
  CollectibleSpec,
  CollectibleType,
  GameStage,
  GridPoint,
  LiveTelemetry,
  StudentRecord,
  Tier,
} from './types/game';
import { GameSceneManager } from './three/GameSceneManager';
import { soundEngine } from './audio/soundEngine';
import { TopNav } from './components/TopNav';
import { LoginOverlay } from './components/LoginOverlay';
import { PrepOverlay } from './components/PrepOverlay';
import { Activity1Overlay } from './components/Activity1Overlay';
import { GameHUD } from './components/GameHUD';
import { TeacherModal } from './components/TeacherModal';
import { HowToPlayModal } from './components/HowToPlayModal';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<GameSceneManager | null>(null);

  const [studentName, setStudentName] = useState(
    () => localStorage.getItem('k3d_student_name') || ''
  );
  const [studentClass, setStudentClass] = useState(
    () => localStorage.getItem('k3d_student_class') || ''
  );
  const [studentTier, setStudentTier] = useState<Tier | ''>(
    () => (localStorage.getItem('k3d_student_tier') as Tier | '') || ''
  );

  const [stage, setStage] = useState<GameStage>(() => {
    const n = localStorage.getItem('k3d_student_name');
    const c = localStorage.getItem('k3d_student_class');
    const t = localStorage.getItem('k3d_student_tier') as Tier | '';
    if (n && c && t) {
      if (t === 'gangsa') return 'gangsa-prep';
      if (t === 'perak') return 'perak-prep';
      return 'activity1';
    }
    return 'login';
  });

  const [sheetUrl, setSheetUrl] = useState(
    () => localStorage.getItem('k3d_sheet_url') || DEFAULT_SHEET_URL
  );
  const [videoUrl, setVideoUrl] = useState(
    () => localStorage.getItem('k3d_video_url') || ''
  );
  const [records, setRecords] = useState<StudentRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('k3d_records') || '[]');
    } catch {
      return [];
    }
  });

  const [audioOn, setAudioOn] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Activity 1 & Gameplay state
  const [visitedBeacons, setVisitedBeacons] = useState<string[]>([]);
  const [activeCheckpointId, setActiveCheckpointId] = useState<string | null>(null);
  const [warmupScore, setWarmupScore] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lives, setLives] = useState(3);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalPickedCount, setTotalPickedCount] = useState(0);
  const [crystalsPickedCount, setCrystalsPickedCount] = useState(0);
  const [sheetSyncedNotice, setSheetSyncedNotice] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [runSessionId, setRunSessionId] = useState(0);

  const [gemReachedSignal, setGemReachedSignal] = useState(0);

  const [telemetry, setTelemetry] = useState<LiveTelemetry>({
    robotX: 0,
    robotY: 0,
    distanceToGem: 0,
    nearGem: false,
    collectiblesRemaining: 0,
    totalCollectibles: 0,
    turboSeconds: 0,
    magnetSeconds: 0,
    dashCooldown: 0,
    runnerMode: false,
    runnerLane: 0,
    runnerDistance: 0,
    missionProgress: 0,
    isSliding: false,
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  const stageRef = useRef(stage);
  stageRef.current = stage;

  const handlersRef = useRef({
    onCollectiblePicked: (type: CollectibleType, pts: number) => {
      setTotalPickedCount((n) => n + 1);
      if (type === 'crystal') setCrystalsPickedCount((n) => n + 1);

      if (stageRef.current === 'activity1') {
        setWarmupScore((s) => s + pts);
      } else {
        setScore((s) => s + pts);
      }

      if (type === 'crystal') {
        showToast(`💎 Mega Kristal (+${pts} mata)!`);
      } else if (type === 'ring') {
        showToast(`⭕ Gelang Bonus (+${pts} mata)!`);
      } else if (type === 'battery') {
        setLives((l) => {
          if (l < 3) {
            showToast('🔋 Bateri Dipulihkan (+1 Tenaga)!');
            return l + 1;
          }
          showToast(`🔋 Tenaga Penuh (+${pts} mata bonus)!`);
          return l;
        });
      } else if (type === 'magnet') {
        showToast('🧲 Magnet Aktif selama 6 saat!');
      } else {
        showToast(`⭐ Bintang Emas (+${pts} mata)!`);
      }
    },
    onHazardHit: () => {
      setLives((l) => Math.max(0, l - 1));
      setCombo(0);
      showToast('Terlanggar Halangan! (-1 Tenaga)');
    },
    onGemReached: () => {
      setGemReachedSignal((n) => n + 1);
      showToast('⏸ Gerbang Checkpoint dicapai! Jawab soalan untuk sambung larian.');
    },
    onBeaconReached: (beaconId: string) => {
      setActiveCheckpointId(beaconId);
      showToast('📍 Pos Checkpoint dicapai! Jawab soalan ringkas untuk mengaktifkannya.');
    },
  });

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const manager = new GameSceneManager(mount, {
      onTelemetry: (t) => setTelemetry(t),
      onCollectiblePicked: (type, pts) => handlersRef.current.onCollectiblePicked(type, pts),
      onHazardHit: () => handlersRef.current.onHazardHit(),
      onGemReached: () => handlersRef.current.onGemReached(),
      onBeaconReached: (id) => handlersRef.current.onBeaconReached(id),
      onContextLost: (lost) => setContextLost(lost),
    });
    sceneRef.current = manager;

    return () => {
      manager.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const mgr = sceneRef.current;
    if (!mgr) return;
    if (studentTier) mgr.setTierAccent(studentTier);

    if (stage === 'login') {
      mgr.setPresetMode('lobby');
    } else if (stage === 'gangsa-prep' || stage === 'perak-prep') {
      mgr.setPresetMode('recap');
    } else if (stage === 'victory') {
      mgr.setPresetMode('victory');
    }
  }, [stage, studentTier]);

  const activeTier: Tier = studentTier || 'gangsa';
  const activeQuestions = QUESTION_BANK[activeTier];
  const currentQuestion = activeQuestions[questionIndex] || activeQuestions[0];

  const loadMissionIntoScene = useCallback(
    (tier: Tier, idx: number, resetTrack = true) => {
      const q = QUESTION_BANK[tier][idx];
      if (!q || !sceneRef.current) return;
      sceneRef.current.setTierAccent(tier);
      sceneRef.current.startRunnerMode(idx, resetTrack);
    },
    []
  );

  const handleStartSession = (name: string, cls: string, tier: Tier) => {
    setStudentName(name);
    setStudentClass(cls);
    setStudentTier(tier);
    setVisitedBeacons([]);
    setActiveCheckpointId(null);
    setWarmupScore(0);
    localStorage.setItem('k3d_student_name', name);
    localStorage.setItem('k3d_student_class', cls);
    localStorage.setItem('k3d_student_tier', tier);

    sceneRef.current?.setTierAccent(tier);

    if (tier === 'gangsa') setStage('gangsa-prep');
    else if (tier === 'perak') setStage('perak-prep');
    else setStage('activity1');
  };

  const handleInitActivityArena = useCallback(
    (
      start: GridPoint,
      beacons: BeaconSpec[],
      collectibles: CollectibleSpec[],
      demoPair: { a: GridPoint; b: GridPoint; showTriangle: boolean }
    ) => {
      setVisitedBeacons([]);
      setActiveCheckpointId(null);
      setWarmupScore(0);
      sceneRef.current?.loadActivityBeacons(start, beacons, collectibles, demoPair);
    },
    []
  );

  const handleCheckpointSolved = useCallback(
    (beaconId: string) => {
      setVisitedBeacons((prev) => (prev.includes(beaconId) ? prev : [...prev, beaconId]));
      setWarmupScore((s) => s + 30);
      sceneRef.current?.markBeaconCompleted(beaconId);
      setActiveCheckpointId(null);
      showToast('✓ Pos Checkpoint Diaktifkan (+30 mata)!');
    },
    [showToast]
  );

  const handleDismissCheckpoint = useCallback(() => {
    setActiveCheckpointId(null);
  }, []);

  const handleStartPlay = () => {
    const t = studentTier || 'gangsa';
    setQuestionIndex(0);
    setScore(warmupScore);
    setCombo(0);
    setLives(3);
    setCorrectCount(0);
    setTotalPickedCount(0);
    setCrystalsPickedCount(0);
    setSheetSyncedNotice('');
    setCameraMode('follow');
    sceneRef.current?.setCameraMode('follow');
    setRunSessionId((n) => n + 1);
    setStage('play');
    window.setTimeout(() => loadMissionIntoScene(t, 0), 40);
  };

  const submitScoreToGoogleSheet = (finalScore: number, finalCorrect: number) => {
    const t = studentTier || 'gangsa';
    const tierLabel = t.charAt(0).toUpperCase() + t.slice(1);
    const payload: StudentRecord = {
      tarikh: new Date().toLocaleString('ms-MY'),
      nama: studentName || 'Murid Tetamu',
      kelas: studentClass || '-',
      tahap: tierLabel,
      markah: finalScore,
      soalanBetul: finalCorrect,
      jumlahSoalan: activeQuestions.length,
    };

    const nextRecords = [...records, payload];
    setRecords(nextRecords);
    localStorage.setItem('k3d_records', JSON.stringify(nextRecords));

    if (sheetUrl) {
      fetch(sheetUrl, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
        .then(() => {
          setSheetSyncedNotice(
            `Markah berjaya dihantar ke Google Sheet Guru (${payload.nama} · ${payload.markah} markah).`
          );
        })
        .catch(() => {
          setSheetSyncedNotice('Rekod disimpan secara tempatan (semak sambungan internet).');
        });
    }
  };

  const handleAnswerCorrect = (earned: number) => {
    setScore((s) => s + earned);
    setCorrectCount((c) => c + 1);
    setCombo((k) => {
      const next = k + 1;
      if (next % 3 === 0) {
        setLives((l) => Math.min(3, l + 1));
      }
      return next;
    });
    const nextIdx = Math.min(activeQuestions.length - 1, questionIndex + 1);
    sceneRef.current?.completeRunnerQuestionSuccess(nextIdx);
  };

  const handleAnswerWrong = () => {
    setCombo(0);
    setLives((l) => Math.max(0, l - 1));
    sceneRef.current?.handleRunnerQuestionWrong();
  };

  const handleReviveLives = useCallback(() => {
    setLives((l) => Math.max(2, l));
    showToast('🔋 +2 Tenaga Dipulihkan! Larian diteruskan!');
  }, [showToast]);

  const handleNextMission = () => {
    const nextIdx = questionIndex + 1;
    if (nextIdx < activeQuestions.length) {
      setQuestionIndex(nextIdx);
      loadMissionIntoScene(activeTier, nextIdx, false);
    } else {
      soundEngine.playCongrats();
      setStage('victory');
      submitScoreToGoogleSheet(score, correctCount);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('k3d_student_name');
    localStorage.removeItem('k3d_student_class');
    localStorage.removeItem('k3d_student_tier');
    setStudentName('');
    setStudentClass('');
    setStudentTier('');
    setVisitedBeacons([]);
    setActiveCheckpointId(null);
    setWarmupScore(0);
    setStage('login');
  };

  const handleDemoChange = useCallback(
    (a: GridPoint, b: GridPoint, showTriangle: boolean) => {
      sceneRef.current?.showDemoCoordinates(a, b, showTriangle);
    },
    []
  );

  const handleHighlightActivityPair = useCallback(
    (a: GridPoint, b: GridPoint, showTriangle: boolean) => {
      sceneRef.current?.highlightActivityPair(a, b, showTriangle);
    },
    []
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-sky-100">
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full z-0" />

      {contextLost && (
        <div className="fixed inset-0 z-50 bg-sky-100 flex items-center justify-center p-6 text-center">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-sm shadow-lg space-y-2">
            <h2 className="font-display font-bold text-lg text-slate-900">
              Paparan 3D Sedang Dipulihkan
            </h2>
            <p className="text-xs text-slate-600">
              Konteks grafik WebGL sedang dimulakan semula secara automatik.
            </p>
          </div>
        </div>
      )}

      <TopNav
        studentName={studentName}
        studentClass={studentClass}
        studentTier={studentTier}
        stage={stage}
        audioOn={audioOn}
        cameraMode={cameraMode}
        onToggleAudio={() => setAudioOn(soundEngine.toggle())}
        onChangeCameraMode={(m) => {
          setCameraMode(m);
          sceneRef.current?.setCameraMode(m);
        }}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onLogout={handleLogout}
      />

      {toastMessage && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-30 pointer-events-none"
          style={{ top: 'calc(var(--topnav-bottom, 64px) + 52px)' }}
        >
          <div className="bg-slate-900/90 text-white px-4 py-2 rounded-2xl text-xs font-display font-bold shadow-lg animate-pop">
            {toastMessage}
          </div>
        </div>
      )}

      {stage === 'login' && (
        <LoginOverlay
          initialName={studentName}
          initialClass={studentClass}
          initialTier={studentTier}
          onSelectTierPreview={(t) => sceneRef.current?.setTierAccent(t)}
          onStart={handleStartSession}
        />
      )}

      {(stage === 'gangsa-prep' || stage === 'perak-prep') && (
        <PrepOverlay
          mode={stage === 'gangsa-prep' ? 'gangsa' : 'perak'}
          videoUrl={videoUrl}
          onDemoChange={handleDemoChange}
          onProceed={() => setStage('activity1')}
        />
      )}

      {stage === 'activity1' && (
        <Activity1Overlay
          tier={activeTier}
          telemetry={telemetry}
          visitedBeacons={visitedBeacons}
          activeCheckpointId={activeCheckpointId}
          warmupScore={warmupScore}
          onInitArena={handleInitActivityArena}
          onHighlightPair={handleHighlightActivityPair}
          onCheckpointSolved={handleCheckpointSolved}
          onDismissCheckpoint={handleDismissCheckpoint}
          onAutoPilotTo={(pt) => sceneRef.current?.autoPilotToPoint(pt)}
          onVirtualInput={(x, y) => sceneRef.current?.setVirtualInput(x, y)}
          onJump={() => sceneRef.current?.triggerJump()}
          onDash={() => sceneRef.current?.triggerDash()}
          onSetActivityPaused={(paused) => sceneRef.current?.setActivityPaused(paused)}
          onComplete={handleStartPlay}
        />
      )}

      {(stage === 'play' || stage === 'victory') && (
        <GameHUD
          tier={activeTier}
          question={currentQuestion}
          questionIndex={questionIndex}
          totalQuestions={activeQuestions.length}
          score={score}
          combo={combo}
          lives={lives}
          totalPickedCount={totalPickedCount}
          crystalsPickedCount={crystalsPickedCount}
          telemetry={telemetry}
          gemReachedSignal={gemReachedSignal}
          sheetSyncedNotice={sheetSyncedNotice}
          onMoveLane={(dir) => sceneRef.current?.moveLane(dir)}
          onJump={() => sceneRef.current?.triggerJump()}
          onSlide={() => sceneRef.current?.triggerSlide()}
          onDash={() => sceneRef.current?.triggerDash()}
          onSetRunnerPaused={(paused) => sceneRef.current?.setRunnerPaused(paused)}
          onAnswerCorrect={handleAnswerCorrect}
          onAnswerWrong={handleAnswerWrong}
          onReviveLives={handleReviveLives}
          onNextMission={handleNextMission}
          onRestartTier={handleStartPlay}
          onLogout={handleLogout}
          isVictory={stage === 'victory'}
          correctCount={correctCount}
          runSessionId={runSessionId}
        />
      )}

      <HowToPlayModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <TeacherModal
        open={settingsOpen}
        sheetUrl={sheetUrl}
        videoUrl={videoUrl}
        records={records}
        onClose={() => setSettingsOpen(false)}
        onSave={(newSheet, newVideo) => {
          const finalSheet = newSheet || DEFAULT_SHEET_URL;
          setSheetUrl(finalSheet);
          setVideoUrl(newVideo);
          localStorage.setItem('k3d_sheet_url', finalSheet);
          localStorage.setItem('k3d_video_url', newVideo);
          setSettingsOpen(false);
        }}
      />
    </div>
  );
}
