
import React, { useState, useEffect, useRef } from 'react';
import { Palette, Ghost, Sparkles, Loader2, Wand2, Camera, X, XCircle, LayoutGrid, Archive, Type, Image as ImageIconLucide, Download, Eye, Pencil, Laugh } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

const ART_STYLES = [
  { label: 'Cat Air', value: 'Watercolor Painting' },
  { label: 'Impresionis', value: 'Impressionist Painting' },
  { label: 'Digital Art', value: 'Photorealistic Digital Art' },
  { label: 'Stencil B&W', value: 'High Contrast Black and White Vector Stencil' },
  { label: 'Lukisan Minyak', value: 'Classic Oil Painting' },
  { label: 'Sketsa Pensil', value: 'Detailed Pencil Sketch' },
  { label: 'Kustom', value: 'custom' }
];

const CARICATURE_STYLES = [
  { label: '3D Kartun', value: '3D Pixar Style Cartoon' },
  { label: 'Anime', value: 'Japanese Anime Style' },
  { label: 'Stiker Lucu', value: 'Adorable Chibi Sticker' },
  { label: 'Komik US', value: 'American Comic Book Style' },
  { label: 'Klasik', value: 'Classic Caricature with Big Head' },
  { label: 'Kustom', value: 'custom' }
];

