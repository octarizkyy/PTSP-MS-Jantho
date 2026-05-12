/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { QueueItem } from '../types';
import { LOKETS, SERVICE_CATEGORIES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import { Play, RotateCcw, Share2, CheckCircle, Ban, ArrowRightLeft, User, LayoutDashboard, LogOut, LayoutGrid } from 'lucide-react';

export default function Admin({ onBack }: { onBack: () => void }) {
  const [selectedLoketId, setSelectedLoketId] = useState<string | null>(null);
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState<QueueItem | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  useEffect(() => {
    if (!selectedLoketId) return;

    // Start of today
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    // Listen for all tickets today to calculate system-wide stats
    const q = query(
      collection(db, 'queues'),
      where('createdAt', '>=', startOfDay)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allQueues = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as QueueItem));
      // Sort by createdAt
      allQueues.sort((a, b) => (a.createdAt?.toMillis() || 0) - (b.createdAt?.toMillis() || 0));
      setQueues(allQueues);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queues');
    });

    return () => unsubscribe();
  }, [selectedLoketId]);

  const stats = React.useMemo(() => {
    const finished = queues.filter(q => q.status === 'finished');
    const called = queues.filter(q => q.calledAt);
    
    // Avg Service Time (calledAt to finishedAt)
    const finishedWithTimes = finished.filter(q => q.calledAt && q.finishedAt);
    const totalServiceMinutes = finishedWithTimes.reduce((acc, q) => {
      const duration = q.finishedAt.toMillis() - q.calledAt.toMillis();
      return acc + (duration / 60000); // convert to minutes
    }, 0);
    
    const avgTime = finishedWithTimes.length > 0 
      ? Math.round(totalServiceMinutes / finishedWithTimes.length) 
      : 0;

    // Efficiency: (Finished / (Finished + Skipped)) * 100
    const skipped = queues.filter(q => q.status === 'skipped').length;
    const finishedCount = finished.length;
    const efficiency = (finishedCount + skipped) > 0
      ? Math.round((finishedCount / (finishedCount + skipped)) * 100)
      : 100;

    return {
      finished: finishedCount,
      avgTime,
      efficiency
    };
  }, [queues]);

  const updateStatus = async (queueId: string, status: QueueItem['status']) => {
    setLoading(true);
    try {
      const updateData: any = { status };
      if (status === 'calling') {
        updateData.calledAt = serverTimestamp();
        updateData.loketId = selectedLoketId;
      } else if (status === 'finished') {
        updateData.finishedAt = serverTimestamp();
      }
      
      await updateDoc(doc(db, 'queues', queueId), updateData);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `queues/${queueId}`);
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async (queue: QueueItem, targetCategory: typeof SERVICE_CATEGORIES[0]) => {
    setLoading(true);
    try {
      await updateDoc(doc(db, 'queues', queue.id), {
        status: 'waiting',
        serviceName: targetCategory.name,
        prefix: targetCategory.prefix,
        loketId: null, // Return to queue for any loket handling that category
        transferHistory: arrayUnion({
          fromService: queue.serviceName,
          toService: targetCategory.name,
          timestamp: new Date()
        })
      });
      setShowTransferModal(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `queues/${queue.id}`);
    } finally {
      setLoading(false);
    }
  };

  const resetDailyQueue = async () => {
    setLoading(true);
    try {
      // 1. Reset all counters to 0
      const counterPromises = SERVICE_CATEGORIES.map(cat => 
        updateDoc(doc(db, 'counters', cat.prefix), {
          currentNumber: 0,
          lastUpdated: serverTimestamp()
        })
      );

      // 2. Archive/Skip all today's pending tickets
      const unfinishedQueues = queues.filter(q => ['waiting', 'calling', 'serving'].includes(q.status));
      const queuePromises = unfinishedQueues.map(q => 
        updateDoc(doc(db, 'queues', q.id), {
          status: 'skipped',
          finishedAt: serverTimestamp()
        })
      );

      await Promise.all([...counterPromises, ...queuePromises]);
      setShowResetConfirm(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'system/reset');
    } finally {
      setLoading(false);
    }
  };

  if (!selectedLoketId) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-8">
        <div className="max-w-2xl w-full bg-white rounded-[3rem] shadow-2xl overflow-hidden border-b-[12px] border-emerald-800">
          <div className="p-12 space-y-12">
            <div className="text-center space-y-3">
              <h1 className="text-4xl font-black tracking-tighter uppercase italic text-emerald-900 leading-none">Operational Panel</h1>
              <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-xs">Akses Konsol Petugas PTSP</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {LOKETS.map((loket) => (
                <button
                  key={loket.id}
                  onClick={() => setSelectedLoketId(loket.id)}
                  className="p-6 bg-slate-50 border-2 border-transparent rounded-[2rem] hover:border-emerald-500 hover:bg-emerald-50 text-left transition-all group relative overflow-hidden"
                >
                  <div className="relative z-10">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-slate-400 group-hover:text-emerald-600 mb-1">Pilih Unit</p>
                    <p className="text-xl font-black text-slate-800 italic uppercase">{loket.name}</p>
                  </div>
                  <LayoutDashboard className="absolute bottom-[-10px] right-[-10px] w-20 h-20 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity" />
                </button>
              ))}
            </div>
            <button 
              onClick={onBack} 
              className="w-full py-4 text-slate-400 hover:text-slate-900 font-black text-xs uppercase tracking-[0.3em] transition-colors border-t border-slate-100 mt-8"
            >
               &larr; Batalkan / Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentServing = queues.find(q => q.loketId === selectedLoketId && (q.status === 'serving' || q.status === 'calling'));
  const waitingQueues = queues.filter(q => q.status === 'waiting');

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <header className="h-16 bg-emerald-800 text-white flex items-center justify-between px-8 shadow-md border-b-4 border-yellow-500 sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-white rounded-lg p-0.5 shadow-lg overflow-hidden flex items-center justify-center">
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
          <div>
            <h1 className="text-sm font-black uppercase tracking-wider italic leading-none">Mahkamah Syar&apos;iyah Jantho</h1>
            <p className="text-[10px] opacity-70 uppercase tracking-widest font-bold">Operational Console</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
           <div className="hidden md:flex items-center gap-2">
             <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse shadow-[0_0_8px_rgba(74,222,128,0.5)]"></div>
             <span className="text-[10px] font-black uppercase tracking-widest text-emerald-100">System Online</span>
           </div>
           <button 
             onClick={() => setShowResetConfirm(true)}
             className="px-4 py-2 bg-yellow-500/10 hover:bg-yellow-500 text-yellow-500 hover:text-emerald-950 rounded-lg text-xs font-black uppercase tracking-widest transition-all border border-yellow-500/20"
           >
             Reset Hari Ini
           </button>
           <button 
             onClick={() => setSelectedLoketId(null)}
             className="px-4 py-2 bg-emerald-900/50 hover:bg-red-600 rounded-lg text-xs font-black uppercase tracking-widest transition-all"
           >
             Log Out
           </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] mx-auto w-full p-6 grid grid-cols-12 gap-6">
        
        {/* Left Column: Priority Interaction */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-6">
          <section className="bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden flex flex-col">
             <div className="bg-slate-50 px-8 py-4 border-b flex justify-between items-center">
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Current Transaction</h3>
                {currentServing && (
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-[9px] font-black rounded-lg uppercase tracking-widest">
                      ID: {currentServing.id.slice(-6).toUpperCase()}
                    </span>
                  </div>
                )}
             </div>

             <div className="flex-1 p-12 flex flex-col items-center justify-center relative min-h-[500px]">
                {currentServing ? (
                   <div className="w-full text-center space-y-16">
                      <div className="space-y-4">
                         <p className="text-emerald-600 font-black uppercase tracking-[0.5em] text-xs">Nomor Antrean</p>
                         <h2 className="text-[12rem] font-black tracking-tighter text-emerald-950 leading-none italic">{currentServing.number}</h2>
                         <div className="inline-block px-12 py-3 bg-slate-900 text-white rounded-2xl text-xl font-black uppercase tracking-widest italic mt-8 shadow-2xl">
                           {currentServing.serviceName}
                         </div>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto w-full">
                         <ActionButton 
                           icon={<RotateCcw className="w-6 h-6" />} 
                           label="Recall" 
                           onClick={() => updateStatus(currentServing.id, 'calling')}
                           disabled={loading}
                         />
                         <ActionButton 
                           icon={<Ban className="w-6 h-6" />} 
                           label="Skip" 
                           onClick={() => updateStatus(currentServing.id, 'skipped')}
                           variant="danger"
                           disabled={loading}
                         />
                         <ActionButton 
                           icon={<ArrowRightLeft className="w-6 h-6" />} 
                           label="Transfer" 
                           onClick={() => setShowTransferModal(currentServing)}
                           variant="warning"
                           disabled={loading}
                         />
                         <ActionButton 
                           icon={<CheckCircle className="w-6 h-6" />} 
                           label="Selesai" 
                           onClick={() => updateStatus(currentServing.id, 'finished')}
                           variant="success"
                           disabled={loading}
                         />
                      </div>
                   </div>
                ) : (
                  <div className="text-center space-y-8 max-w-sm">
                     <div className="w-24 h-24 bg-slate-100 rounded-[2rem] flex items-center justify-center mx-auto text-slate-300">
                        <User className="w-12 h-12" />
                     </div>
                     <div className="space-y-3">
                        <h4 className="text-2xl font-black text-slate-800 uppercase italic tracking-tight">Menunggu Panggilan</h4>
                        <p className="text-xs font-bold text-slate-400 leading-relaxed uppercase tracking-wider">Silakan tekan tombol panggil pada daftar tunggu untuk memulai pelayanan</p>
                     </div>
                  </div>
                )}
             </div>
          </section>

          {/* Quick Stats Panel */}
          <section className="bg-emerald-900 rounded-3xl p-8 text-white grid grid-cols-3 gap-8 shadow-xl shadow-emerald-900/40">
             <div className="space-y-1 border-l-2 border-emerald-500 pl-6">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Selesai Hari Ini</p>
                <p className="text-3xl font-black italic">{stats.finished}</p>
             </div>
             <div className="space-y-1 border-l-2 border-emerald-500 pl-6">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Avg Time</p>
                <p className="text-3xl font-black italic">{stats.avgTime} <span className="text-xs opacity-50 uppercase tracking-tighter">mins</span></p>
             </div>
             <div className="space-y-1 border-l-2 border-emerald-500 pl-6">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Efisiensi</p>
                <p className="text-3xl font-black italic">{stats.efficiency}<span className="text-xs opacity-50 uppercase tracking-tighter">%</span></p>
             </div>
          </section>
        </div>

        {/* Right Column: Waiting List Component */}
        <aside className="col-span-12 lg:col-span-4 flex flex-col gap-6">
           <div className="bg-slate-900 rounded-[2.5rem] p-8 flex-1 flex flex-col shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-10">
                 <LayoutGrid className="w-40 h-40 text-emerald-400 rotate-12" />
              </div>

              <div className="relative z-10 flex flex-col h-full gap-8">
                 <div className="flex justify-between items-center bg-white/5 p-4 rounded-2xl border border-white/10">
                    <h4 className="text-xs font-black text-white uppercase tracking-[0.3em]">Waiting List</h4>
                    <span className="bg-emerald-500 text-emerald-950 px-3 py-1 rounded-lg text-xs font-black uppercase">{waitingQueues.length}</span>
                 </div>

                 <div className="flex-1 space-y-4 overflow-y-auto pr-2 scrollbar-none">
                    {waitingQueues.map((q) => (
                      <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        key={q.id} 
                        className="bg-white/5 border border-white/10 p-5 rounded-3xl flex items-center justify-between group hover:bg-white/10 transition-all hover:border-emerald-500/50"
                      >
                         <div className="flex items-center gap-6">
                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl italic text-white shadow-xl ${SERVICE_CATEGORIES.find(c => c.prefix === q.prefix)?.color || 'bg-slate-700'}`}>
                               {q.prefix}
                            </div>
                            <div>
                               <p className="text-2xl font-black tracking-tight text-white italic">{q.number}</p>
                               <p className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">{q.serviceName.slice(0, 20)}...</p>
                            </div>
                         </div>
                         <button 
                           disabled={loading || !!currentServing}
                           onClick={() => updateStatus(q.id, 'calling')}
                           className={`p-4 rounded-2xl transition-all ${!!currentServing ? 'bg-white/5 text-white/20' : 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/20'}`}
                         >
                           <Play className="w-5 h-5 fill-current" />
                         </button>
                      </motion.div>
                    ))}
                    {waitingQueues.length === 0 && (
                      <div className="flex-1 flex flex-col items-center justify-center opacity-30 space-y-4 py-20">
                         <Ban className="w-12 h-12" />
                         <p className="text-[10px] uppercase font-black tracking-widest">Kosong</p>
                      </div>
                    )}
                 </div>
              </div>
           </div>
        </aside>
      </main>

      {/* Transfer Modal Overrides */}
      <AnimatePresence>
        {showTransferModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/90 backdrop-blur-md"
          >
             <motion.div
               initial={{ scale: 0.9, y: 30 }}
               animate={{ scale: 1, y: 0 }}
               exit={{ scale: 0.9, y: 30 }}
               className="bg-white w-full max-w-xl rounded-[3rem] shadow-2xl p-12 border-b-[16px] border-yellow-500"
             >
                <div className="text-center mb-12 space-y-3">
                   <h3 className="text-3xl font-black tracking-tighter uppercase italic text-emerald-950 leading-none">Antrean Transfer</h3>
                   <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Pindahkan nomor <span className="text-emerald-600 font-black">{showTransferModal.number}</span> ke unit spesifik</p>
                </div>

                <div className="grid grid-cols-1 gap-3 max-h-[400px] overflow-y-auto pr-2">
                   {SERVICE_CATEGORIES.map(cat => (
                     <button
                       key={cat.prefix}
                       onClick={() => handleTransfer(showTransferModal, cat)}
                       disabled={loading}
                       className="flex items-center justify-between p-6 bg-slate-50 rounded-[2rem] hover:bg-emerald-50 transition-all border-2 border-transparent hover:border-emerald-200 group"
                     >
                        <div className="flex items-center gap-6">
                           <div className={`w-12 h-12 rounded-xl ${cat.color} text-white flex items-center justify-center font-black italic`}>
                              {cat.prefix}
                           </div>
                           <span className="font-black uppercase italic text-slate-800 tracking-tight">{cat.name}</span>
                        </div>
                        <ArrowRightLeft className="w-5 h-5 text-emerald-300 opacity-0 group-hover:opacity-100 transition-all group-hover:translate-x-2" />
                     </button>
                   ))}
                </div>

                <button 
                  onClick={() => setShowTransferModal(null)}
                  className="w-full mt-10 p-5 bg-slate-900 text-white font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-slate-800 transition-all shadow-xl"
                >
                  Batal
                </button>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showResetConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-red-950/90 backdrop-blur-md"
          >
             <motion.div
               initial={{ scale: 0.9, y: 30 }}
               animate={{ scale: 1, y: 0 }}
               exit={{ scale: 0.9, y: 30 }}
               className="bg-white w-full max-w-md rounded-[3rem] shadow-2xl p-12 border-b-[16px] border-red-600"
             >
                <div className="text-center mb-10 space-y-6">
                   <div className="w-20 h-20 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                      <RotateCcw className="w-10 h-10" />
                   </div>
                   <div className="space-y-2">
                      <h3 className="text-2xl font-black tracking-tighter uppercase italic text-slate-900 leading-none">Konfirmasi Reset</h3>
                      <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] leading-relaxed">
                        Tindakan ini akan mereset nomor antrean ke 1 dan mengarsipkan semua antrean aktif saat ini.
                      </p>
                   </div>
                </div>

                <div className="grid grid-cols-1 gap-3">
                   <button
                     onClick={resetDailyQueue}
                     disabled={loading}
                     className="w-full p-5 bg-red-600 text-white font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-red-700 transition-all shadow-xl active:scale-95 disabled:opacity-50"
                   >
                     {loading ? 'Processing...' : 'Ya, Reset Sekarang'}
                   </button>
                   <button 
                     onClick={() => setShowResetConfirm(false)}
                     disabled={loading}
                     className="w-full p-5 bg-slate-100 text-slate-400 font-black uppercase tracking-[0.2em] rounded-2xl hover:bg-slate-200 transition-all active:scale-95"
                   >
                     Batal
                   </button>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="h-10 bg-slate-800 text-slate-400 flex items-center justify-between px-8 text-[10px] font-bold tracking-widest uppercase border-t border-slate-700">
         <div className="flex gap-6">
            <span>KIOSK STATUS: ACTIVE</span>
            <span>VOICE: READY</span>
         </div>
         <div>MS Jantho v2.4.1</div>
      </footer>
    </div>
  );
}

function ActionButton({ icon, label, onClick, variant = 'primary', disabled = false }: { icon: React.ReactNode, label: string, onClick: () => void, variant?: 'primary' | 'danger' | 'success' | 'warning', disabled?: boolean }) {
  const styles = {
    primary: 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-600 hover:text-white hover:border-emerald-600',
    danger: 'bg-red-50 text-red-600 border-red-100 hover:bg-red-600 hover:text-white hover:border-red-600',
    success: 'bg-emerald-800 text-white border-emerald-900 hover:bg-emerald-950',
    warning: 'bg-yellow-50 text-yellow-700 border-yellow-100 hover:bg-yellow-500 hover:text-white hover:border-yellow-500',
  };

  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`flex flex-col items-center gap-4 p-8 rounded-[2.5rem] border-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed group shadow-sm hover:shadow-xl ${styles[variant]}`}
    >
      <div className="p-4 rounded-2xl bg-white/50 group-hover:bg-white/20 shadow-inner group-hover:rotate-12 transition-transform">
        {icon}
      </div>
      <span className="text-[10px] font-black uppercase tracking-[0.2em]">{label}</span>
    </button>
  );
}
