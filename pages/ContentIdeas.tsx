import React, { useState, useEffect, useRef } from 'react';
import { 
  Video, Copy, Languages, Loader2, Wand2, XCircle, 
  Check, MessageSquare, Sparkles, LayoutGrid, Archive,
  List, TrendingUp, Lightbulb, Type, CheckCircle2
} from 'lucide-react';
import { fetchGemini, triggerMobileFullscreen } from '../utils';
import { AutoResizeTextArea, CountSlider } from '../components/UI';

export const ContentIdeasTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // --- STATE ---
    const [topic, setTopic] = useState(savedState?.topic || "");
    const [niche, setNiche] = useState(savedState?.niche || "");
    const [lang, setLang] = useState<'IN' | 'EN'>(savedState?.lang || 'IN');
    const [ideaCount, setIdeaCount] = useState(savedState?.ideaCount || 3);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<any[]>(savedState?.results || []);
    const abortControllerRef = useRef<AbortController | null>(null);

    // Sync State
    useEffect(() => {
        onSaveState && onSaveState({ topic, niche, lang, ideaCount, results });
    }, [topic, niche, lang, ideaCount, results]);

    const handleGenerate = async () => {
        if (!topic.trim()) return showToast("Masukkan topik konten terlebih dahulu!", true);

        setLoading(true);
        setResults([]);
        abortControllerRef.current = new AbortController();

        try {
            const languageLabel = lang === 'IN' ? "Bahasa Indonesia" : "English";
            const prompt = `Generate exactly ${ideaCount} viral and highly engaging TikTok/Reels content ideas about: "${topic}".
            ${niche ? `Niche/Context: ${niche}.` : ''}
            Target Language: ${languageLabel}.
            
            For each idea, provide:
            - A Catchy Headline.
            - A powerful Hook (first 3 seconds).
            - A brief Visual/Action Description.
            
            Return ONLY a valid JSON object with the following format:
            {
              "ideas": [
                {
                  "id": 1,
                  "title": "Headline here",
                  "content": "Headline: ...\\nHook: ...\\nVisual: ..."
                },
                ...
              ]
            }`;

            const res = await fetchGemini("gemini-3-flash-preview", {
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { responseMimeType: "application/json" }
            });

            const text = res?.text;
            if (text) {
                const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
                if (parsed && Array.isArray(parsed.ideas)) {
                    setResults(parsed.ideas);
                    showToast(`${parsed.ideas.length} ide konten berhasil ditemukan!`, false);
                    triggerMobileFullscreen();
                }
            }
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
        } finally {
            setLoading(false);
            abortControllerRef.current = null;
        }
    };

    const handleCopyIndividual = (text: string, index: number) => {
        navigator.clipboard.writeText(text);
        showToast(`Ide #${index + 1} disalin!`, false);
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setLoading(false);
        showToast("Proses dibatalkan", false);
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: INPUTS */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Topik Utama</label>
                        <AutoResizeTextArea 
                            value={topic} 
                            onChange={(e: any) => setTopic(e.target.value)} 
                            placeholder="Contoh: Tips diet sehat, Review Gadget terbaru..." 
                            className={`w-full p-4 rounded-2xl text-xs border outline-none resize-none transition-all leading-relaxed ${inputClass}`} 
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Niche / Target (Opsional)</label>
                        <input 
                            type="text"
                            value={niche} 
                            onChange={(e) => setNiche(e.target.value)} 
                            placeholder="Contoh: Pemula, Mahasiswa, Tech Enthusiast..." 
                            className={`w-full p-3 rounded-xl text-xs border outline-none transition-all ${inputClass}`} 
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. Bahasa Output</label>
                        <div className="flex p-1 rounded-xl border bg-black/20 border-zinc-800 gap-1">
                            {(['IN', 'EN'] as const).map(l => (
                                <button
                                    key={l}
                                    onClick={() => setLang(l)}
                                    className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${lang === l ? 'bg-emerald-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300 bg-transparent'}`}
                                >
                                    <Languages size={12} />
                                    {l === 'IN' ? 'INDONESIA' : 'ENGLISH'}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-2">
                        <CountSlider 
                            count={ideaCount} 
                            onChange={setIdeaCount} 
                            min={1} 
                            max={10} 
                            label="Jumlah Ide" 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                        />
                    </div>

                    <div className="pt-2">
                        <button 
                            onClick={handleGenerate} 
                            disabled={loading} 
                            className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50`}
                        >
                            {loading ? <Loader2 size={20} className="animate-spin" /> : <Lightbulb size={20}/>}
                            <span className="text-sm tracking-wide uppercase">{loading ? 'Mencari Ide...' : 'Cari Ide Konten'}</span>
                        </button>
                        
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-3 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/5`}>
                     <div className={`p-6 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between bg-black/10`}>
                        <div className="flex items-center gap-4">
                            <Video size={18} className="text-emerald-500"/>
                            <h3 className="text-sm font-bold uppercase tracking-wider">Rekomendasi Ide Konten</h3>
                        </div>
                        {results.length > 0 && !loading && (
                            <div className="text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                                {results.length} IDE DITEMUKAN
                            </div>
                        )}
                     </div>

                     <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/20">
                        {!loading && results.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center opacity-20 space-y-4">
                                <TrendingUp size={80} strokeWidth={1} />
                                <div className="text-center">
                                    <p className="text-sm font-bold uppercase tracking-[0.3em]">AI Trend Forecaster</p>
                                    <p className="text-[10px] mt-2 uppercase tracking-tighter max-w-xs">Masukkan topik di panel kiri untuk mendapatkan ide konten yang berpotensi viral.</p>
                                </div>
                            </div>
                        )}

                        {loading && (
                            <div className="h-full flex flex-col items-center justify-center space-y-6 animate-in fade-in duration-500">
                                <div className="relative w-20 h-20">
                                    <div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div>
                                    <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                                    <div className="absolute inset-0 flex items-center justify-center text-emerald-500">
                                        <Sparkles size={32} className="animate-pulse" />
                                    </div>
                                </div>
                                <div className="text-center space-y-1">
                                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-500 animate-pulse">AI Sedang Meriset Tren...</p>
                                    <p className="text-[9px] text-zinc-500 uppercase tracking-widest font-medium">Menganalisa algoritma viral</p>
                                </div>
                            </div>
                        )}

                        {results.length > 0 && (
                            <div className="space-y-6 pb-10">
                                {results.map((idea, idx) => (
                                    <div key={idx} className={`group animate-in fade-in slide-in-from-bottom-4 duration-500 delay-${idx * 100}`}>
                                        <div className={`p-6 rounded-[2.5rem] border ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-100'} shadow-sm flex flex-col gap-4 relative overflow-hidden`}>
                                            <div className="flex items-center justify-between relative z-10">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-7 h-7 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-[10px] font-black text-emerald-500">
                                                        {idx + 1}
                                                    </div>
                                                    <h4 className="text-[11px] font-black uppercase tracking-widest text-emerald-500 line-clamp-1 max-w-[200px] sm:max-w-md">
                                                        {idea.title}
                                                    </h4>
                                                </div>
                                                <button 
                                                    onClick={() => handleCopyIndividual(idea.content, idx)} 
                                                    className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-xl text-[9px] font-black uppercase transition-all shadow-sm border border-emerald-500/20 active:scale-95"
                                                >
                                                    <Copy size={12}/> Salin Ide
                                                </button>
                                            </div>
                                            
                                            <div className="relative">
                                                <AutoResizeTextArea 
                                                    readOnly 
                                                    value={idea.content} 
                                                    className={`w-full p-4 rounded-2xl text-[13px] border outline-none resize-none transition-all leading-relaxed font-medium ${isDarkMode ? 'bg-black/40 border-zinc-800 text-gray-300' : 'bg-gray-50 border-gray-200 text-gray-700'}`} 
                                                />
                                            </div>
                                            
                                            <div className="absolute -bottom-6 -right-6 opacity-[0.03] group-hover:opacity-[0.07] transition-opacity">
                                                <MessageSquare size={120} />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                
                                <div className="mt-8 flex items-center justify-center gap-4 opacity-30">
                                    <div className="h-px w-12 bg-zinc-500"></div>
                                    <p className="text-[9px] font-black uppercase tracking-[0.4em]">End of recommendations</p>
                                    <div className="h-px w-12 bg-zinc-500"></div>
                                </div>
                            </div>
                        )}
                     </div>
                </div>
            </div>
        </div>
    );
};
