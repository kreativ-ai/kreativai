
import React from 'react';
import { Columns } from 'lucide-react';

export const CarouselTool = ({ isDarkMode, themeColor }: any) => {
  const textColor = isDarkMode ? "text-white" : "text-gray-900";
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4 opacity-30 animate-in fade-in duration-700">
      <div className={`w-24 h-24 rounded-[2rem] bg-zinc-800 flex items-center justify-center border-2 border-zinc-700 shadow-2xl`}>
        <Columns size={40} className="text-emerald-500" />
      </div>
      <div className="text-center">
        <h2 className={`text-xl font-bold uppercase tracking-widest ${textColor}`}>Carousel Studio</h2>
        <p className="text-[10px] mt-2 font-bold uppercase tracking-tight">Halaman ini akan segera diisi dengan fitur pembuatan konten carousel otomatis.</p>
      </div>
    </div>
  );
};
