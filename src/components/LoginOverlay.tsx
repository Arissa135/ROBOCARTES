import React, { useState } from 'react';
import { Tier } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface LoginOverlayProps {
  initialName: string;
  initialClass: string;
  initialTier: Tier | '';
  onSelectTierPreview: (tier: Tier) => void;
  onStart: (name: string, cls: string, tier: Tier) => void;
}

const TIER_CARDS: {
  id: Tier;
  emoji: string;
  name: string;
  level: string;
  items: string[];
  accent: string;
}[] = [
  {
    id: 'gangsa',
    emoji: '🥉',
    name: 'Tahap Gangsa',
    level: 'Aras Asas',
    items: ['Video & Nota (7.1.1–7.1.4)', 'Aktiviti 1: 10 Pos Ulang Kaji (7.1.1–7.1.3)', 'Larian Misi 3D (10 Checkpoint)'],
    accent: 'border-amber-400 bg-amber-50/90',
  },
  {
    id: 'perak',
    emoji: '🥈',
    name: 'Tahap Perak',
    level: 'Aras Sederhana',
    items: ['8 Kad Imbasan 3D (7.1.1–7.1.4)', 'Aktiviti 1: 10 Pos Ulang Kaji (7.1.1–7.1.3)', 'Larian Misi 3D (10 Checkpoint)'],
    accent: 'border-sky-400 bg-sky-50/90',
  },
  {
    id: 'emas',
    emoji: '🥇',
    name: 'Tahap Emas',
    level: 'Aras Tinggi (KBAT)',
    items: ['Cabaran Tanpa Nota', 'Aktiviti 1: 10 Pos Analisis (7.1.1–7.1.3)', 'Larian Misi 3D KBAT (10 Checkpoint)'],
    accent: 'border-yellow-500 bg-yellow-50/90',
  },
];

export const LoginOverlay: React.FC<LoginOverlayProps> = ({
  initialName,
  initialClass,
  initialTier,
  onSelectTierPreview,
  onStart,
}) => {
  const [name, setName] = useState(initialName);
  const [cls, setCls] = useState(initialClass);
  const [tier, setTier] = useState<Tier | ''>(initialTier);
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !cls.trim() || !tier) {
      setError(true);
      soundEngine.playWrong();
      return;
    }
    setError(false);
    soundEngine.playClick();
    onStart(name.trim(), cls.trim(), tier);
  };

  return (
    <div className="fixed inset-x-0 bottom-4 z-20 px-4 pointer-events-none flex justify-center">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl bg-white/95 border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xl pointer-events-auto animate-pop space-y-4 max-h-[82vh] overflow-y-auto"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <p className="text-xs font-semibold text-sky-700">
              Matematik Tingkatan 2 · Bab 7 Koordinat (SK 7.1.1 hingga 7.1.4)
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-bold text-slate-900">
              ROBOCARTES: MISI MEMBURU PERMATA
            </h1>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Pilih tahap untuk lihat perisai robot 3D
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nama Penuh Murid *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Nurul Aina binti Zulkifli"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-sky-500 outline-none text-sm font-semibold bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kelas *
            </label>
            <input
              type="text"
              value={cls}
              onChange={(e) => setCls(e.target.value)}
              placeholder="Contoh: 2 Bestari"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-sky-500 outline-none text-sm font-semibold bg-white"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {TIER_CARDS.map((card) => {
            const active = tier === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTier(card.id);
                  onSelectTierPreview(card.id);
                }}
                className={`text-left rounded-2xl border-2 p-3.5 transition-transform cursor-pointer ${card.accent} ${
                  active
                    ? 'ring-2 ring-sky-600 -translate-y-0.5 shadow-md'
                    : 'opacity-90 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-display font-bold text-base text-slate-900">
                    {card.emoji} {card.name}
                  </span>
                </div>
                <div className="text-[11px] font-bold text-slate-600 mb-2">{card.level}</div>
                <ul className="text-xs text-slate-700 space-y-0.5">
                  {card.items.map((it) => (
                    <li key={it}>· {it}</li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="text-center text-xs font-bold text-rose-700 bg-rose-50 py-2 rounded-xl border border-rose-200">
            Sila masukkan Nama Penuh, Kelas, dan pilih salah satu Tahap (Gangsa, Perak atau Emas).
          </p>
        )}

        <button
          type="submit"
          className="w-full py-3.5 rounded-2xl btn-arcade-mint font-display font-bold text-base cursor-pointer"
        >
          Mula Pengembaraan 3D Saya
        </button>
      </form>
    </div>
  );
};
