
import React, { useState, useEffect, useRef } from 'react';
import { 
  Shirt, User, Search, Upload, Trash2, Image as ImageIcon, 
  Sparkles, Loader2, X, Archive, LayoutGrid, XCircle, Wand2,
  ExternalLink, MousePointer2, Type
} from 'lucide-react';
import { 
  fileToBase64, cropImageBase64, fetchGemini, 
  GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen 
} from '../utils';
import { 
  DragDropUpload, RatioSelector, CountSlider, ImageGallery, 
  PreviewWithSave, EditSceneModal 
} from '../components/UI';

export const VirtualTryOnTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // Basic States
    const [personFile, setPersonFile] = useState<any>(savedState?.personFile || null);
    const [clothingFile, setClothingFile] = useState<any>(savedState?.clothingFile || null);
    const [apparelDesc, setApparelDesc] = useState(savedState?.apparelDesc || "");
    const [googleSearch, setGoogleSearch] = useState(savedState?.googleSearch || "");
    
    // UI States
    const [activeTab, setActiveTab] = useState<'manual' | 'upload' | 'google'>(savedState?.activeTab || 'manual');
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    // Result States
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    
    // Interaction States
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ 
            personFile, clothingFile, apparelDesc, googleSearch, 
            activeTab, ratio, count, gridCols, loading, results 
        });
    }, [personFile, clothingFile, apparelDesc, googleSearch, activeTab, ratio, count, gridCols, loading, results]);

    const handleGenerate = async () => {
        if (!personFile) return showToast("Unggah foto model/diri Anda terlebih dahulu!", true);
        if (activeTab === 'manual' && !apparelDesc.trim()) return showToast("Isi deskripsi pakaian!", true);
        if (activeTab === 'upload' && !clothingFile) return showToast("Unggah foto referensi pakaian!", true);
        if (activeTab === 'google' && !googleSearch.trim()) return showToast("Isi keyword pencarian baju!", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                
                let prompt = `Virtual Try-On transformation. 
                
                CRITICAL IDENTITY INSTRUCTION:
                - You MUST use the exact facial features, head shape, and body structure of the person in the provided reference image.
                - The generated face must look 100% IDENTICAL to the source photo.
                - Do NOT generate a random face. Clone the identity.
                
                Task: Change ONLY the clothing. Keep the person's face and body exactly the same.`;

                if (activeTab === 'manual') {
                    prompt += ` Replace the person's current outfit with: ${apparelDesc}.`;
                } else if (activeTab === 'upload') {
                    prompt += ` Replace the person's current outfit with the exact clothing shown in the second reference image. Match the style, texture, and pattern perfectly.`;
                } else {
                    prompt += ` Replace the person's current outfit with clothes matching this search: ${googleSearch}.`;
                }

                prompt += ` Professional fashion photography, photorealistic, 8k resolution, seamless integration, natural shadows and wrinkles on fabric. 
                \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, messy background, extra limbs, different person, changing face.`;

                const parts: any[] = [];
                const croppedPerson = await cropImageBase64(personFile.base64, personFile.type, ratio);
                parts.push({ inlineData: { mimeType: personFile.type, data: croppedPerson } });
                
                if (activeTab === 'upload' && clothingFile) {
                    parts.push({ inlineData: { mimeType: clothingFile.type, data: clothingFile.base64 } });
                }
                
                parts.push({ text: prompt });

                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else throw new Error("Gagal memproses Virtual Try-On.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            onSaveState({ loading: false });
            showToast("Proses dibatalkan", false);
        }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this fashion photo: ${instruction}. Keep the person's face 100% identical. High quality.` }
                ] }]
            });
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) {
                const updated = [...results];
                updated[editingIndex] = imgData;
                onSaveState({ results: updated });
                setEditingIndex(null);
                showToast("Berhasil diedit!", false);
            }
        } catch (e: any) {
            showToast(e.message, true);
        } finally {
            setIsEditingProcessing(false);
        }
    };

    const openGoogleImages = () => {
        if (!googleSearch.trim()) return showToast("Isi keyword pencarian dulu!", true);
        window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(googleSearch)}`, '_blank');
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-[#18181b] border-zinc-800 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const tabClass = (id: string) => `flex-1 py-3 text-[10px] sm:text-xs font-bold rounded-xl transition-all flex flex-col items-center justify-center gap-1 ${activeTab === id ? 'bg-[#1c1c1f] text-emerald-500' : 'text-zinc-500 hover:text-zinc-300'}`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* INPUT PANEL */}
            <div className="lg:col-span-5 space-y-6">
                
                {/* 1. Foto Model/Diri */}
                <div className="space-y-3">
                    <h3 className="text-sm font-bold flex items-center gap-2">1. Foto Model / Diri Anda</h3>
                    <DragDropUpload onFileSelect={(f: any) => f.base64 ? setPersonFile(f) : fileToBase64(f).then(setPersonFile)} className={`h-56 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {personFile ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={personFile} onSave={showToast}>
                                    <img src={`data:${personFile.type};base64,${personFile.base64}`} className="h-full w-full object-contain p-2" />
                                    <button onClick={(e) => {e.stopPropagation(); setPersonFile(null);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform"><X size={14}/></button>
                                </PreviewWithSave>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3 text-gray-500 opacity-40">
                                <User size={40} strokeWidth={1.5} />
                                <p className="text-[10px] font-bold uppercase tracking-widest text-center">Pilih Foto Anda / Model</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                {/* 2. Pilih Pakaian (TABBED UI) */}
                <div className="space-y-3">
                    <h3 className="text-sm font-bold flex items-center gap-2">2. Pilih Pakaian</h3>
                    <div className={`p-1.5 rounded-2xl border ${isDarkMode ? 'bg-[#111] border-zinc-800' : 'bg-gray-100 border-gray-200'} flex gap-1`}>
                        <button onClick={() => setActiveTab('manual')} className={tabClass('manual')}>
                            <span>Ketik Manual</span>
                        </button>
                        <button onClick={() => setActiveTab('upload')} className={tabClass('upload')}>
                            <span>Upload Referensi</span>
                        </button>
                        <button onClick={() => setActiveTab('google')} className={tabClass('google')}>
                            <span>Cari Google</span>
                        </button>
                    </div>

                    <div className={`p-5 rounded-2xl border min-h-[160px] flex flex-col justify-center animate-in fade-in slide-in-from-top-2 duration-300 ${isDarkMode ? 'bg-[#09090b] border-zinc-800' : 'bg-white border-gray-100'}`}>
                        {activeTab === 'manual' && (
                            <div className="space-y-2">
                                <textarea 
                                    value={apparelDesc} 
                                    onChange={e => setApparelDesc(e.target.value)}
                                    placeholder="Contoh: Kemeja flanel merah kotak-kotak dengan celana jeans hitam..."
                                    className={`w-full h-24 p-4 rounded-xl text-xs resize-none outline-none transition-all bg-transparent text-gray-400`}
                                />
                            </div>
                        )}

                        {activeTab === 'upload' && (
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setClothingFile(f) : fileToBase64(f).then(setClothingFile)} className={`h-32 border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center p-4 transition-all hover:bg-white/5`}>
                                {clothingFile ? (
                                    <div className="relative h-full group">
                                        <img src={`data:${clothingFile.type};base64,${clothingFile.base64}`} className="h-full object-contain p-1" />
                                        <button onClick={(e) => {e.stopPropagation(); setClothingFile(null);}} className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-lg shadow-md"><X size={10}/></button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center gap-2 text-zinc-500">
                                        <Shirt size={24} />
                                        <p className="text-[10px] font-bold uppercase tracking-widest">Upload foto baju</p>
                                    </div>
                                )}
                            </DragDropUpload>
                        )}

                        {activeTab === 'google' && (
                            <div className="space-y-4">
                                <div className="flex gap-2">
                                    <div className={`flex-1 flex items-center gap-3 px-4 rounded-xl border transition-all ${inputClass}`}>
                                        <Search size={18} className="text-zinc-500" />
                                        <input 
                                            value={googleSearch}
                                            onChange={e => setGoogleSearch(e.target.value)}
                                            placeholder="Cari model baju (misal: Hoodie Oversize)"
                                            className="w-full bg-transparent py-3 text-sm outline-none"
                                            onKeyDown={e => e.key === 'Enter' && openGoogleImages()}
                                        />
                                    </div>
                                    <button onClick={openGoogleImages} className="p-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg transition-all active:scale-95">
                                        <Search size={20} />
                                    </button>
                                </div>
                                <p className="text-[10px] text-zinc-500 leading-relaxed">
                                    Klik tombol cari untuk membuka Google Images, lalu download gambar yang Anda suka dan unggah di tab "Upload".
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Additional Settings */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Pilih Rasio</label>
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                    </div>
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="JUMLAH HASIL" />
                    
                    <div className="pt-2">
                        <button 
                            onClick={handleGenerate} 
                            disabled={loading || !personFile} 
                            className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`}
                        >
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />}
                            <span className="text-sm tracking-wide uppercase">Generate Try-On</span>
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RESULTS PANEL */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8`}>
                        <div className="flex items-center gap-4">
                            <Shirt size={18} className="text-emerald-500" />
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => (
                                    <button 
                                        key={n} 
                                        onClick={() => setGridCols(n)} 
                                        className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`}
                                    >
                                        {n}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && (
                            <button onClick={() => { results.forEach((r: string, i: number) => { const a = document.createElement('a'); a.href = `data:image/png;base64,${r}`; a.download = `try_on_${i+1}.png`; a.click(); }); }} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl">
                                <Archive size={14}/> Download
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="virtual-try-on" 
                            emptyIcon={<Shirt />} 
                            targetCount={count}
                            onEdit={setEditingIndex}
                        />
                    </div>
                </div>
            </div>
            <EditSceneModal 
                isOpen={editingIndex !== null} 
                onClose={() => setEditingIndex(null)} 
                image={editingIndex !== null ? results[editingIndex] : null} 
                onConfirm={handleEditConfirm} 
                isProcessing={isEditingProcessing} 
            />
        </div>
    );
};
