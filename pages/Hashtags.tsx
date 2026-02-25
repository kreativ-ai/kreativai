
import React, { useState, useEffect } from 'react';
import { 
  Tag, Loader2, Copy, Hash, MessageSquare, RefreshCw, 
  Type, ImageIcon, Layers, Upload, Trash2, X, Camera,
  LayoutTemplate, Clapperboard, Sparkles, Wand2,
  Box, ToyBrick, Heart, Plane, GraduationCap, User, Shirt,
  Smartphone, Video, Scroll, PenTool, LayoutGrid
} from 'lucide-react';
import { fetchGemini, fileToBase64, triggerMobileFullscreen } from '../utils';
import { CountSlider, DragDropUpload } from '../components/UI';

export const HashtagsTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, allStates }: any) => {
    // Mode State
    const [inputMode, setInputMode] = useState<'text' | 'image' | 'fetch'>(savedState?.inputMode || 'text');
    
    // Data State
    const [topic, setTopic] = useState(savedState?.topic || "");
    const [imageFile, setImageFile] = useState<any>(savedState?.imageFile || null);
    const [extraInfo, setExtraInfo] = useState(savedState?.extraInfo || "");
    const [fetchedSource, setFetchedSource] = useState<string | null>(savedState?.fetchedSource || null);
    
    // Config State
    const [wordCount, setWordCount] = useState(savedState?.wordCount || 50);
    const [hashtagCount, setHashtagCount] = useState(savedState?.hashtagCount || 5);
    const [variationCount, setVariationCount] = useState(savedState?.variationCount || 1);
    
    // Result State
    const [results, setResults] = useState<any[]>(savedState?.results || []);
    const [loading, setLoading] = useState(savedState?.loading || false);

    const [lastImportedTs, setLastImportedTs] = useState(savedState?.lastImportedTs || 0);

    useEffect(() => {
        let imported = false;
        let highestTs = lastImportedTs;
        for (const pageId in allStates) {
            const state = allStates[pageId];
            const transfer = state?.directImageTransfer;
            if (transfer?.timestamp && transfer.timestamp > lastImportedTs) {
                if (transfer.timestamp > highestTs) highestTs = transfer.timestamp;
                setImageFile({ base64: transfer.data, type: 'image/png' });
                setInputMode('image');
                setFetchedSource(`Hasil dari ${pageId}`);
                imported = true;
            }
        }
        if (!imported) {
            const carouselState = allStates?.['carousel-gen'];
            const storyboardState = allStates?.['storyboard'];
            if (carouselState?.transferData && carouselState.transferTs > lastImportedTs) {
                if (carouselState.transferTs > highestTs) highestTs = carouselState.transferTs;
                setTopic(carouselState.transferData); setInputMode('text'); setFetchedSource("Carousel Produk"); imported = true;
            } else if (storyboardState?.transferData && storyboardState.transferTs > lastImportedTs) {
                if (storyboardState.transferTs > highestTs) highestTs = storyboardState.transferTs;
                setTopic(storyboardState.transferData); setInputMode('text'); setFetchedSource("Storyboard Video"); imported = true;
            }
        }
        if (imported) { setLastImportedTs(highestTs); showToast("Data konten berhasil diimpor!", false); }
    }, [allStates]);

    useEffect(() => {
        onSaveState && onSaveState({ inputMode, topic, imageFile, extraInfo, fetchedSource, wordCount, hashtagCount, variationCount, results, loading, lastImportedTs });
    }, [inputMode, topic, imageFile, extraInfo, fetchedSource, wordCount, hashtagCount, variationCount, results, loading, lastImportedTs]);

    const fetchFromPage = (pageId: string, label: string) => {
        const targetState = allStates?.[pageId];
        if (!targetState) { showToast(`Belum ada data untuk ${label}.`, true); return; }
        if (pageId === 'carousel-gen') {
            const slides = targetState.slides;
            if (slides && Array.isArray(slides) && slides.length > 0) {
                const text = slides.map((s: any, i: number) => `Slide ${i+1}: ${s.title}\n${s.body}`).join('\n\n');
                setTopic(text); setInputMode('text'); setFetchedSource(label); showToast(`Berhasil mengambil naskah carousel!`, false); return;
            }
        }
        if (pageId === 'storyboard') {
            const scenes = targetState.visualStoryboard;
            if (scenes && Array.isArray(scenes) && scenes.length > 0) {
                const text = scenes.map((s: any, i: number) => `Scene ${i+1}: ${s.audio}`).join('\n\n');
                setTopic(text); setInputMode('text'); setFetchedSource(label); showToast(`Berhasil mengambil naskah storyboard!`, false); return;
            }
        }
        let extractedBase64 = null;
        if (targetState.results && Array.isArray(targetState.results) && targetState.results.length > 0) {
            const last = targetState.results[targetState.results.length - 1];
            if (typeof last === 'string') extractedBase64 = last;
            else if (last?.base64) extractedBase64 = last.base64;
            else if (last?.url && last.url.startsWith('data:')) extractedBase64 = last.url.split(',')[1];
        } else if (targetState.visualStoryboard && Array.isArray(targetState.visualStoryboard)) {
            const lastWithImg = [...targetState.visualStoryboard].reverse().find(s => s.image);
            if (lastWithImg) extractedBase64 = lastWithImg.image;
        } else if (targetState.result) {
            if (typeof targetState.result === 'string') extractedBase64 = targetState.result;
            else if (targetState.result.base64) extractedBase64 = targetState.result.base64;
        }
        if (extractedBase64) {
            const cleanBase64 = extractedBase64.includes(',') ? extractedBase64.split(',')[1] : extractedBase64;
            setImageFile({ base64: cleanBase64, type: 'image/png' }); setFetchedSource(label); setInputMode('image'); showToast(`Berhasil mengambil aset dari ${label}`, false);
        } else { showToast(`Tidak ditemukan gambar di halaman ${label}`, true); }
    };

    const handleGenerate = async () => {
        const isImageBased = (inputMode === 'image' || inputMode === 'fetch') && imageFile;
        if (inputMode === 'text' && !topic.trim()) return showToast("Isi topik postingan dulu!", true);
        if (isImageBased && !imageFile) return showToast("Upload atau pilih gambar dulu!", true);
        setLoading(true); setResults([]);
        try {
            const promptBase = `Buatlah ${variationCount} variasi caption media sosial (Instagram/TikTok) yang menarik.\n\nKriteria:\n- Panjang caption utama sekitar ${wordCount} kata.\n- Sertakan tepat ${hashtagCount} hashtag yang relevan.\n- Gaya bahasa: Menarik, persuasif, dan modern (Bahasa Indonesia).\n\nFormat Output JSON Array:\n[\n  { "caption": "Teks caption di sini...", "hashtags": "#tag1 #tag2 #tag3..." }\n]`;
            let res;
            if (isImageBased) {
                const contextText = extraInfo ? `\nKonteks tambahan dari user: ${extraInfo}` : "";
                const visionPrompt = `Analisa gambar ini secara mendetail.${contextText}\nKemudian ${promptBase}`;
                res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts: [ { inlineData: { mimeType: imageFile.type || 'image/png', data: imageFile.base64 } }, { text: visionPrompt } ] }], generationConfig: { responseMimeType: "application/json" } });
            } else {
                const textPrompt = `Topik/Naskah Input: "${topic}". \n\n${promptBase}`;
                res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts: [{ text: textPrompt }] }], generationConfig: { responseMimeType: "application/json" } });
            }
            const text = res?.text;
            if (text) {
                const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
                if (Array.isArray(parsed)) { setResults(parsed); triggerMobileFullscreen(); } else { throw new Error("Format respon tidak sesuai"); }
            } else { throw new Error("Gagal mendapatkan respon"); }
        } catch (e: any) { showToast(`Gagal: ${e.message}`, true); } finally { setLoading(false); }
    };

    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const tabBtnBase = "flex-1 py-3 text-[10px] font-bold rounded-xl transition-all flex flex-col items-center justify-center gap-1 border";
    const tabActive = `bg-emerald-600 border-emerald-600 text-white shadow-lg`;
    const tabInactive = isDarkMode ? `bg-zinc-800 border-zinc-800 text-gray-500 hover:bg-zinc-700` : `bg-gray-100 border-gray-100 text-gray-500 hover:bg-gray-200`;

    const FETCHABLE_PAGES = [
        { id: 'carousel-gen', label: 'Carousel Produk', icon: <LayoutGrid size={14}/> },
        { id: 'storyboard', label: 'Storyboard Video', icon: <Clapperboard size={14}/> },
        { id: 'produk-model', label: 'Foto Produk', icon: <Camera size={14}/> },
        { id: 'poster', label: 'Poster/Banner', icon: <LayoutTemplate size={14}/> },
        { id: 'ai-image', label: 'Gambar AI', icon: <Wand2 size={14}/> },
        { id: 'foto-miniatur', label: 'Foto Miniatur', icon: <Box size={14}/> },
        { id: 'kids-photo', label: 'Foto Anak', icon: <ToyBrick size={14}/> },
        { id: 'wedding', label: 'Foto Nikah', icon: <Heart size={14}/> },
        { id: 'pas-foto', label: 'Pas Foto', icon: <User size={14}/> },
        { id: 'virtual-tryon', label: 'Virtual Try-On', icon: <Shirt size={14}/> },
        { id: 'logo-gen', label: 'Logo AI', icon: <PenTool size={14}/> }
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: INPUT */}
            <div className="lg:col-span-5 space-y-6">
                <div className="flex gap-2">
                    <button onClick={() => setInputMode('text')} className={`${tabBtnBase} ${inputMode === 'text' ? tabActive : tabInactive}`}><Type size={14}/> ISI TOPIK</button>
                    <button onClick={() => setInputMode('image')} className={`${tabBtnBase} ${inputMode === 'image' ? tabActive : tabInactive}`}><ImageIcon size={14}/> UPLOAD GAMBAR</button>
                    <button onClick={() => setInputMode('fetch')} className={`${tabBtnBase} ${inputMode === 'fetch' ? tabActive : tabInactive}`}><Layers size={14}/> AMBIL ASET</button>
                </div>
                <div className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-300">
                    {inputMode === 'text' && ( <div className="space-y-2"> <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Deskripsi Konten</label> <textarea value={topic} onChange={e => setTopic(e.target.value)} placeholder="Apa yang ingin Anda posting? Jelaskan kelebihan produk..." className={`w-full p-4 rounded-2xl text-xs h-40 border outline-none resize-none transition-all ${inputClass}`} /> </div> )}
                    {(inputMode === 'image' || inputMode === 'fetch') && ( 
                        <div className="space-y-4"> 
                            <div className="space-y-3"> 
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Visual Konten</label> 
                                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'} ${imageFile ? 'h-auto min-h-[200px]' : 'h-48'}`}> 
                                    {imageFile ? ( 
                                        <div className="relative w-full h-full group flex items-center justify-center"> 
                                            <img src={`data:${imageFile.type};base64,${imageFile.base64}`} className="h-full w-full object-contain p-2 rounded-2xl" /> 
                                            <button onClick={() => {setImageFile(null); setFetchedSource(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform"><X size={12}/></button> 
                                            {fetchedSource && <div className="absolute bottom-2 left-2 px-2 py-1 bg-emerald-600 text-white text-[8px] font-bold rounded uppercase tracking-tighter shadow-md">Source: {fetchedSource}</div>} 
                                        </div> 
                                    ) : ( 
                                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setImageFile)} className="w-full flex flex-col items-center"> 
                                            <Upload size={32} className="text-gray-500 opacity-40 mb-2" /> 
                                            <p className="text-[10px] font-bold text-gray-400 uppercase">Pilih Foto Konten</p> 
                                        </DragDropUpload> 
                                    )} 
                                </div> 
                            </div> 
                            {inputMode === 'fetch' && ( 
                                <div className="space-y-4 pt-4 border-t border-zinc-800"> 
                                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Ambil Hasil Dari Halaman:</label> 
                                    <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto custom-scrollbar p-1"> 
                                        {FETCHABLE_PAGES.map(page => ( 
                                            <button key={page.id} onClick={() => fetchFromPage(page.id, page.label)} className={`flex items-center gap-3 p-4 rounded-xl border text-[10px] font-bold transition-all active:scale-95 ${isDarkMode ? 'bg-[#15181f] border-zinc-800 text-gray-300 hover:bg-[#1e222d] hover:text-white' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}> 
                                                <div className="text-emerald-500">{page.icon}</div><span>{page.label}</span> 
                                            </button> 
                                        ))} 
                                    </div> 
                                </div> 
                            )} 
                            <div className="space-y-2"> 
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Keterangan Tambahan (Opsional)</label> 
                                <textarea value={extraInfo} onChange={e => setExtraInfo(e.target.value)} placeholder="Tambahkan detail marketing..." className={`w-full p-4 rounded-2xl text-xs h-24 border outline-none resize-none transition-all ${inputClass}`} /> 
                            </div> 
                        </div> 
                    )}
                </div>
                <div className="space-y-4 border-t border-zinc-800 pt-6">
                    <CountSlider count={wordCount} onChange={setWordCount} min={50} max={250} step={10} label="PANJANG CAPTION" isDarkMode={isDarkMode} themeColor="emerald" />
                    <CountSlider count={hashtagCount} onChange={setHashtagCount} min={5} max={30} step={1} label="JUMLAH HASHTAG" isDarkMode={isDarkMode} themeColor="emerald" />
                    
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">JUMLAH VARIASI</label>
                        <div className="flex gap-2">
                            {[1, 2, 3].map(v => (
                                <button 
                                    key={v} 
                                    onClick={() => setVariationCount(v)} 
                                    className={`flex-1 py-3 rounded-xl border text-[10px] font-bold transition-all ${variationCount === v ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-900/20' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                                >
                                    {v} Variasi
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-2"> 
                        <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 transition-all`}> 
                            {loading ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20}/>} 
                            <span className="text-sm tracking-wide uppercase">Generate Konten</span> 
                        </button> 
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/5`}>
                     <div className={`p-6 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between bg-black/10`}>
                        <div className="flex items-center gap-4"> <Hash size={18} className={`text-emerald-500`}/><h3 className="text-sm font-bold uppercase tracking-wider">Hasil Caption AI</h3> </div>
                        {results.length > 0 && !loading && ( <button onClick={() => { const fullText = results.map((r, i) => `VARIASI ${i+1}\n\n${r.caption}\n\n${r.hashtags}`).join('\n\n'); navigator.clipboard.writeText(fullText); showToast("Disalin!", false); }} className="p-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase hover:bg-emerald-700 transition-all flex items-center gap-2 shadow-lg"> <Copy size={14}/> Salin Semua </button> )}
                     </div>
                     <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
                        {results.length === 0 && !loading && ( <div className="h-full flex flex-col items-center justify-center opacity-20 space-y-4"> <MessageSquare size={80} strokeWidth={1} /> <p className="text-sm font-bold uppercase tracking-[0.3em] text-center">Menunggu Input</p> </div> )}
                        {loading && ( <div className="h-full flex flex-col items-center justify-center space-y-6"> <div className="relative w-20 h-20"> <div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div> <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div> <div className="absolute inset-0 flex items-center justify-center"> <Wand2 size={32} className="text-emerald-500 animate-pulse" /> </div> </div> <p className={`text-xs font-bold uppercase tracking-[0.2em] text-emerald-500 animate-pulse`}>AI Sedang Merangkai Kata...</p> </div> )}
                        <div className="space-y-8 pb-10"> {results.map((res, idx) => ( <div key={idx} className={`p-8 rounded-[2.5rem] border ${isDarkMode ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-gray-100'} shadow-sm relative group animate-in fade-in slide-in-from-bottom-4 duration-500`}> <div className="absolute top-6 right-6 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity"> <button onClick={() => { navigator.clipboard.writeText(`${res.caption}\n\n${res.hashtags}`); showToast(`Variasi ${idx+1} disalin!`, false); }} className={`p-3 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all shadow-sm border border-emerald-500/20`} title="Salin Variasi Ini"> <Copy size={16} /> </button> </div> <div className="flex items-center gap-3 mb-6"> <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-xs font-black text-emerald-500"> {idx + 1} </div> <h4 className={`text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500`}>VARIASI {idx+1}</h4> </div> <p className={`text-sm leading-relaxed whitespace-pre-wrap mb-8 ${isDarkMode ? 'text-gray-300' : 'text-gray-700'} font-medium`}>{res.caption}</p> <div className={`p-5 rounded-2xl ${isDarkMode ? 'bg-black/40 border border-zinc-800' : 'bg-gray-50 border border-gray-100'} text-xs font-bold text-emerald-500 break-words leading-loose shadow-inner`}> {res.hashtags} </div> </div> ))} </div>
                     </div>
                </div>
            </div>
        </div>
    );
};
