import React, { useState, useEffect, useRef } from 'react';
import { Layers, Wand2, Loader2, Download, Plus, X, Image as ImageIcon, Sparkles, LayoutGrid, Archive, XCircle } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave } from '../components/UI';

export const CombineTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [uploadedImages, setUploadedImages] = useState<any[]>(savedState?.uploadedImages || [null, null]);
    const [prompt, setPrompt] = useState(savedState?.prompt || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    const [isMagicLoading, setIsMagicLoading] = useState(false);
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ uploadedImages, prompt, ratio, count, gridCols, loading, results });
    }, [uploadedImages, prompt, ratio, count, gridCols, loading, results]);

    const handleImageUpload = async (index: number, file: File) => {
        const data = await fileToBase64(file);
        setUploadedImages(prev => {
            const newArr = [...prev];
            newArr[index] = data;
            return newArr;
        });
    };

    const removeImage = (index: number) => {
        setUploadedImages(prev => {
            const newArr = [...prev];
            newArr[index] = null;
            return newArr;
        });
    };

    const addImageSlot = () => {
        if (uploadedImages.length < 4) setUploadedImages(prev => [...prev, null]);
    };

    const handleMagicPrompt = async () => {
        const validImages = uploadedImages.filter(img => img !== null);
        if (validImages.length < 2) return showToast("Unggah minimal 2 gambar dulu!", true);
        
        setIsMagicLoading(true);
        try {
            const parts: any[] = [{ text: "Identify all items (products and people/models). Suggest a high-quality professional composition where lighting and perspective match perfectly. If a person is found, suggest a natural pose interacting with the product (e.g. wearing a bag, holding skincare near face). Return ONLY the creative instruction text in Indonesian:" }];
            validImages.forEach(img => {
                parts.push({ inlineData: { mimeType: img.type, data: img.base64 } });
            });

            const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts }] });
            const text = res?.text;
            if (text) {
                const resultText = text.trim();
                setPrompt(resultText); 
                onSaveState({ prompt: resultText });
                showToast("AI menganalisa subjek & merancang komposisi!", false);
            }
        } catch (e: any) {
            showToast("Gagal analisa: " + e.message, true);
        } finally {
            setIsMagicLoading(false);
        }
    };

    const handleGenerate = async () => {
        const validImages = uploadedImages.filter(img => img !== null);
        if (validImages.length === 0) return showToast("Unggah minimal 1 gambar!", true);
        if (!prompt) return showToast("Isi instruksi penggabungan!", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                
                let promptText = `Compose a professional image combining these elements.\nInstruction: ${prompt}.\nEnsure seamless blending, consistent lighting, correct perspective and shadows.\nHigh quality, 8k resolution, photorealistic.`;
                promptText += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, floating objects, bad photoshop, mismatched lighting.`;

                const parts: any[] = [{ text: promptText }];
                for (const img of validImages) {
                    const cropped = await cropImageBase64(img.base64, img.type, 'original'); 
                    parts.push({ inlineData: { mimeType: img.type, data: cropped } });
                }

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
            } else throw new Error("Gagal menggabungkan gambar.");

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
            abortControllerRef.current = null;
            onSaveState({ loading: false });
            showToast("Proses dibatalkan", false);
        }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); 
            link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `combine_ai_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT: INPUTS - Card container removed */}
            <div className="lg:col-span-4 space-y-6">
                {/* Image Slots */}
                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <ImageIcon size={12} className="text-emerald-500" /> Sumber Gambar
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        {uploadedImages.map((img, idx) => (
                            <div key={idx} className={`relative h-32 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center overflow-hidden transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                                {img ? (
                                    <div className="relative w-full h-full group">
                                        <PreviewWithSave file={img} onSave={showToast}>
                                            <img src={`data:${img.type};base64,${img.base64}`} className="h-full w-full object-contain p-2" />
                                            <button onClick={(e) => {e.stopPropagation(); removeImage(idx);}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg shadow-lg"><X size={12}/></button>
                                        </PreviewWithSave>
                                    </div>
                                ) : (
                                    <DragDropUpload onFileSelect={(f: any) => handleImageUpload(idx, f)} className="w-full h-full flex flex-col items-center justify-center opacity-40 hover:opacity-100 transition-opacity">
                                        <Plus size={24} />
                                        <span className="text-[8px] font-bold mt-1">Upload</span>
                                    </DragDropUpload>
                                )}
                            </div>
                        ))}
                        {uploadedImages.length < 4 && (
                            <button onClick={addImageSlot} className={`h-32 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all opacity-40 hover:opacity-100 ${isDarkMode ? 'border-zinc-800 hover:border-emerald-500 text-gray-500 hover:text-emerald-500' : 'border-gray-200 hover:border-emerald-500 text-gray-400 hover:text-emerald-500'}`}>
                                <Plus size={24} />
                                <span className="text-[8px] font-bold mt-1">Tambah Slot</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Prompt */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Instruksi Penggabungan</label>
                        <button onClick={handleMagicPrompt} disabled={isMagicLoading || uploadedImages.filter(x=>x).length < 2} className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full text-[9px] font-bold uppercase hover:bg-emerald-500 hover:text-white transition-all disabled:opacity-30">
                            {isMagicLoading ? <Loader2 size={10} className="animate-spin" /> : <Wand2 size={10} />} Magic Compose
                        </button>
                    </div>
                    <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Jelaskan bagaimana gambar-gambar tersebut harus digabungkan..." className={`w-full p-4 rounded-2xl text-[10px] h-28 border outline-none resize-none transition-all ${inputClass}`} />
                </div>

                {/* Settings & Generate */}
                <div className="space-y-4 pt-2 border-t border-zinc-800">
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="" />
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Layers size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Gabungkan Foto</span> 
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8`}>
                        <div className="flex items-center gap-4">
                            <Layers size={18} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => (
                                    <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>
                                ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && (
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl">
                                <Archive size={14}/> DOWNLOAD SEMUA
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="combine-ai" emptyIcon={<Layers size={48} strokeWidth={1} />} targetCount={count} />
                    </div>
                </div>
            </div>
        </div>
    );
};
