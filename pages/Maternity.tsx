
import React, { useState, useEffect, useRef } from 'react';
// Added Trash2 to imports to fix missing component error
import { 
  Heart, Users, User, Sparkles, LayoutGrid, Archive, 
  Camera, Loader2, X, XCircle, Wand2, Flower2,
  Square, RectangleHorizontal, RectangleVertical, Scan, Trash2
} from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const MaternityTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // --- STATE MANAGEMENT ---
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [partnerFile, setPartnerFile] = useState<any>(savedState?.partnerFile || null);
    
    const [selections, setSelections] = useState({
        pose: savedState?.selections?.pose || "Standing showing bump",
        wardrobe: savedState?.selections?.wardrobe || "Elegant Flowing Gown",
        studio: savedState?.selections?.studio || "Bright Airy Studio with Flowers",
        custom: savedState?.selections?.custom || "",
        ratio: savedState?.selections?.ratio || "3:4",
        count: savedState?.selections?.count || 2
    });

    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    // Sync state
    useEffect(() => {
        onSaveState && onSaveState({ file, partnerFile, selections, gridCols, loading, results });
    }, [file, partnerFile, selections, gridCols, loading, results]);

    const handleInputChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
        const { id, value } = e.target;
        const key = id.replace('sf-maternity-', '').replace('-select', '').replace('-input', '');
        setSelections(p => ({ ...p, [key]: value }));
    };

    // --- CORE LOGIC: GENERATE ---
    const handleGenerate = async () => {
        if (!file) return showToast("Mohon unggah foto Ibu Hamil terlebih dahulu.", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const { pose, wardrobe, studio, custom, ratio, count } = selections;
            
            let prompt = `Create a professional studio maternity photoshoot of the woman from the provided image.
            CRITICAL: You MUST Preserve the woman's exact face, facial features, and identity perfectly.
            Pose: ${pose}. Wardrobe: Wearing ${wardrobe}.
            Setting/Background: ${studio}. The lighting should be soft, warm, and elegant suitable for maternity.
            Style: Professional photography, high resolution, emotive and beautiful, 8k resolution.`;
            
            if (custom) prompt += ` Additional instructions: ${custom}.`;
            if (partnerFile) prompt += ` Important: Include the person(s) from the second provided image (partner/child) in the scene, interacting lovingly with the pregnant woman.`;

            prompt += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, unnatural anatomy, low quality.`;

            // 1. Prepare base images (Cropped to target ratio for consistency)
            const croppedUser = await cropImageBase64(file.base64, file.type, ratio);
            const baseParts: any[] = [{ inlineData: { mimeType: file.type, data: croppedUser } }];
            
            if (partnerFile) {
                baseParts.push({ inlineData: { mimeType: partnerFile.type, data: partnerFile.base64 } });
            }

            // 2. Generate variations
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts: [...baseParts, { text: prompt + ` Variation ${i + 1}` }] }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio } } 
                }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else throw new Error("Gagal menghasilkan gambar.");

        } catch (error: any) {
            if (error.name !== 'AbortError') showToast(error.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); 
            link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `maternity_ai_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const btnBaseClass = (selected: boolean) => `flex-1 py-3 rounded-xl text-[10px] font-bold transition-all border ${
        selected ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
    }`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: CONTROLS (Maximizing layout by removing card container) */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-6">
                    
                    {/* 1. Foto Ibu Hamil */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                            <User size={12} className="text-emerald-500" /> 1. Foto Ibu Hamil (Wajib)
                        </label>
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-48 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                            {file ? (
                                <div className="relative w-full h-full group">
                                    <PreviewWithSave file={file} onSave={showToast}>
                                        <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                        {/* Added Trash2 component below */}
                                        <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-10"><Trash2 size={14}/></button>
                                    </PreviewWithSave>
                                </div>
                            ) : (
                                <div className="text-center opacity-40 flex flex-col items-center">
                                    <Camera size={32} className="mb-2" />
                                    <p className="text-[10px] font-bold uppercase tracking-widest px-4">Pilih Foto Ibu Hamil</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {/* 2. Partner (Optional) */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                            <Users size={12} className="text-emerald-500" /> 2. Foto Pasangan/Anak (Opsional)
                        </label>
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setPartnerFile)} className={`h-32 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                            {partnerFile ? (
                                <div className="relative w-full h-full group">
                                    <img src={`data:${partnerFile.type};base64,${partnerFile.base64}`} className="h-full w-full object-contain p-2" />
                                    {/* Added Trash2 component below */}
                                    <button onClick={(e) => {e.stopPropagation(); setPartnerFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><Trash2 size={12}/></button>
                                </div>
                            ) : (
                                <div className="text-center opacity-30 flex flex-col items-center">
                                    <Users size={24} className="mb-1" />
                                    <p className="text-[8px] font-bold uppercase tracking-widest">Tambah Suami / Anak</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {/* 3. Detail Settings */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Pose</label>
                            <select id="sf-maternity-pose-select" value={selections.pose} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}>
                                <option value="Standing showing bump">Berdiri (Pamer Perut)</option>
                                <option value="Sitting elegantly">Duduk Elegan</option>
                                <option value="Hand on belly">Tangan di Perut</option>
                                <option value="Looking at belly">Melihat ke Perut</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Pakaian</label>
                            <select id="sf-maternity-wardrobe-select" value={selections.wardrobe} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}>
                                <option value="Elegant Flowing Gown">Gaun Panjang</option>
                                <option value="Casual Jeans & White Shirt">Kasual (Jeans)</option>
                                <option value="Bodycon Maternity Dress">Dress Ketat</option>
                                <option value="Traditional Kebaya">Kebaya</option>
                            </select>
                        </div>
                    </div>

                    {/* 4. Tema Studio */}
                    <div className="space-y-3">
                        <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">4. Tema Studio</label>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { label: "Studio Bunga", value: "Bright Airy Studio with Flowers" },
                                { label: "Elegan Gelap", value: "Dark Moody Elegant Background" },
                                { label: "Bohemian", value: "Boho Style with Macrame" },
                                { label: "Taman Sore", value: "Outdoor Garden Sunset" }
                            ].map(st => (
                                <button 
                                    key={st.label} 
                                    onClick={() => setSelections(p => ({...p, studio: st.value}))} 
                                    className={btnBaseClass(selections.studio === st.value)}
                                >
                                    {st.label}
                                </button>
                            ))}
                        </div>
                        <input 
                            id="sf-maternity-custom-input"
                            type="text" 
                            value={selections.custom}
                            onChange={handleInputChange}
                            placeholder="Instruksi tambahan (opsional)..."
                            className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}
                        />
                    </div>

                    {/* Ratio & Count */}
                    <div className="space-y-4 pt-4 border-t border-zinc-800">
                        <RatioSelector ratio={selections.ratio} onChange={(r: string) => setSelections(p => ({...p, ratio: r}))} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['1:1', '3:4', '16:9']} />
                        <CountSlider count={selections.count} onChange={(c: number) => setSelections(p => ({...p, count: c}))} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Variasi" />
                        
                        <div className="pt-2">
                            <button 
                                onClick={handleGenerate} 
                                disabled={loading || !file} 
                                className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`}
                            >
                                {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />}
                                <span className="text-sm tracking-wide uppercase">Buat Foto Maternity</span>
                            </button>
                            {loading && (
                                <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-600/10 hover:bg-red-600/20 text-red-600 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                    <XCircle size={14}/> Batalkan Proses
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20 relative`}>
                    <div className={`p-4 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Heart size={18} className="text-emerald-500"/>
                            <div className="flex flex-col">
                                <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Studio Maternity</h3>
                                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">AI GENERATED</span>
                            </div>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 bg-black ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => (
                                    <button 
                                        key={n} 
                                        onClick={() => setGridCols(n)} 
                                        className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-50'}`}
                                    >
                                        {n}
                                    </button>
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
                        <ImageGallery 
                            images={results} 
                            ratio={selections.ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="maternity-ai" 
                            emptyIcon={<Heart size={48} strokeWidth={1} />} 
                            targetCount={selections.count}
                            onEdit={setEditingIndex}
                        />
                    </div>
                </div>
            </div>

            <EditSceneModal 
                isOpen={editingIndex !== null} 
                onClose={() => setEditingIndex(null)} 
                image={editingIndex !== null ? results[editingIndex] : null} 
                onConfirm={async (instruction: string) => {
                    if (editingIndex === null) return;
                    setIsEditingProcessing(true);
                    try {
                        const res = await fetchGemini("gemini-2.5-flash-image", {
                            contents: [{ parts: [
                                { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                                { text: `Edit this maternity photo: ${instruction}. Maintain the emotive theme and subject identity. High quality.` }
                            ] }]
                        });
                        const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
                        if (imgData) {
                            const updated = [...results];
                            updated[editingIndex] = imgData;
                            onSaveState({ results: updated });
                            setEditingIndex(null);
                            showToast("Berhasil disempurnakan!", false);
                        }
                    } catch (e: any) { showToast(e.message, true); }
                    finally { setIsEditingProcessing(false); }
                }} 
                isProcessing={isEditingProcessing} 
            />
        </div>
    );
};
