
import React, { useState, useEffect, useRef } from 'react';
import { Heart, User, Users, Camera, Sparkles, X, LayoutGrid, Archive, XCircle, Wand2, Palette, Image as ImageIconLucide, UploadCloud, Loader2, Info, Smile, HeartHandshake, Trash2, Download } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const FotoPasanganTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // Assets
    const [manFile, setManFile] = useState<any>(savedState?.manFile || null);
    const [womanFile, setWomanFile] = useState<any>(savedState?.womanFile || null);
    const [refFile, setRefFile] = useState<any>(savedState?.refFile || null);
    
    // Config
    const [pose, setPose] = useState(savedState?.pose || "Hidung Bersentuhan (Intim)");
    const [tone, setTone] = useState(savedState?.tone || "bw");
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    // Status
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    useEffect(() => {
        onSaveState && onSaveState({ 
            manFile, womanFile, refFile, pose, tone, ratio, count, gridCols, loading, results 
        });
    }, [manFile, womanFile, refFile, pose, tone, ratio, count, gridCols, loading, results]);

    const handleGenerate = async () => {
        if (!manFile || !womanFile) return showToast("Upload foto Pria dan Wanita wajib!", true);
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            let posePrompt = pose.includes("Hidung Bersentuhan") 
                ? "Pose: Intimate profile close-up. The Man and Woman have their noses gently touching. They are smiling softly and romantically at each other." 
                : `Pose: ${pose}. The couple should be very close, showing deep intimacy and connection.`;

            let stylePrompt = "";
            if (tone === 'bw') {
                stylePrompt = "High contrast chiaroscuro studio lighting, dramatic shadows, black and white fine art photography, monochrome.";
            } else if (tone === 'sepia') {
                stylePrompt = "Soft vintage studio lighting, warm glow, classic sepia tone, nostalgic film grain.";
            } else {
                stylePrompt = "Cinematic studio lighting, teal and orange undertones, rich cinematic colors, moody atmosphere.";
            }

            const prompt = `Create a highly artistic and emotional studio portrait of the couple.
            CRITICAL: Use the exact faces from the provided source images. 
            Image 1 is the Man, Image 2 is the Woman. Preserve their facial identity perfectly.
            ${posePrompt}
            Background: Solid pure black or very dark studio background.
            Style: ${stylePrompt}.
            Visuals: Professional 8k resolution, sharp focus on eyes, realistic skin texture.
            ${refFile ? "Follow the composition and artistic direction of the third reference image." : ""}`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: prompt + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted faces, cartoonish, low quality.` }];
                const croppedMan = await cropImageBase64(manFile.base64, manFile.type, ratio);
                parts.push({ inlineData: { mimeType: manFile.type, data: croppedMan } });
                const croppedWoman = await cropImageBase64(womanFile.base64, womanFile.type, ratio);
                parts.push({ inlineData: { mimeType: womanFile.type, data: croppedWoman } });
                if (refFile) parts.push({ inlineData: { mimeType: refFile.type, data: refFile.base64 } });
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { onSaveState({ loading: false, results: imgs }); triggerMobileFullscreen(); showToast("Potret Cinta berhasil diciptakan!", false); }
            else throw new Error("Gagal menghasilkan gambar.");
        } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); onSaveState({ loading: false }); } finally { abortControllerRef.current = null; }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this artistic couple photo: ${instruction}. Keep facial identities consistent. High quality.` }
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
    };

    const handleDownloadAll = async () => {
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `potret_cinta_${i+1}.png`; link.click();
            await new Promise(r => setTimeout(r, 300));
        }
    };

    const uploadBoxClass = `h-40 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-[#0f1115] border-zinc-800 hover:bg-[#15181f]' : 'bg-white border-gray-300 hover:bg-gray-50'}`;
    const containerClass = isDarkMode ? "bg-black border-gray-500/50" : "bg-white border-gray-500/50";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT SIDE: CONTROLS (Maximizing layout by removing card container) */}
            <div className="lg:col-span-5 space-y-6">
                <div className={`p-4 rounded-2xl border flex items-start gap-4 ${isDarkMode ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100'}`}>
                    <HeartHandshake className="text-emerald-500 shrink-0" size={24} />
                    <div>
                        <p className={`text-[11px] font-black uppercase tracking-wider text-emerald-500`}>Potret Cinta AI</p>
                        <p className={`text-[10px] leading-relaxed font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>Buat potret artistik hitam-putih atau sinematik yang intim dari foto masing-masing pasangan.</p>
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60 text-center block">Subjek Pria</label>
                            <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setManFile)} className={uploadBoxClass}>
                                {manFile ? (
                                    <div className="relative w-full h-full group">
                                        <img src={`data:${manFile.type};base64,${manFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setManFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg shadow-lg"><Trash2 size={12}/></button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center gap-1 opacity-40">
                                        <User size={24} /><span className="text-[9px] font-bold uppercase tracking-widest">Foto Wajah</span>
                                    </div>
                                )}
                            </DragDropUpload>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-black uppercase tracking-widest opacity-60 text-center block">Subjek Wanita</label>
                            <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setWomanFile)} className={uploadBoxClass}>
                                {womanFile ? (
                                    <div className="relative w-full h-full group">
                                        <img src={`data:${womanFile.type};base64,${womanFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setWomanFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg shadow-lg"><Trash2 size={12}/></button>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center justify-center gap-1 opacity-40">
                                        <User size={24} /><span className="text-[9px] font-bold uppercase tracking-widest">Foto Wajah</span>
                                    </div>
                                )}
                            </DragDropUpload>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Pilih Pose & Emosi</label>
                        <div className="grid grid-cols-2 gap-2">
                            {["Hidung Bersentuhan (Intim)", "Saling Menatap (Romantis)", "Ciuman Kening (Lembut)", "Tertawa Bersama (Candid)"].map(p => (
                                <button 
                                    key={p} 
                                    onClick={() => setPose(p)} 
                                    className={`p-3 rounded-xl border text-[9px] font-black transition-all active:scale-95
                                        ${pose === p 
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                            : 'bg-white text-gray-500 border-gray-500/50 dark:bg-zinc-800 dark:text-gray-400 dark:border-zinc-700'}`}
                                > 
                                    {p.split('(')[0]} 
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest opacity-60">Tone Warna</label>
                        <div className="grid grid-cols-3 gap-2">
                            {[{ id: 'bw', label: 'B&W Dramatis' }, { id: 'sepia', label: 'Classic Sepia' }, { id: 'color', label: 'Cinematic Color' }].map(t => (
                                <button 
                                    key={t.id} 
                                    onClick={() => setTone(t.id)} 
                                    className={`p-3 rounded-xl border text-[9px] font-black transition-all active:scale-95
                                        ${tone === t.id 
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                            : 'bg-white text-gray-500 border-gray-500/50 dark:bg-zinc-800 dark:text-gray-400 dark:border-zinc-700'}`}
                                > 
                                    {t.label} 
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4 pt-2 border-t border-zinc-800">
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah" />
                        <button onClick={handleGenerate} disabled={loading || !manFile || !womanFile} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-black shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Wand2 size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Ciptakan Potret</span> 
                        </button>
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-900 bg-black/40' : 'border-gray-200 bg-gray-50/50'} flex items-center justify-between px-8`}>
                        <div className="flex items-center gap-6">
                            <HeartHandshake size={28} className="text-emerald-500" />
                            
                            {/* Grid Controls Capsule */}
                            <div className={`flex p-1 rounded-xl border items-center gap-1 ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-300'}`}>
                                <LayoutGrid size={14} className="mx-2 opacity-40" />
                                {[1, 2, 3].map(n => (
                                    <button 
                                        key={n} 
                                        onClick={() => setGridCols(n)} 
                                        className={`w-8 h-8 flex items-center justify-center rounded-lg text-[10px] font-black transition-all
                                            ${gridCols === n 
                                                ? 'bg-emerald-600 text-white' 
                                                : 'bg-white text-gray-500 border border-gray-500/50 dark:bg-zinc-800 dark:text-gray-400 dark:border-zinc-700'}`}
                                    > 
                                        {n} 
                                    </button>
                                ))}
                            </div>
                        </div>

                        {results.length > 1 && !loading && ( 
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl active:scale-95 animate-in fade-in zoom-in-95">
                                <Archive size={14}/> DOWNLOAD SEMUA
                            </button> 
                        )}
                    </div>
                    
                    <div className={`flex-1 p-8 overflow-y-auto custom-scrollbar flex items-center justify-center ${isDarkMode ? 'bg-black' : 'bg-white'}`}>
                        <ImageGallery 
                            images={results} 
                            ratio={ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="potret-cinta-ai" 
                            emptyIcon={<HeartHandshake />} 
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
