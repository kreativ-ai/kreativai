
import React from 'react';
import { 
  Video, Globe, Zap, ExternalLink, Info, Monitor, Smartphone, ShieldCheck
} from 'lucide-react';

export const CreateVideoTool = ({ isDarkMode, themeColor }: any) => {
    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const buttonClass = isDarkMode 
        ? "bg-black/40 border-zinc-800 hover:border-emerald-500/50 hover:bg-black/60" 
        : "bg-gray-50 border-gray-200 hover:border-emerald-500/50 hover:bg-white";

    const thirdPartyApps = [
        {
            title: "Meta AI",
            desc: "Memerlukan akun Facebook untuk Login, bisa membuat Video dengan durasi 5 detik.",
            url: "https://www.meta.ai/ai-video-generator/",
            icon: <Globe className="text-emerald-400" size={24} />,
            color: "border-emerald-500/20"
        },
        {
            title: "Grok AI",
            desc: "Memerlukan akun Gmail atau Twitter/X untuk Login, bisa membuat Video dengan durasi 6 detik.",
            url: "https://grok.com/imagine",
            icon: <Zap className="text-purple-400" size={24} />,
            color: "border-purple-500/20"
        }
    ];

    return (
        <div className="max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[60vh] py-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className={`w-full p-8 rounded-[2.5rem] border ${containerClass} shadow-2xl space-y-8`}>
                
                {/* Header Section */}
                <div className="space-y-4 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-2 border border-emerald-500/20">
                        <Video size={32} className="text-emerald-500" />
                    </div>
                    <h2 className="text-lg font-bold uppercase tracking-widest text-emerald-500">Video Generator</h2>
                    <div className="space-y-2">
                        <p className={`text-sm font-bold leading-relaxed ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                            Untuk membuat Video secara Gratis kita membutuhkan aplikasi pihak ketiga :
                        </p>
                        <p className={`text-[11px] leading-relaxed opacity-60 italic ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            (Hingga saat tulisan ini dibuat, Akses pembuatan Video masih Gratis dengan batasan 30-50 Video per hari, akses dan batasan bisa berubah sewaktu-waktu. Jika akun kamu sudah terkena limit harian, namun masih membutuhkan pembuatan Video, gunakan akun berbeda (akun Facebook/Google/X) di browser/user Chrome berbeda)
                        </p>
                    </div>
                </div>

                {/* Buttons List */}
                <div className="space-y-4">
                    {thirdPartyApps.map((app, idx) => (
                        <a 
                            key={idx}
                            href={app.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`flex items-center gap-6 p-6 rounded-3xl border ${buttonClass} transition-all group active:scale-[0.98] shadow-sm`}
                        >
                            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 group-hover:scale-110 transition-transform duration-500">
                                {app.icon}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="font-bold text-base mb-1 group-hover:text-emerald-500 transition-colors">{app.title}</h3>
                                <p className="text-xs opacity-60 font-medium leading-relaxed">{app.desc}</p>
                            </div>
                            <div className="p-2 rounded-xl bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ExternalLink size={18} className="text-emerald-500" />
                            </div>
                        </a>
                    ))}
                </div>

                {/* VPN Info Section */}
                <div className={`p-6 rounded-3xl border ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-50 border-gray-100'} space-y-4`}>
                    <div className="flex items-center gap-2 text-amber-500">
                        <ShieldCheck size={18} />
                        <h4 className="text-xs font-bold uppercase tracking-wider">Note : Akses Grok</h4>
                    </div>
                    
                    <p className="text-xs leading-relaxed opacity-80">
                        Komdigi sempat memblokir akses langsung ke Grok, namun sekarang sudah dibuka blokirnya.
                    </p>
                    
                    <div className="space-y-3 pt-2">
                        <p className="text-[11px] font-bold opacity-60 uppercase tracking-tight">
                            Jika suatu saat kembali terjadi pemblokiran, supaya tetap bisa mengaksesnya, harus menggunakan VPN:
                        </p>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {/* PC Link */}
                            <a 
                                href="https://chromewebstore.google.com/detail/free-vpn-for-chrome-vpn-p/majdfhpaihoncoakbjgbdhglocklcgno?hl=en&pli=1" 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className={`flex items-center gap-3 p-3 rounded-xl border ${isDarkMode ? 'bg-zinc-900 border-zinc-800 hover:border-emerald-500/30' : 'bg-white border-gray-200'} transition-all group`}
                            >
                                <Monitor size={16} className="text-blue-400" />
                                <div className="flex-1">
                                    <p className="text-[10px] font-bold">PC / LAPTOP</p>
                                    <p className="text-[9px] text-emerald-500 font-bold group-hover:underline">Ekstensi VeePN Chrome</p>
                                </div>
                            </a>

                            {/* Mobile Links */}
                            <div className={`p-3 rounded-xl border ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-200'} space-y-2`}>
                                <div className="flex items-center gap-3">
                                    <Smartphone size={16} className="text-emerald-400" />
                                    <p className="text-[10px] font-bold uppercase">Mobile</p>
                                </div>
                                <div className="flex flex-col gap-1.5 pl-7">
                                    <a href="https://play.google.com/store/apps/details?id=com.cloudflare.onedotonedotonedotone" target="_blank" rel="noopener noreferrer" className="text-[9px] text-emerald-500 font-bold hover:underline">VPN 1.1.1.1 Cloudflare</a>
                                    <a href="https://play.google.com/store/apps/details?id=com.pawxy.browser" target="_blank" rel="noopener noreferrer" className="text-[9px] text-emerald-500 font-bold hover:underline">Browser Pawxy (Built-in VPN)</a>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer Info */}
                <div className="pt-2 flex items-center justify-center gap-3 opacity-40">
                    <Info size={14} />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-center">
                        Link di atas akan membuka tab baru di luar aplikasi Kreativ.ai
                    </p>
                </div>
            </div>
        </div>
    );
};
