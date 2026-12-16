import React from 'react';
import { soundEngine } from '../audio/soundEngine';

interface HowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border-2 border-sky-300 rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl animate-pop space-y-4 max-h-[88vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <p className="text-xs font-bold text-sky-700">ROBOCARTES: MISI MEMBURU PERMATA</p>
            <h2 className="text-xl font-display font-bold text-slate-900">
              Cara Bermain Mod Larian 3D
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-bold text-xs cursor-pointer"
          >
            Tutup ✕
          </button>
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-700">
          <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3.5 space-y-1.5">
            <h3 className="font-display font-bold text-sky-900">
              1. Kawalan Larian 3 Lorong (Macam Subway Surfers!)
            </h3>
            <p>
              • <strong>A / D</strong> atau <strong>◀ / ▶</strong> (atau sapu kiri/kanan pada skrin):
              Tukar lorong koordinat <strong>x = −2, 0, +2</strong>.
            </p>
            <p>
              • <strong>W / ▲ / Space</strong> (atau sapu atas): <strong>Lompat</strong> melepasi
              penghadang rendah dan ambil kristal di udara.
            </p>
            <p>
              • <strong>S / ▼</strong> (atau sapu bawah): <strong>Gelungsur</strong> di bawah palang
              laser merah!
            </p>
            <p>
              • <strong>Shift</strong>: <strong>Pecut Turbo</strong> untuk kelajuan tinggi.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-1.5">
            <h3 className="font-display font-bold text-amber-900">
              2. Item & Halangan di Atas Trek Cartes
            </h3>
            <div className="grid sm:grid-cols-2 gap-2 text-xs font-semibold">
              <div>⭐ Bintang Emas: +25 markah</div>
              <div>💎 Kristal Udara: +75 markah</div>
              <div>🧲 Magnet: Sedut bintang 3 lorong</div>
              <div>🔋 Bateri Hijau: Pulih +1 tenaga</div>
              <div>⚡ Pad Pecut: Laju automatik</div>
              <div>🚧 Palang Rendah: Lompat melepasi!</div>
              <div>🚨 Palang Laser Atas: Gelungsur di bawah!</div>
              <div>🧱 Blok Tinggi: Tukar lorong kiri/kanan</div>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
            <h3 className="font-display font-bold text-emerald-900">
              3. Urutan Aktiviti & Soalan di Gerbang Checkpoint (10 Misi)
            </h3>
            <p>
              Murid perlu melengkapkan Nota/Kad Imbasan dan <strong>10 Pos Ulang Kaji (7.1.1–7.1.3)</strong>{' '}
              di Aktiviti 1 terlebih dahulu sebelum mula berlari. Semasa berlari, apabila sampai ke
              setiap <strong>Gerbang Checkpoint</strong>, permainan akan <strong>berhenti seketika</strong>{' '}
              dan satu soalan muncul di tengah skrin. Jawab dengan betul (klik atau kekunci{' '}
              <strong>1–4</strong>) untuk menyambung larian ke checkpoint seterusnya!
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="w-full py-3 rounded-2xl btn-arcade-mint font-display font-bold text-sm cursor-pointer"
        >
          Faham! Kembali ke Larian 3D 🚀
        </button>
      </div>
    </div>
  );
};
