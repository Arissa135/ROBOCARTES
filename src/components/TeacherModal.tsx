import React, { useState } from 'react';
import { StudentRecord } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface TeacherModalProps {
  open: boolean;
  sheetUrl: string;
  videoUrl: string;
  records: StudentRecord[];
  onClose: () => void;
  onSave: (newSheetUrl: string, newVideoUrl: string) => void;
}

export const TeacherModal: React.FC<TeacherModalProps> = ({
  open,
  sheetUrl,
  videoUrl,
  records,
  onClose,
  onSave,
}) => {
  const [sUrl, setSUrl] = useState(sheetUrl);
  const [vUrl, setVUrl] = useState(videoUrl);
  const [notice, setNotice] = useState('');

  if (!open) return null;

  const exportCSV = () => {
    if (records.length === 0) {
      setNotice('Belum ada rekod markah murid lagi.');
      return;
    }
    let csv = 'Tarikh,Nama Murid,Kelas,Tahap,Markah,Soalan Betul\n';
    records.forEach((r) => {
      csv += `"${r.tarikh}","${r.nama}","${r.kelas}","${r.tahap || '-'}",${r.markah},"${r.soalanBetul}/${r.jumlahSoalan}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'Rekod_Markah_Terbeza_RoboCartes.csv';
    a.click();
    setNotice('Fail CSV berjaya dimuat turun.');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl animate-pop space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h3 className="text-lg font-display font-bold text-slate-900">
            Tetapan Guru (Google Sheet & Video Gangsa)
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 font-bold"
          >
            ✕
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            1. URL Web App Google Apps Script (Rekod Markah)
          </label>
          <input
            type="url"
            value={sUrl}
            onChange={(e) => setSUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-emerald-500 outline-none text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            2. Pautan Video YouTube Recap (Kumpulan Gangsa - Pilihan)
          </label>
          <input
            type="url"
            value={vUrl}
            onChange={(e) => setVUrl(e.target.value)}
            placeholder="Contoh: https://www.youtube.com/watch?v=..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-amber-500 outline-none text-xs"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Jika dibiarkan kosong, sistem memaparkan Tur 3D Interaktif terbina dalam secara automatik.
          </p>
        </div>

        <details className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700">
          <summary className="font-bold text-emerald-700 cursor-pointer">
            Lihat Kod Apps Script Google Sheet
          </summary>
          <pre className="mt-2 p-2.5 bg-slate-900 text-emerald-300 rounded-lg overflow-x-auto text-[11px] leading-normal">
{`function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  sheet.appendRow([
    new Date(),
    data.nama,
    data.kelas,
    data.tahap,
    data.markah,
    data.soalanBetul + "/" + data.jumlahSoalan
  ]);
  return ContentService.createTextOutput("Berjaya");
}`}
          </pre>
        </details>

        {notice && (
          <p className="text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-xl px-3 py-2">
            {notice}
          </p>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => {
              soundEngine.playClick();
              onSave(sUrl.trim(), vUrl.trim());
            }}
            className="flex-1 py-3 rounded-2xl btn-arcade-mint font-display font-bold text-sm cursor-pointer"
          >
            Simpan Tetapan
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              exportCSV();
            }}
            className="px-4 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-bold text-xs cursor-pointer"
          >
            Muat Turun CSV
          </button>
        </div>
      </div>
    </div>
  );
};
