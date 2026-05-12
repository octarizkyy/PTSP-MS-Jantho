/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { LayoutGrid, MonitorPlay, FileBarChart, HardDrive } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import KioskPage from './components/Kiosk';
import AdminDashboard from './components/Admin';
import DisplayPage from './components/Display';
import ReportsPage from './components/Reports';

type AppMode = 'landing' | 'kiosk' | 'admin' | 'display' | 'reports';

export default function App() {
  const [mode, setMode] = useState<AppMode>('landing');

  // Handle back button (simplified routing)
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      setMode(event.state?.mode || 'landing');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (newMode: AppMode) => {
    window.history.pushState({ mode: newMode }, '', `#${newMode}`);
    setMode(newMode);
  };

  const handleBack = () => {
    window.history.pushState({ mode: 'landing' }, '', '#landing');
    setMode('landing');
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans text-slate-800 selection:bg-emerald-100 flex flex-col">
      <AnimatePresence mode="wait">
        {mode === 'landing' && (
          <motion.main
            key="landing"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            className="flex flex-col items-center justify-center flex-1 p-4"
          >
            <div className="max-w-5xl w-full text-center space-y-16">
              <div className="space-y-4">
                <div className="inline-block p-4 bg-white rounded-3xl shadow-xl shadow-slate-200/50 mb-4">
                  <div className="w-24 h-24 flex items-center justify-center rounded-2xl overflow-hidden aspect-square">
                    <img 
                      src="/src/assets/images/regenerated_image_1778556313257.png" 
                      alt="Logo Mahkamah Syar'iyah Jantho" 
                      className="w-full h-full object-contain p-1"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://portal.mahkamahagung.go.id/images/logo_ma_gold.png';
                      }}
                    />
                  </div>
                </div>
                <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-emerald-900 uppercase italic">
                  Mahkamah Syar&apos;iyah Jantho
                </h1>
                <p className="text-sm font-bold text-slate-400 uppercase tracking-[0.4em] font-mono border-y border-slate-200 py-4 max-w-md mx-auto">
                  Sistem Antrian PTSP 
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 px-4">
                <MenuCard
                  title="Kiosk"
                  description="Pengambilan nomor antrean pengunjung"
                  icon={<LayoutGrid className="w-8 h-8" />}
                  onClick={() => navigateTo('kiosk')}
                  color="bg-emerald-700"
                />
                <MenuCard
                  title="Admin"
                  description="Dashboard petugas untuk melayani antrean"
                  icon={<HardDrive className="w-8 h-8" />}
                  onClick={() => navigateTo('admin')}
                  color="bg-slate-800"
                />
                <MenuCard
                  title="Display"
                  description="Monitor visual dan pengeras suara publik"
                  icon={<MonitorPlay className="w-8 h-8" />}
                  onClick={() => navigateTo('display')}
                  color="bg-yellow-500"
                />
                <MenuCard
                  title="Reports"
                  description="Laporan analitik dan evaluasi harian"
                  icon={<FileBarChart className="w-8 h-8" />}
                  onClick={() => navigateTo('reports')}
                  color="bg-emerald-600"
                />
              </div>

              <footer className="pt-12">
                <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase flex flex-col items-center gap-4">
                  <span className="w-1 h-8 bg-yellow-500"></span>
                  &copy; Mahkamah Syar&apos;iyah Jantho - Pelayanan Terpadu Satu Pintu
                </p>
              </footer>
            </div>
          </motion.main>
        )}

        {mode === 'kiosk' && <KioskPage onBack={handleBack} />}
        {mode === 'admin' && <AdminDashboard onBack={handleBack} />}
        {mode === 'display' && <DisplayPage onBack={handleBack} />}
        {mode === 'reports' && <ReportsPage onBack={handleBack} />}
      </AnimatePresence>
    </div>
  );
}

function MenuCard({
  title,
  description,
  icon,
  onClick,
  color,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  onClick: () => void;
  color: string;
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.05, y: -8 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="flex flex-col items-start p-8 bg-white rounded-[2rem] shadow-sm border border-slate-200 text-left transition-all hover:shadow-2xl hover:border-emerald-200 h-full group"
    >
      <div className={`p-5 rounded-2xl ${color} text-white mb-8 shadow-xl shadow-slate-200 group-hover:rotate-6 transition-transform`}>
        {icon}
      </div>
      <h3 className="text-xl font-black mb-2 text-slate-900 tracking-tight uppercase italic">{title}</h3>
      <p className="text-xs text-slate-400 leading-relaxed font-bold uppercase tracking-wider">
        {description}
      </p>
    </motion.button>
  );
}


