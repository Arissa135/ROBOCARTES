import React, { useEffect, useState } from 'react';
import { FLASHCARDS_DATA, RECAP_SLIDES } from '../data/curriculum';
import { GridPoint } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface PrepOverlayProps {
  mode: 'gangsa' | 'perak';
  videoUrl: string;
  onDemoChange: (a: GridPoint, b: GridPoint, showTriangle: boolean) => void;
  onProceed: () => void;
}

export const PrepOverlay: React.FC<PrepOverlayProps> = ({
  mode,
  videoUrl,
  onDemoChange,
  onProceed,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [topicFilter, setTopicFilter] = useState<'all' | '7.1.1' | '7.1.2' | '7.1.3' | '7.1.4'>('all');
  const [flippedIds, setFlippedIds] = useState<number[]>([]);
  const [activeCardId, setActiveCardId] = useState<number>(1);
  const [cardPage, setCardPage] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);

  useEffect(() => {
    if (mode === 'gangsa') {
      const s = RECAP_SLIDES[slideIdx];
      onDemoChange(s.demoA, s.demoB, s.showTriangle);
    } else {
      const card = FLASHCARDS_DATA.find((c) => c.id === activeCardId) ?? FLASHCARDS_DATA[0];
      onDemoChange(card.demoA, card.demoB, card.topic !== '7.1.1');
    }
  }, [mode, slideIdx, activeCardId, onDemoChange]);

  if (mode === 'gangsa') {
    const slide = RECAP_SLIDES[slideIdx];
    const ytMatch = videoUrl.match(
      /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^&?\s]+)/
    );
    const embedUrl = ytMatch?.[1] ? `https://www.youtube.com/embed/${ytMatch[1]}` : '';

    return (
      <div className="fixed inset-x-0 bottom-3 z-20 px-4 pointer-events-none flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setDockOpen((o) => !o);
          }}
          className="mb-1.5 px-3 py-1 rounded-xl bg-white/95 border border-slate-200 text-slate-700 font-display font-bold text-xs shadow-sm pointer-events-auto cursor-pointer"
        >
          {dockOpen ? '▾ Lihat Satah 3D' : '▴ Buka Nota Ulang Kaji'}
        </button>

        {dockOpen && (
          <div className="w-full max-w-3xl bg-white/95 border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-xl pointer-events-auto animate-pop space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-amber-700">
                  Laluan Gangsa · Langkah 1 daripada 3 · SK 7.1.1 hingga 7.1.4
                </p>
                <h2 className="text-base sm:text-lg font-display font-bold text-slate-900">
                  {embedUrl ? 'Video Recap: Jarak Sistem Koordinat Cartes' : slide.title}
                </h2>
              </div>
              {!embedUrl && (
                <span className="text-xs font-bold text-slate-500">
                  Bahagian {slideIdx + 1} / {RECAP_SLIDES.length}
                </span>
              )}
            </div>

            {embedUrl ? (
              <div className="aspect-video w-full max-h-56 rounded-2xl overflow-hidden bg-slate-900">
                <iframe
                  className="w-full h-full"
                  src={embedUrl}
                  title="Video Recap Koordinat"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-600">{slide.summary}</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {slide.highlights.map((h) => (
                    <div
                      key={h.label}
                      className={`p-2.5 rounded-xl border text-xs ${
                        h.tone === 'rose'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : h.tone === 'sky'
                          ? 'bg-sky-50 border-sky-200 text-sky-900'
                          : h.tone === 'purple'
                          ? 'bg-purple-50 border-purple-200 text-purple-900'
                          : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      }`}
                    >
                      <div className="font-bold mb-0.5">{h.label}</div>
                      <div className="font-semibold">{h.detail}</div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    disabled={slideIdx === 0}
                    onClick={() => {
                      soundEngine.playClick();
                      setSlideIdx((i) => Math.max(0, i - 1));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 font-display font-bold text-xs cursor-pointer"
                  >
                    ⬅ Sebelum
                  </button>
                  <div className="flex gap-1.5">
                    {RECAP_SLIDES.map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-2 rounded-full ${
                          idx === slideIdx ? 'bg-sky-600' : 'bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={slideIdx === RECAP_SLIDES.length - 1}
                    onClick={() => {
                      soundEngine.playClick();
                      setSlideIdx((i) => Math.min(RECAP_SLIDES.length - 1, i + 1));
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 disabled:opacity-40 text-sky-900 font-display font-bold text-xs cursor-pointer"
                  >
                    Seterusnya ➡
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const ready = Boolean(embedUrl) || slideIdx === RECAP_SLIDES.length - 1;
              return (
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => {
                    if (!ready) return;
                    soundEngine.playClick();
                    onProceed();
                  }}
                  className={`w-full py-2.5 rounded-2xl font-display font-bold text-sm ${
                    ready
                      ? 'btn-arcade-mint cursor-pointer'
                      : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {ready
                    ? 'Saya Sudah Faham! Teruskan ke Aktiviti 1 (Latihan Pos Checkpoint 3D) ➔'
                    : `Sila baca hingga Bahagian ${RECAP_SLIDES.length}/${RECAP_SLIDES.length} dahulu (${slideIdx + 1}/${RECAP_SLIDES.length})`}
                </button>
              );
            })()}
          </div>
        )}
      </div>
    );
  }

  const cards =
    topicFilter === 'all'
      ? FLASHCARDS_DATA
      : FLASHCARDS_DATA.filter((c) => c.topic === topicFilter);

  const pageSize = 4;
  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  const safePage = Math.min(cardPage, totalPages - 1);
  const visibleCards = cards.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleFlip = (id: number) => {
    soundEngine.playFlip();
    setActiveCardId(id);
    setFlippedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-x-0 bottom-3 z-20 px-4 pointer-events-none flex flex-col items-center">
      <button
        type="button"
        onClick={() => {
          soundEngine.playClick();
          setDockOpen((o) => !o);
        }}
        className="mb-1.5 px-3 py-1 rounded-xl bg-white/95 border border-slate-200 text-slate-700 font-display font-bold text-xs shadow-sm pointer-events-auto cursor-pointer"
      >
        {dockOpen ? '▾ Lihat Satah 3D' : '▴ Buka Kad Imbasan 3D'}
      </button>

      {dockOpen && (
        <div className="w-full max-w-5xl bg-white/95 border border-slate-200 rounded-3xl p-4 shadow-xl pointer-events-auto animate-pop space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-sky-700">
                Laluan Perak · Langkah 1 daripada 3 · Klik kad untuk pusing & lihat demo 3D
              </p>
              <h2 className="text-base sm:text-lg font-display font-bold text-slate-900">
                Kad Imbasan Interaktif 3D (SK 7.1.1 hingga 7.1.4)
              </h2>
            </div>

            <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl">
              {(['all', '7.1.1', '7.1.2', '7.1.3', '7.1.4'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTopicFilter(f);
                    setCardPage(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    topicFilter === f
                      ? 'bg-white text-sky-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'all' ? 'Semua (8)' : `SK ${f}`}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {visibleCards.map((card) => {
              const flipped = flippedIds.includes(card.id);
              const active = activeCardId === card.id;
              return (
                <div
                  key={card.id}
                  onClick={() => toggleFlip(card.id)}
                  className="perspective-1000 h-36 cursor-pointer"
                >
                  <div
                    className={`relative w-full h-full transform-style-3d ${
                      flipped ? 'is-flipped' : ''
                    }`}
                  >
                    <div
                      className={`absolute inset-0 backface-hidden bg-slate-50 border-2 rounded-2xl p-2.5 flex flex-col justify-between ${
                        active ? 'border-sky-500' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex justify-between items-center text-[11px] font-bold">
                        <span className="text-sky-700">SK {card.topic}</span>
                        <span className="text-slate-400">Pusing ↻</span>
                      </div>
                      <div>
                        <h4 className="font-display font-bold text-slate-900 text-xs mb-0.5">
                          {card.title}
                        </h4>
                        <p className="text-slate-700 text-[11px] leading-snug line-clamp-3">
                          {card.front}
                        </p>
                      </div>
                      <div className="text-right text-[11px] text-sky-600 font-bold">
                        Lihat Rumus →
                      </div>
                    </div>

                    <div className="absolute inset-0 backface-hidden rotate-y-180 bg-sky-50 border-2 border-sky-400 rounded-2xl p-2.5 flex flex-col justify-between">
                      <div className="flex justify-between items-center text-[11px] font-bold text-emerald-700">
                        <span>Nota & Rumus</span>
                        <span className="text-slate-400">Kembali ↺</span>
                      </div>
                      <div className="text-slate-800 text-[10px] whitespace-pre-line font-semibold leading-snug overflow-y-auto">
                        {card.back}
                      </div>
                      <div className="text-right text-[11px] text-sky-700 font-bold">
                        Demo 3D Aktif
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            {totalPages > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => {
                    soundEngine.playClick();
                    setCardPage((p) => Math.max(0, p - 1));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  ⬅ Kad 1–4
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => {
                    soundEngine.playClick();
                    setCardPage((p) => Math.min(totalPages - 1, p + 1));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-bold cursor-pointer"
                >
                  Kad 5–8 ➡
                </button>
              </div>
            ) : (
              <div />
            )}

            <button
              type="button"
              disabled={flippedIds.length < 2}
              onClick={() => {
                if (flippedIds.length < 2) return;
                soundEngine.playClick();
                onProceed();
              }}
              className={`px-5 py-2.5 rounded-2xl font-display font-bold text-xs sm:text-sm ${
                flippedIds.length >= 2
                  ? 'btn-arcade-sky cursor-pointer'
                  : 'bg-slate-100 border border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              {flippedIds.length >= 2
                ? 'Teruskan ke Aktiviti 1 (Makmal Segi Tiga 3D) ➔'
                : `Pusingkan sekurang-kurangnya 2 kad (${flippedIds.length}/2)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
