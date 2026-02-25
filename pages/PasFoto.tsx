
import React, { useState, useEffect, useRef } from 'react';
import { User, Palette, Shirt, Maximize, LayoutGrid, Archive, Camera, Loader2, Sparkles, X, XCircle, Info } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const PasFotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [bgColor, setBgColor] = useState(savedState?.bgColor || 'Merah');
    const [clothing, setClothing] = useState(savedState?.clothing || 'Jas + Dasi');
    const [customClothing, setCustomClothing] = useState(savedState?.customClothing || "");
    const [size, setSize] = useState(savedState?.size || '3×4');
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    useEffect(() => {
        onSaveState && onSaveState({ file, bgColor, clothing, customClothing, size, count, gridCols, loading, results });
    }, [file, bgColor, clothing, customClothing, size, count, gridCols, loading, results]);

    const bgColors = ['Merah', 'Biru', 'Putih', 'Abu-abu', 'Hitam Putih'];
    const clothingOptions = ['Jas + Dasi', 'Blazer', 'Kemeja', 'Sekolah', 'Kustom'];
    const sizes = ['2×3', '3×4', '4×6'];

    const handleGenerate = async () => {
        if (!file) return showToast("Upload foto wajah terlebih dahulu!", true);
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        
        try {
            const isBW = bgColor === 'Hitam Putih';
            const finalClothing = clothing === 'Kustom' ? customClothing : clothing;
            const targetRatio = size === '3×4' ? '3:4' : '2:3';
            
            let prompt = `Professional ID passport photo (Pas Foto). 
            
            CRITICAL IDENTITY INSTRUCTION:
            - You MUST use the exact facial features and identity of the person in the provided reference image.
            - The generated face must look 100% IDENTICAL to the source photo.
            - Maintain eye shape, nose structure, lips, and unique facial characteristics.
            - Do NOT generate a random or generic face. Clone the identity.
            
            Subject: Frontal portrait of the person in the reference image.
            Background: Solid ${isBW ? 'studio grey/white' : bgColor} background.
            Outfit: Formal ${finalClothing}.
            Style: Sharp focus, studio lighting, professional 8k photography.`;

            if (isBW) {
                prompt += " Color: Black and White (Monochrome) aesthetic.";
            }

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
                const parts: any[] = [{ text: prompt + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, profile view, side view, messy hair, glasses glare, different person, changing face.` }];
                
                const cropped = await cropImageBase64(file.base64, file.type, targetRatio);
                parts.push({ inlineData: { mimeType: file.type, data: cropped } });

                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: targetRatio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else throw new Error("Gagal generate gambar.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this ID photo: ${instruction}. Maintain person's identity perfectly. High quality.` }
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

    const handleDownloadAll = async () => {
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); 
            link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `pas_foto_${size}_${i+1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-black border-gray-500/50" : "bg-white border-gray-500/50";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    
    const btnBase = "px-4 py-3 rounded-xl border text-[11px] font-bold transition-all active:scale-95 text-center min-w-[80px]";
    const selectedBtn = "bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-900/20";
    const unselectedBtn = isDarkMode ? "bg-[#111] border-zinc-800 text-gray-400 hover:bg-zinc-800" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: INPUTS */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-6">
                    
                    {/* 1. Unggah Foto */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Wajah</label>
                        <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className={`h-48 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                            {file ? (
                                <div className="relative w-full h-full group">
                                    <PreviewWithSave file={file} onSave={showToast}>
                                        <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><X size={14}/></button>
                                    </PreviewWithSave>
                                </div>
                            ) : (
                                <div className="text-center opacity-40 flex flex-col items-center">
                                    <Camera size={32} className="mb-2" />
                                    <p className="text-[10px] font-bold uppercase">Pilih Foto Portrait</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {/* 2. Pilih Warna Background */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">2. Pilih Warna Background</label>
                        <div className="flex flex-wrap gap-2">
                            {bgColors.map(c => (
                                <button key={c} onClick={() => setBgColor(c)} className={`${btnBase} ${bgColor === c ? selectedBtn : unselectedBtn}`}>
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 3. Mode Pakaian Otomatis */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">3. Mode Pakaian Otomatis</label>
                        <div className="flex flex-wrap gap-2">
                            {clothingOptions.map(c => (
                                <button key={c} onClick={() => setClothing(c)} className={`${btnBase} ${clothing === c ? selectedBtn : unselectedBtn}`}>
                                    {c}
                                </button>
                            ))}
                        </div>
                        {clothing === 'Kustom' && (
                            <div className="animate-in fade-in slide-in-from-top-1">
                                <input 
                                    value={customClothing} 
                                    onChange={e => setCustomClothing(e.target.value)}
                                    placeholder="Contoh: Batik, Kebaya Hijau, Baju Pilot..."
                                    className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}
                                />
                            </div>
                        )}
                    </div>

                    {/* 4. Ukuran Output */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">4. Ukuran Output</label>
                        <div className="flex flex-wrap gap-2">
                            {sizes.map(s => (
                                <button key={s} onClick={() => setSize(s)} className={`${btnBase} flex-1 ${size === s ? selectedBtn : unselectedBtn}`}>
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Settings & Generate */}
                    <div className="space-y-4 pt-2 border-t border-zinc-800">
                        <div className="flex items-center justify-between">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Jumlah Variasi</label>
                            <span className="text-[10px] font-bold px-2 py-1 bg-emerald-500/10 text-emerald-500 rounded-lg">{count}</span>
                        </div>
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={6} label="" />
                        
                        <div className="pt-2">
                            <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                                {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />} 
                                <span className="text-sm tracking-wide uppercase">Proses Pas Foto AI</span> 
                            </button>
                            {loading && (
                                <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-600/10 text-red-600 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                    <XCircle size={14}/> Batalkan Proses
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS - NEW DESIGN */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative`}>
                    <div className={`p-4 px-8 border-b border-zinc-800 flex items-center justify-between bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <User size={18} className="text-emerald-500" />
                            <div className="flex flex-col">
                                <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Pas Foto</h3>
                                <span className="text-[9px] font-bold text-zinc-500 uppercase">UKURAN {size}</span>
                            </div>
                            <div className={`flex p-1 rounded-xl border border-zinc-800 items-center gap-1 bg-black ml-4`}>
                                {[1, 2, 3].map(n => (
                                    <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>
                                ))}
                                <LayoutGrid size={12} className="mx-1 opacity-40 text-white" />
                            </div>
                        </div>
                        {results.length > 0 && !loading && (
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl shadow-emerald-900/20 active:scale-95">
                                <Archive size={14}/> DOWNLOAD SEMUA
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={size === '3×4' ? '3:4' : '2:3'} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName={`pas-foto-${size}`} 
                            emptyIcon={<User size={48} strokeWidth={1}/>} 
                            onEdit={setEditingIndex}
                            targetCount={count}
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
