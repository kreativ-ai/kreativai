
import React, { useState, useEffect, useRef } from 'react';
// Fix: Added Loader2 to the imports from lucide-react
import { Camera, User, Sparkles, X, LayoutGrid, Archive, XCircle, Wand2, Info, ToyBrick, Baby, Smile, Download, Loader2, MessageSquare } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const KidsPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [gender, setGender] = useState(savedState?.gender || 'Laki-laki');
    const [style, setStyle] = useState(savedState?.style || 'Sekolah');
    const [expression, setExpression] = useState(savedState?.expression || 'Tersenyum');
    const [additionalPrompt, setAdditionalPrompt] = useState(savedState?.additionalPrompt || "");
    const [count, setCount] = useState(savedState?.count || 2);
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    const abortControllerRef = useRef<AbortController | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    useEffect(() => {
        onSaveState && onSaveState({ file, gender, style, expression, additionalPrompt, count, ratio, results, loading, gridCols });
    }, [file, gender, style, expression, additionalPrompt, count, ratio, results, loading, gridCols]);

    const handleGenerate = async () => {
        if (!file) return showToast("Upload foto anak terlebih dahulu!", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const stylePrompts: any = {
                'Sekolah': 'Cheerful school setting, wearing a neat school uniform, classroom or playground background.',
                'Majalah': 'Professional kids fashion magazine style, studio lighting, high-end children clothing, minimalist clean background.',
                'Kostum': 'Wearing a high-quality superhero or princess costume, magical or epic cinematic background matching the costume.',
                'Ultah': 'Birthday celebration scene, colorful balloons, birthday cake with candles, confetti, festive atmosphere.'
            };

            const expressionPrompts: any = {
                'Tersenyum': 'happy smiling face looking at camera',
                'Melambai': 'waving hand happily at camera',
                'Duduk': 'sitting down politely and sweetly'
            };

            const prompt = `Professional photo of the child from the source image. 
            
            CRITICAL IDENTITY INSTRUCTION:
            - You MUST use the exact facial features and identity of the child in the provided reference image.
            - The generated face must look 100% IDENTICAL to the source photo.
            - Maintain eye shape, nose structure, lips, and unique facial characteristics.
            - Do NOT generate a random child. Clone the identity.
            
            Gender: ${gender}.
            Style: ${stylePrompts[style] || style}.
            Pose/Expression: ${expressionPrompts[expression] || expression}.
            ${additionalPrompt ? `Additional context: ${additionalPrompt}.` : ''}
            Visual style: Professional photography, sharp focus on the child, soft bokeh background, vibrant colors, 8k resolution, cinematic lighting.`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                
                const parts: any[] = [];
                const croppedBase64 = await cropImageBase64(file.base64, file.type, ratio);
                parts.push({ inlineData: { mimeType: file.type, data: croppedBase64 } });
                parts.push({ text: prompt + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, adult, old person, different face, blurry identity.` });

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
            } else {
                throw new Error("Gagal memproses foto anak.");
            }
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

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this photo of a child: ${instruction}. Maintain the child's facial identity perfectly. High quality.` }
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
        if (!results.length) return;
        showToast(`Mengunduh ${results.length} foto...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a');
            link.href = `data:image/png;base64,${results[i]}`;
            link.download = `anak_${new Date().getTime()}_${i + 1}.png`;
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const cardClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const optionBtnBase = `p-3 rounded-xl border font-bold text-xs transition-all flex items-center justify-center gap-2 active:scale-95`;
    const selectedBtnClass = `bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20`;
    const unselectedBtnClass = isDarkMode ? `bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700` : `bg-white border-gray-200 text-gray-600 hover:bg-gray-50`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* INPUT PANEL */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">1. Unggah Foto Anak</label>
                    <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-56 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {file ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={file} onSave={showToast}>
                                    <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                    <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all"><X size={14}/></button>
                                </PreviewWithSave>
                            </div>
                        ) : (
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className="w-full flex flex-col items-center">
                                <ToyBrick size={32} className="text-gray-500 opacity-40 mb-3" />
                                <p className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-widest">Klik atau seret foto anak</p>
                            </DragDropUpload>
                        )}
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Pilih Jenis Kelamin</label>
                    <div className="grid grid-cols-2 gap-3">
                        {['Laki-laki', 'Perempuan'].map(g => (
                            <button 
                                key={g} 
                                onClick={() => setGender(g)} 
                                className={`${optionBtnBase} ${gender === g ? selectedBtnClass : unselectedBtnClass}`}
                            >
                                <User size={14}/> {g}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. Pilih Gaya Foto</label>
                    <div className="grid grid-cols-2 gap-2">
                        {['Sekolah', 'Majalah', 'Kostum', 'Ultah'].map(s => (
                            <button 
                                key={s} 
                                onClick={() => setStyle(s)} 
                                className={`${optionBtnBase} ${style === s ? selectedBtnClass : unselectedBtnClass}`}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">4. Ekspresi Otomatis</label>
                    <div className="grid grid-cols-3 gap-2">
                        {['Tersenyum', 'Melambai', 'Duduk'].map(e => (
                            <button 
                                key={e} 
                                onClick={() => setExpression(e)} 
                                className={`${optionBtnBase} ${expression === e ? selectedBtnClass : unselectedBtnClass}`}
                            >
                                {e}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">5. Instruksi Tambahan (Opsional)</label>
                    <div className={`relative flex items-start gap-3 p-3 rounded-2xl border transition-all ${inputClass}`}>
                        <MessageSquare size={16} className="mt-1 opacity-40 flex-shrink-0" />
                        <textarea 
                            value={additionalPrompt} 
                            onChange={(e) => setAdditionalPrompt(e.target.value)}
                            placeholder="Contoh: Pakai topi koboi, latar salju..."
                            className="w-full bg-transparent text-xs outline-none resize-none h-16"
                        />
                    </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">6. Pilih Rasio</label>
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['1:1', '16:9', '3:4', '9:16']} />
                    </div>

                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">7. Jumlah Hasil</label>
                            <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500 text-white rounded-md">{count} Foto</span>
                        </div>
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="" />
                    </div>
                </div>

                <div className="pt-2">
                    <button 
                        onClick={handleGenerate} 
                        disabled={loading || !file} 
                        className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`}
                    >
                        {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />}
                        <span className="text-sm tracking-wide uppercase">Buat Foto Anak</span>
                    </button>
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                            <XCircle size={14}/> Batalkan Proses
                        </button>
                    )}
                </div>
            </div>

            {/* RESULTS AREA */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardClass} flex flex-col overflow-hidden shadow-2xl`}>
                    <div className={`p-5 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Baby size={18} className="text-emerald-500" />
                            <h3 className="text-sm font-bold">Hasil Foto Anak Anda</h3>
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
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-[0.1em] transition-all animate-in fade-in zoom-in-95 shadow-xl shadow-emerald-900/20">
                                <Archive size={14}/> DOWNLOAD SEMUA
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
                            featureName="foto-anak" 
                            emptyIcon={<Baby />} 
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