export const ArtCaricatureTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, activeSubMenu }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [formData, setFormData] = useState({
        type: savedState?.formData?.type || 'Seni Lukis (Art)',
        style: savedState?.formData?.style || ART_STYLES[0].value,
        customStyle: savedState?.formData?.customStyle || '',
        prompt: savedState?.formData?.prompt || '',
    });

    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 4);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [isMagicLoading, setIsMagicLoading] = useState(false);
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    // Sync type with activeSubMenu from sidebar
    useEffect(() => {
        if (activeSubMenu === 'art') {
            setFormData(prev => ({ ...prev, type: 'Seni Lukis (Art)', style: ART_STYLES[0].value }));
        } else if (activeSubMenu === 'karikatur') {
            setFormData(prev => ({ ...prev, type: 'Karikatur', style: CARICATURE_STYLES[0].value }));
        }
    }, [activeSubMenu]);

    useEffect(() => {
        onSaveState && onSaveState({ file, formData, ratio, count, gridCols, loading, results });
    }, [file, formData, ratio, count, gridCols, loading, results]);

    // Switch styles based on type
    useEffect(() => {
        const styles = formData.type === 'Karikatur' ? CARICATURE_STYLES : ART_STYLES;
        const exists = styles.some(s => s.value === formData.style);
        if (!exists) setFormData(p => ({ ...p, style: styles[0].value }));
    }, [formData.type]);

    const handleMagicPrompt = async () => {
        if (!file) return showToast("Unggah foto terlebih dahulu!", true);
        setIsMagicLoading(true);
        try {
            const finalStyle = formData.style === 'custom' ? formData.customStyle : formData.style;
            const prompt = `Analyze this photo, the art type (${formData.type}), and style (${finalStyle}). 
            Suggest ONE creative additional detail in Indonesian that would enhance this transformation. 
            Respond ONLY with the suggestion text.`;
            
            const res = await fetchGemini("gemini-3-flash-preview", {
                contents: [{ parts: [
                    { inlineData: { mimeType: file.type, data: file.base64 } },
                    { text: prompt }
                ]}]
            });

            const text = res?.text;
            if (text) {
                const finalPrompt = text.trim();
                setFormData(p => ({ ...p, prompt: finalPrompt }));
                onSaveState({ formData: { ...formData, prompt: finalPrompt } });
                showToast("Magic Prompt siap!", false);
            }
        } catch (e) {
            showToast("Gagal analisis foto.", true);
        } finally {
            setIsMagicLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Mohon unggah foto terlebih dahulu!", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const finalStyle = formData.style === 'custom' ? formData.customStyle : formData.style;
            let prompt = `Transform the subject in the photo into a high-quality piece of art. 
            CRITICAL: Maintain the recognizable identity perfectly.
            - Type: ${formData.type}.
            - Style: ${finalStyle}.`;

            if (finalStyle.toLowerCase().includes('stencil')) {
                prompt += ` CRITICAL: Use ONLY solid black and solid white. Minimalistic but recognizable.`;
            }
            if (formData.type === 'Karikatur') {
                prompt += ` Exaggerate facial features slightly for a humorous effect while keeping identity unmistakable.`;
            }
            if (formData.prompt) {
                prompt += `\n- Additional Instruction: ${formData.prompt}.`;
            }
            prompt += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, different person.`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: prompt }];
                const cropped = await cropImageBase64(file.base64, file.type, ratio);
                parts.push({ inlineData: { mimeType: file.type, data: cropped } });

                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else throw new Error("Gagal memproses karya seni.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleEditConfirm = async (instr: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this artwork: ${instr}. Maintain original artistic style and facial identity perfectly. High quality.` }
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
        } catch (e: any) { showToast(e.message, true); }
        finally { setIsEditingProcessing(false); }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `art_${Date.now()}_${i + 1}.png`; link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? "bg-black border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500";
    const activeStyles = formData.type === 'Karikatur' ? CARICATURE_STYLES : ART_STYLES;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT: CONTROLS (Maximizing layout by removing card container) */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-6">
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                            <Camera size={12} className="text-emerald-500" /> 1. Unggah Foto Wajah
                        </label>
                        <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-48 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                            {file ? (
                                <div className="relative w-full h-full group">
                                    <PreviewWithSave file={file} onSave={showToast}>
                                        <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all"><X size={14}/></button>
                                    </PreviewWithSave>
                                </div>
                            ) : (
                                <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className="w-full flex flex-col items-center">
                                    <ImageIconLucide size={32} className="text-gray-500 opacity-40 mb-2" />
                                    <p className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-widest">Klik atau seret foto wajah</p>
                                </DragDropUpload>
                            )}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">2. Pilih Jenis Transformasi</label>
                        <div className={`p-1 rounded-2xl border ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} flex gap-1`}>
                            {['Seni Lukis (Art)', 'Karikatur'].map(t => (
                                <button 
                                    key={t}
                                    onClick={() => setFormData(p => ({ ...p, type: t }))}
                                    className={`flex-1 py-3 rounded-xl text-[10px] font-bold transition-all flex items-center justify-center gap-2 ${formData.type === t ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-300 bg-transparent'}`}
                                >
                                    {t === 'Karikatur' ? <Laugh size={14}/> : <Palette size={14}/>}
                                    {t.split('(')[0]}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">3. Pilih Gaya</label>
                        <div className="grid grid-cols-2 gap-2">
                            {activeStyles.map(s => (
                                <button 
                                    key={s.label}
                                    onClick={() => setFormData(p => ({ ...p, style: s.value }))}
                                    className={`p-3 rounded-xl border text-[9px] font-bold transition-all active:scale-95 text-center truncate ${formData.style === s.value ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : isDarkMode ? 'bg-transparent border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-transparent border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">4. Instruksi Tambahan</label>
                            <button onClick={handleMagicPrompt} disabled={isMagicLoading || !file} className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full text-[9px] font-bold uppercase hover:bg-emerald-500 hover:text-white transition-all disabled:opacity-30"> {isMagicLoading ? <Loader2 size={10} className="animate-spin" /> : <Wand2 size={10} />} Magic Prompt </button>
                        </div>
                        <textarea value={formData.prompt} onChange={e => setFormData(p => ({ ...p, prompt: e.target.value }))} placeholder="Detail tambahan: ganti latar belakang, ubah ekspresi..." className={`w-full p-4 rounded-2xl text-[10px] h-20 border outline-none resize-none transition-all ${inputClass}`} />
                    </div>

                    <div className="space-y-4 pt-4 border-t border-zinc-800">
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['3:4', '1:1', '9:16', '16:9']} />
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah" />
                        <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50`}> {loading ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>} <span className="text-sm tracking-wide uppercase">Buat Karya Seni AI</span> </button>
                        {loading && <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"><XCircle size={14}/> Batalkan</button>}
                    </div>
                </div>
            </div>

            {/* RESULTS PANEL */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Palette size={18} className="text-emerald-500"/>
                            <div className="flex flex-col">
                                <h3 className="text-sm font-bold uppercase tracking-wider">{formData.type}</h3>
                                <span className="text-[9px] font-bold text-zinc-500 uppercase">HASIL GENERASI AI</span>
                            </div>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button> ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase transition-all shadow-lg active:scale-95"><Archive size={14}/> DOWNLOAD SEMUA</button> )}
                    </div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar flex items-center justify-center bg-black/10">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName={`art-caricature-${activeSubMenu}`} emptyIcon={<Palette size={32}/>} onEdit={setEditingIndex} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
        </div>
    );
};
