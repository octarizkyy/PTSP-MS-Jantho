/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, addDoc, serverTimestamp, runTransaction, doc } from 'firebase/firestore';
import { SERVICE_CATEGORIES } from '../constants';
import { Ticket, ArrowLeft, CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Kiosk({ onBack }: { onBack: () => void }) {
  const [loading, setLoading] = useState(false);
  const [lastTicket, setLastTicket] = useState<{ number: string; service: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const takeQueue = async (category: typeof SERVICE_CATEGORIES[0]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await runTransaction(db, async (transaction) => {
        const counterRef = doc(db, 'counters', category.prefix);
        const counterDoc = await transaction.get(counterRef);

        let nextNumber = 1;
        if (counterDoc.exists()) {
          const data = counterDoc.data();
          // Reset check: if last update was not today, reset to 1
          const lastUpdate = data.lastUpdated?.toDate();
          const today = new Date();
          if (lastUpdate && 
              (lastUpdate.getDate() !== today.getDate() || 
               lastUpdate.getMonth() !== today.getMonth() || 
               lastUpdate.getFullYear() !== today.getFullYear())) {
            nextNumber = 1;
          } else {
            nextNumber = (data.currentNumber || 0) + 1;
          }
        }

        const queueNumber = `${category.prefix}-${nextNumber.toString().padStart(2, '0')}`;
        
        transaction.set(counterRef, {
          prefix: category.prefix,
          currentNumber: nextNumber,
          lastUpdated: serverTimestamp()
        });

        const queueRef = doc(collection(db, 'queues'));
        transaction.set(queueRef, {
          number: queueNumber,
          prefix: category.prefix,
          serviceName: category.name,
          status: 'waiting',
          createdAt: serverTimestamp(),
          transferHistory: []
        });

        return { number: queueNumber, service: category.name };
      });

      setLastTicket(result);
    } catch (err) {
      setError('Gagal mengambil antrean. Silakan periksa koneksi internet Anda atau hubungi petugas.');
      handleFirestoreError(err, OperationType.WRITE, 'queues/counters');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <header className="h-20 bg-emerald-800 text-white flex items-center justify-between px-8 shadow-md border-b-4 border-yellow-500">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-white/70 hover:text-white transition-colors font-bold uppercase text-xs tracking-widest bg-emerald-900/50 px-4 py-2 rounded-lg"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-white rounded-xl overflow-hidden p-1 shadow-inner">
             <img 
               src="/src/assets/images/regenerated_image_1778556313257.png" 
               alt="Logo Mahkamah Syar'iyah Jantho" 
               className="w-full h-full object-contain"
               referrerPolicy="no-referrer"
               onError={(e) => {
                 (e.target as HTMLImageElement).src = 'https://portal.mahkamahagung.go.id/images/logo_ma_gold.png';
               }}
             />
          </div>
          <div className="text-left">
            <h1 className="text-lg font-black leading-tight uppercase tracking-wider italic">Mahkamah Syar&apos;iyah Jantho</h1>
            <p className="text-[10px] opacity-80 uppercase tracking-widest font-bold">Kiosk Antrean Mandiri</p>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-8 flex flex-col gap-12">
        <section className="bg-white rounded-3xl shadow-sm border border-slate-200 p-10 flex flex-col items-center gap-10">
          <div className="text-center space-y-3">
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter uppercase italic">Silakan Pilih Layanan</h2>
            <div className="h-1 w-24 bg-yellow-500 mx-auto rounded-full"></div>
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Pilih salah satu kategori layanan di bawah ini</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {SERVICE_CATEGORIES.map((cat) => (
              <motion.button
                key={cat.prefix}
                whileHover={{ scale: 1.05, y: -5 }}
                whileTap={{ scale: 0.95 }}
                disabled={loading}
                onClick={() => takeQueue(cat)}
                className="relative overflow-hidden bg-slate-900 p-8 rounded-[2.5rem] border-b-4 border-emerald-500 shadow-xl transition-all text-left group"
              >
                <div className="flex flex-col h-full gap-8 relative z-10">
                  <div className={`w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-lg shadow-emerald-900/50`}>
                    <span className="text-3xl font-black italic">{cat.prefix}</span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-2xl font-black text-white group-hover:text-emerald-400 transition-colors uppercase tracking-tight italic">
                      {cat.name}
                    </h3>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Kategori Layanan {cat.prefix}</p>
                  </div>
                </div>
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                   <Ticket className="w-32 h-32 rotate-12" />
                </div>
              </motion.button>
            ))}
          </div>
        </section>
      </main>

      <AnimatePresence>
        {lastTicket && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 50 }}
              className="bg-white w-full max-w-md rounded-[3rem] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.3)] overflow-hidden border-b-[12px] border-emerald-600"
            >
              <div className="p-16 space-y-12 text-center">
                <div className="mx-auto w-24 h-24 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center shadow-inner">
                  <CheckCircle2 className="w-12 h-12" />
                </div>
                <div className="space-y-4">
                  <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-xs">Nomor Antrean Anda</p>
                  <h2 className="text-9xl font-black tracking-tighter text-emerald-900 italic leading-none">{lastTicket.number}</h2>
                </div>
                <div className="space-y-2">
                  <p className="text-xl font-black text-slate-900 uppercase italic leading-tight">{lastTicket.service}</p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Mahkamah Syar&apos;iyah Jantho</p>
                </div>
                <button
                  onClick={() => setLastTicket(null)}
                  className="w-full py-5 bg-emerald-800 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-emerald-900 transition-all shadow-lg active:scale-95"
                >
                  Ambil Tiket
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-red-950/80 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.8, y: 50 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 50 }}
              className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl overflow-hidden border-b-[12px] border-red-600"
            >
              <div className="p-12 space-y-8 text-center relative">
                <button 
                  onClick={() => setError(null)}
                  className="absolute top-6 right-6 text-slate-300 hover:text-slate-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
                <div className="mx-auto w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center shadow-inner">
                  <AlertCircle className="w-10 h-10" />
                </div>
                <div className="space-y-3">
                  <h3 className="text-2xl font-black text-slate-900 uppercase italic tracking-tight">Terjadi Kesalahan</h3>
                  <p className="text-slate-500 font-bold text-sm leading-relaxed uppercase tracking-wider">{error}</p>
                </div>
                <button
                  onClick={() => setError(null)}
                  className="w-full py-4 bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-lg active:scale-95"
                >
                  Tutup
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="h-12 bg-slate-800 text-slate-400 flex items-center justify-center px-8 text-[10px] font-bold tracking-widest uppercase border-t border-slate-700">
         Unit Pelayanan Terpadu Satu Pintu &bull; MS Jantho Digital Ecosystem
      </footer>
    </div>
  );
}
