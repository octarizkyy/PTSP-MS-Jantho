/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, where, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { QueueItem } from '../types';
import { LOKETS, SERVICE_CATEGORIES } from '../constants';
import { motion, AnimatePresence } from 'motion/react';
import { Volume2, Monitor as MonitorIcon, Clock } from 'lucide-react';

export default function Display({ onBack }: { onBack: () => void }) {
  const [activeQueues, setActiveQueues] = useState<Record<string, QueueItem>>({});
  const [lastCalled, setLastCalled] = useState<QueueItem | null>(null);
  const audioQueueRef = useRef<QueueItem[]>([]);
  const isSpeakingRef = useRef(false);

  useEffect(() => {
    const q = query(
      collection(db, 'queues'),
      where('status', 'in', ['calling', 'serving']),
      // orderBy('calledAt', 'desc') - note: sorting in memory to avoid index requirements
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as QueueItem));
      // Sort in memory by calledAt or createdAt
      allData.sort((a, b) => (b.calledAt?.toMillis() || b.createdAt?.toMillis() || 0) - (a.calledAt?.toMillis() || a.createdAt?.toMillis() || 0));

      const queues: Record<string, QueueItem> = {};
      allData.forEach((data) => {
        if (data.loketId) {
          // Keep only the latest for each loket (since it's sorted desc, first one is latest)
          if (!queues[data.loketId]) {
            queues[data.loketId] = data;
          }
        }
      });
      setActiveQueues(queues);

      // Trigger audio update
      const newlyCalling = allData.filter(q => q.status === 'calling');
      
      if (newlyCalling.length > 0) {
        const latest = newlyCalling[0];
        setLastCalled(prev => {
          if (!prev || prev.id !== latest.id || prev.calledAt?.toMillis() !== latest.calledAt?.toMillis()) {
            addToAudioQueue(latest);
            return latest;
          }
          return prev;
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queues');
    });

    return () => unsubscribe();
  }, []);

  const addToAudioQueue = (queue: QueueItem) => {
    audioQueueRef.current.push(queue);
    processAudioQueue();
  };

  const processAudioQueue = async () => {
    if (isSpeakingRef.current || audioQueueRef.current.length === 0) return;

    isSpeakingRef.current = true;
    const next = audioQueueRef.current.shift();
    if (next) {
      await speak(next);
    }
    isSpeakingRef.current = false;
    processAudioQueue();
  };

  const speak = (queue: QueueItem) => {
    return new Promise<void>((resolve) => {
      const utterance = new SpeechSynthesisUtterance();
      // Format number for TTS (e.g., C-12 -> C 12)
      const numPart = queue.number.split('-')[1];
      const prefix = queue.number.split('-')[0];
      const loketName = LOKETS.find(l => l.id === queue.loketId)?.name || 'Loket';
      
      utterance.text = `Nomor antrean ${prefix}, ${parseInt(numPart)}, silakan menuju ${loketName}`;
      utterance.lang = 'id-ID';
      utterance.rate = 0.9;
      utterance.onend = () => resolve();
      window.speechSynthesis.speak(utterance);
    });
  };

  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col p-8 overflow-hidden font-sans">
      {/* Header: Brand & Identity */}
      <header className="h-20 bg-emerald-800 text-white flex items-center justify-between px-10 shadow-md border-b-4 border-yellow-500 rounded-3xl mb-8">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center p-1.5 text-emerald-800 shadow-lg active:scale-95 transition-transform overflow-hidden">
             <img 
               src="/src/assets/images/regenerated_image_1778556313257.png" 
               alt="Logo Mahkamah Syar'iyah Jantho" 
               className="w-full h-full object-contain"
               referrerPolicy="no-referrer"
               onError={(e) => {
                 (e.target as HTMLImageElement).src = 'https://portal.mahkamahagung.go.id/images/logo_ma_gold.png';
               }}
             />
          </button>
          <div>
            <h1 className="text-xl font-black leading-tight uppercase tracking-wider italic">Mahkamah Syar&apos;iyah Jantho</h1>
            <p className="text-[10px] opacity-80 uppercase tracking-widest font-bold">Sistem Antrean PTSP Terintegrasi</p>
          </div>
        </div>
        <div className="flex items-center gap-8">
          <div className="text-right">
            <p className="text-xs font-black uppercase tracking-widest">{time.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            <p className="text-[10px] opacity-70 uppercase font-bold">{time.toLocaleTimeString('id-ID')}</p>
          </div>
          <div className="h-10 w-[1px] bg-white/20"></div>
          <div className="flex items-center gap-3">
             <div className="w-10 h-10 bg-emerald-700/50 rounded-xl flex items-center justify-center">
                <Volume2 className="w-5 h-5 animate-pulse" />
             </div>
             <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-100">Voice Ready</span>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <main className="flex-1 grid grid-cols-12 gap-8 px-4">
        {/* Left: Priority Monitor */}
        <section className="col-span-8 flex flex-col gap-6">
          <div className="flex-1 bg-white rounded-[3rem] shadow-2xl border-4 border-emerald-800/10 p-12 flex flex-col items-center justify-center relative overflow-hidden">
             {/* Decorative Background Element */}
             <div className="absolute top-0 right-0 p-12 opacity-[0.03] scale-150 rotate-12">
                <MonitorIcon className="w-[40rem] h-[40rem]" />
             </div>
             
             <AnimatePresence mode="wait">
               {lastCalled ? (
                 <motion.div
                   key={lastCalled.id + (lastCalled.calledAt?.toMillis() || 0)}
                   initial={{ opacity: 0, scale: 0.9 }}
                   animate={{ opacity: 1, scale: 1 }}
                   exit={{ opacity: 0, scale: 1.1 }}
                   className="text-center space-y-16 relative z-10"
                 >
                   <div className="space-y-6">
                     <div className="inline-block px-10 py-3 bg-slate-900 text-white rounded-full text-2xl font-black uppercase tracking-[0.4em] italic mb-4">Panggilan Antrean</div>
                     <h2 className="text-[18rem] font-black leading-none tracking-tighter text-emerald-900 italic antialiased">{lastCalled.number}</h2>
                   </div>
                   <div className="bg-yellow-500 text-white rounded-[2rem] py-8 px-16 inline-block shadow-[0_20px_50px_rgba(234,179,8,0.4)]">
                     <p className="text-5xl font-black uppercase tracking-widest italic leading-none">
                       {LOKETS.find(l => l.id === lastCalled.loketId)?.name || 'LOKET TUJUAN'}
                     </p>
                   </div>
                 </motion.div>
               ) : (
                 <div className="text-center space-y-6 opacity-20 relative z-10">
                    <div className="w-32 h-32 bg-slate-200 rounded-full flex items-center justify-center mx-auto">
                        <MonitorIcon className="w-16 h-16" />
                    </div>
                    <p className="text-3xl font-black uppercase tracking-[0.5em] italic">Standby Mode</p>
                 </div>
               )}
             </AnimatePresence>
          </div>
        </section>

        {/* Right: Counter Grid */}
        <aside className="col-span-4 grid grid-rows-3 gap-6">
           {LOKETS.map(loket => {
             const queue = activeQueues[loket.id];
             const category = SERVICE_CATEGORIES.find(c => c.prefix === queue?.prefix);
             
             return (
               <div key={loket.id} className={`bg-slate-900 rounded-[2.5rem] p-10 flex flex-col justify-between transition-all relative overflow-hidden border-b-8 border-transparent ${queue?.status === 'calling' ? 'ring-8 ring-yellow-500 bg-emerald-950 border-yellow-500' : ''}`}>
                  <div className="flex justify-between items-start relative z-10">
                     <span className="text-xl font-black uppercase tracking-widest text-slate-500 italic">{loket.name}</span>
                     {category && <span className={`w-4 h-4 rounded-full ${category.color} shadow-[0_0_15px_currentColor] animate-pulse`} />}
                  </div>
                  <div className="space-y-2 relative z-10">
                    <span className={`text-8xl font-black leading-none tracking-tighter italic ${queue ? (queue.status === 'calling' ? 'text-yellow-400' : 'text-emerald-400') : 'text-slate-800'}`}>
                      {queue ? queue.number : '---'}
                    </span>
                    {queue && (
                      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest truncate">
                        {queue.serviceName}
                      </p>
                    )}
                  </div>
                  <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                     <div className="text-white font-black text-4xl italic uppercase text-right leading-tight max-w-[200px]">{loket.name}</div>
                  </div>
               </div>
             )
           })}
        </aside>
      </main>

      {/* Footer Info */}
      <footer className="h-12 bg-slate-800 text-slate-400 flex items-center justify-between px-10 text-[10px] font-bold tracking-widest uppercase border-t border-slate-700 mt-8 rounded-full">
        <div className="flex gap-10">
           {SERVICE_CATEGORIES.map(cat => (
             <div key={cat.prefix} className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${cat.color} shadow-sm`} />
                <span className="text-white/40">{cat.prefix} {cat.name}</span>
             </div>
           ))}
        </div>
        <div className="flex items-center gap-3 opacity-50">
           <span>DISPLAY_ID: MS Jantho</span>
           <div className="h-4 w-[1px] bg-white/10"></div>
           <span>v2.4.1</span>
        </div>
      </footer>
    </div>
  );
}
