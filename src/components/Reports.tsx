/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, limit, where, Timestamp } from 'firebase/firestore';
import { QueueItem } from '../types';
import { SERVICE_CATEGORIES } from '../constants';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { FileBarChart, Clock, Users, Share2, CheckCircle2, ArrowLeft, PieChart as PieChartIcon, Calendar } from 'lucide-react';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1'];

export default function Reports({ onBack }: { onBack: () => void }) {
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [allQueues, setAllQueues] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const startOfDate = new Date(selectedDate);
    startOfDate.setHours(0, 0, 0, 0);
    
    const endOfDate = new Date(selectedDate);
    endOfDate.setHours(23, 59, 59, 999);

    const q = query(
      collection(db, 'queues'),
      where('createdAt', '>=', Timestamp.fromDate(startOfDate)),
      where('createdAt', '<=', Timestamp.fromDate(endOfDate)),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as QueueItem));
      setAllQueues(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'queues');
    });

    return () => unsubscribe();
  }, [selectedDate]);

  const stats = useMemo(() => {
    const finished = allQueues.filter(q => q.status === 'finished');
    
    const waitTimes = finished.map(q => {
      if (q.finishedAt && q.createdAt) {
        return (q.finishedAt.toMillis() - q.createdAt.toMillis()) / 60000;
      }
      return 0;
    }).filter(t => t > 0);

    const avgWait = waitTimes.length > 0 
      ? Math.round(waitTimes.reduce((a, b) => a + b, 0) / waitTimes.length) 
      : 0;

    const serviceLevel = allQueues.length > 0 
      ? Math.round((finished.length / allQueues.length) * 100) 
      : 0;

    return {
      total: allQueues.length,
      finished: finished.length,
      avgWait,
      serviceLevel: `${serviceLevel}%`
    };
  }, [allQueues]);

  const chartData = useMemo(() => {
    // Range from 08:00 to 16:00
    const hours = Array.from({ length: 10 }, (_, i) => 8 + i);
    const hourlyCounts: Record<number, number> = {};
    
    hours.forEach(h => hourlyCounts[h] = 0);
    
    allQueues.forEach(q => {
      if (q.createdAt) {
        const hour = q.createdAt.toDate().getHours();
        if (hourlyCounts[hour] !== undefined) {
          hourlyCounts[hour]++;
        }
      }
    });

    return hours.map(h => ({
      hour: `${h.toString().padStart(2, '0')}:00`,
      count: hourlyCounts[h]
    }));
  }, [allQueues]);

  const exportToCSV = () => {
    if (allQueues.length === 0) return;

    const headers = ['Nomor', 'Layanan', 'Status', 'Dibuat', 'Dipanggil', 'Selesai', 'Loket'];
    const rows = allQueues.map(q => [
      q.number,
      q.serviceName,
      q.status,
      q.createdAt?.toDate().toLocaleString('id-ID') || '',
      q.calledAt?.toDate().toLocaleString('id-ID') || '',
      q.finishedAt?.toDate().toLocaleString('id-ID') || '',
      q.loketId || '-'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    const date = selectedDate;
    
    link.setAttribute('href', url);
    link.setAttribute('download', `antrean-report-${date}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const distributionData = useMemo(() => {
    const counts: Record<string, number> = {};
    allQueues.forEach(q => {
      counts[q.serviceName] = (counts[q.serviceName] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [allQueues]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center font-sans">
        <p className="text-xs font-black uppercase tracking-[0.5em] text-slate-400 animate-pulse">Synchronizing Intelligence...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <header className="h-16 bg-emerald-800 text-white flex items-center justify-between px-8 shadow-md border-b-4 border-yellow-500 sticky top-0 z-40">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="w-10 h-10 bg-white rounded-lg p-0.5 shadow-md flex items-center justify-center overflow-hidden active:scale-95 transition-transform">
             <img 
               src="/logo.png" 
               alt="Logo" 
               className="w-full h-full object-contain"
               referrerPolicy="no-referrer"
               onError={(e) => {
                 (e.target as HTMLImageElement).src = 'https://portal.mahkamahagung.go.id/images/logo_ma_gold.png';
               }}
             />
          </button>
          <div className="h-6 w-[1px] bg-white/20"></div>
          <div>
            <h1 className="text-sm font-black uppercase tracking-wider italic leading-none">Mahkamah Syar&apos;iyah Jantho</h1>
            <p className="text-[10px] opacity-70 uppercase tracking-widest font-bold">Analytics & Intelligence Report</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <FileBarChart className="w-5 h-5 text-yellow-500" />
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-100">Live Data Sync</span>
        </div>
      </header>

      <main className="flex-1 max-w-[1400px] mx-auto w-full p-8 space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-200">
           <div className="space-y-2">
             <h2 className="text-5xl font-black tracking-tighter uppercase italic text-emerald-950">Statistik Pelayanan</h2>
             <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-xs">Pantau performa unit dan tingkat kepuasan</p>
           </div>
           <div className="flex items-center bg-slate-100 p-2 rounded-2xl gap-3">
             <div className="flex items-center gap-3 px-4 py-2">
               <Calendar className="w-5 h-5 text-emerald-800" />
               <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Pilih Tanggal</span>
             </div>
             <input 
               type="date" 
               value={selectedDate}
               onChange={(e) => setSelectedDate(e.target.value)}
               className="bg-white px-6 py-2 rounded-xl text-sm font-bold text-emerald-900 border-none focus:ring-2 focus:ring-emerald-500 outline-none shadow-sm cursor-pointer"
             />
           </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
           <StatCard label="Total Antrean" value={stats.total} icon={<Users />} trend="+12%" />
           <StatCard label="Terselesaikan" value={stats.finished} icon={<CheckCircle2 />} color="emerald" />
           <StatCard label="Waktu Tunggu Rata" value={`${stats.avgWait} m`} icon={<Clock />} color="yellow" />
           <StatCard label="Tingkat Layanan" value={stats.serviceLevel} icon={<Share2 />} color="slate" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
           <div className="lg:col-span-8 bg-white rounded-[3.5rem] p-10 shadow-sm border border-slate-200 space-y-8">
              <div className="flex justify-between items-center">
                 <h3 className="text-sm font-black uppercase tracking-[0.3em] text-slate-400">Volume Antrean per Jam</h3>
                 <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                       <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                       <span className="text-[10px] uppercase font-bold text-slate-400">Total</span>
                    </div>
                 </div>
              </div>
              <div className="h-[400px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="hour" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 800}} 
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 800}} 
                    />
                    <Tooltip 
                      contentStyle={{borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', padding: '15px'}}
                      labelStyle={{fontWeight: 900, marginBottom: '5px', textTransform: 'uppercase', fontSize: '10px'}}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="count" 
                      stroke="#059669" 
                      strokeWidth={4} 
                      fillOpacity={1} 
                      fill="url(#colorCount)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
           </div>

           <div className="lg:col-span-4 bg-slate-900 rounded-[3.5rem] p-10 shadow-2xl relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 p-8 opacity-10">
                 <PieChartIcon className="w-40 h-40 text-emerald-400 rotate-12" />
              </div>
              
              <div className="relative z-10 space-y-2">
                 <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white/50">Sebaran Layanan</h3>
                 <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Berdasarkan Kategori</p>
              </div>

              <div className="h-64 mt-8 relative z-10">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={distributionData}
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {distributionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-4 relative z-10 pt-8 border-t border-white/5 mt-auto">
                 {distributionData.map((item, i) => (
                    <div key={item.name} className="flex items-center justify-between">
                       <div className="flex items-center gap-3">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                          <span className="text-[10px] font-black uppercase text-white/70 tracking-tight">{item.name.slice(0, 20)}...</span>
                       </div>
                       <span className="text-xs font-black text-white italic">{item.value}</span>
                    </div>
                 ))}
              </div>
           </div>
        </div>

        <section className="bg-white rounded-[2.5rem] shadow-sm border border-slate-200 overflow-hidden">
           <div className="bg-slate-50 px-8 py-6 border-b flex justify-between items-center">
              <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Detail Transaksi Terbaru</h3>
              <button 
                onClick={exportToCSV}
                className="text-[10px] font-black uppercase tracking-widest text-emerald-600 hover:text-emerald-800 transition-colors bg-emerald-50 px-4 py-2 rounded-xl"
              >
                Export CSV
              </button>
           </div>
           <div className="overflow-x-auto">
              <table className="w-full text-left">
                 <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50">
                       <th className="px-8 py-5 text-[9px] font-black uppercase tracking-widest text-slate-400">Nomor</th>
                       <th className="px-8 py-5 text-[9px] font-black uppercase tracking-widest text-slate-400">Layanan</th>
                       <th className="px-8 py-5 text-[9px] font-black uppercase tracking-widest text-slate-400">Status</th>
                       <th className="px-8 py-5 text-[9px] font-black uppercase tracking-widest text-slate-400">Dibuat</th>
                       <th className="px-8 py-5 text-[9px] font-black uppercase tracking-widest text-slate-400">Selesai</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-50">
                    {allQueues.slice(0, 10).map((q) => (
                       <tr key={q.id} className="hover:bg-slate-50 transition-colors group">
                          <td className="px-8 py-5 text-xl font-black italic text-emerald-950 group-hover:translate-x-2 transition-transform">{q.number}</td>
                          <td className="px-8 py-5 text-[10px] font-black uppercase text-slate-600 italic tracking-tight">{q.serviceName}</td>
                          <td className="px-8 py-5">
                             <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${q.status === 'finished' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                                {q.status}
                             </span>
                          </td>
                          <td className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase">{q.createdAt?.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                          <td className="px-8 py-5 text-[10px] font-bold text-slate-400 uppercase">{q.finishedAt ? q.finishedAt.toDate().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                       </tr>
                    ))}
                 </tbody>
              </table>
           </div>
        </section>
      </main>

      <footer className="h-12 bg-slate-800 text-slate-400 flex items-center justify-center px-8 text-[10px] font-bold tracking-widest uppercase border-t border-slate-700">
         Data Insights Powered by MS Jantho Digital Engine &bull; Confidential
      </footer>
    </div>
  );
}

function StatCard({ label, value, icon, trend, color = 'emerald' }: { label: string, value: string | number, icon: React.ReactNode, trend?: string, color?: 'emerald' | 'yellow' | 'slate' }) {
  const colorStyles = {
    emerald: 'bg-emerald-600 text-white',
    yellow: 'bg-yellow-500 text-white',
    slate: 'bg-slate-900 text-white',
  };

  return (
    <div className="bg-white p-8 rounded-[3rem] shadow-sm border border-slate-200 relative overflow-hidden group hover:shadow-xl transition-all hover:translate-y-[-4px]">
      <div className="flex justify-between items-start mb-6">
        <div className={`p-4 rounded-2xl ${colorStyles[color]} shadow-lg group-hover:rotate-12 transition-transform`}>
          {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' })}
        </div>
        {trend && (
          <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">{trend}</span>
        )}
      </div>
      <div className="space-y-1">
        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">{label}</h4>
        <p className="text-4xl font-black text-slate-900 italic tracking-tighter">{value}</p>
      </div>
      <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-[0.08] transition-opacity">
         {React.cloneElement(icon as React.ReactElement, { className: 'w-32 h-32' })}
      </div>
    </div>
  );
}
