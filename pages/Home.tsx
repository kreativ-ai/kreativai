
import React from 'react';

export const HomePage = ({ isDarkMode, themeColor, onNavigate }: any) => {
  const textColor = isDarkMode ? "text-white" : "text-gray-900";
  const subTextColor = isDarkMode ? "text-gray-400" : "text-gray-500";
  const cardBg = isDarkMode ? "bg-neutral-900 border-neutral-800" : "bg-white border-gray-100";

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
      
      {/* Hero Section - Gradient adjusted for logo contrast */}
      <div className={`relative rounded-3xl overflow-hidden p-8 md:p-12 ${themeColor === 'emerald' ? 'bg-gradient-to-br from-[#00150f] via-[#063328] to-black' : 'bg-gradient-to-br from-indigo-950 via-slate-900 to-black'} text-white shadow-2xl group min-h-[450px] flex items-center`}>
        <div className="relative z-10 max-w-3xl flex flex-col items-start space-y-6">
           {/* Logo Section - Normal orientation */}
           <div className="w-16 h-16 md:w-20 md:h-20 mb-2 transform hover:scale-110 transition-transform duration-500 drop-shadow-[0_0_15px_rgba(16,185,129,0.3)]">
              <img src="https://onepieceberwarna.com/kreativai.png" alt="Kreativ.ai Logo" className="w-full h-full object-contain" />
           </div>

           <h1 className="text-4xl md:text-6xl font-extrabold leading-tight tracking-tight text-left drop-shadow-sm">
             Revolusi Kreativitas, <br/>
             <span className={`text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-emerald-100`}>Tingkatkan Produktifitas.</span>
           </h1>
           <p className="text-lg md:text-xl text-white/60 max-w-2xl leading-relaxed text-left">
             Optimalkan alur kerja kreatif Anda dengan kecerdasan buatan. Dari konsep visual hingga naskah konten, semua tersedia dalam satu studio terintegrasi.
           </p>
        </div>
        
        {/* Decorative Background Blobs */}
        <div className={`absolute top-0 right-0 w-[600px] h-[600px] rounded-full blur-[120px] opacity-20 -mr-20 -mt-20 ${themeColor === 'emerald' ? 'bg-emerald-500' : 'bg-indigo-500'}`}></div>
        <div className="absolute bottom-0 left-1/4 w-64 h-64 rounded-full bg-emerald-900 blur-[100px] opacity-10"></div>
      </div>

      {/* Footer Hint */}
      <div className="py-10 text-center opacity-20">
        <p className="text-[10px] font-bold uppercase tracking-[0.4em]">Pilih alat di sidebar untuk mulai bereksplorasi</p>
      </div>
    </div>
  );
};
