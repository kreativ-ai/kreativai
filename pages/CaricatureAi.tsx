
import React, { useState, useEffect, useRef } from 'react';
import { Laugh, Sparkles, Loader2, Wand2, Camera, X, XCircle, LayoutGrid, Archive, Image as ImageIconLucide } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

// Styles derived from provided JSON spec
const CARICATURE_STYLES = [
  { 
    id: '3d_pixar', 
    label: '3D Pixar', 
    prompt: 'Create a 3D Pixar-style miniature character based on the uploaded photo. Large expressive eyes, soft rounded facial features, friendly proportions. Smooth plastic-like skin texture with subtle subsurface scattering. Bright cinematic lighting, vibrant colors, soft shadows. Stylized head slightly larger than body, cute collectible figurine look. High-quality 3D render, studio background, ultra clean and polished.' 
  },
  { 
    id: 'anime', 
    label: 'Anime', 
    prompt: 'Transform the subject into an anime-style miniature figurine. Sharp anime eyes with detailed highlights, simplified nose and mouth. Clean anime line-art inspired facial structure, smooth cel-shaded skin. Proportional chibi-mini body but still elegant. Soft lighting, pastel or cinematic anime color grading. High-detail anime illustration mixed with 3D miniature aesthetics.' 
  },
  { 
    id: 'sticker_chibi', 
    label: 'Stiker Chibi', 
    prompt: 'Create a chibi sticker-style miniature from the uploaded photo. Very large head, tiny body, exaggerated cute expression. Bold outlines, simplified shapes, flat but vibrant colors. Sticker-like finish with clean edges and soft shadow underneath. Minimal background, emoji-like, adorable and expressive. Looks like a premium messaging app sticker.' 
  },
  { 
    id: 'comic_us', 
    label: 'Komik US', 
    prompt: 'Convert the subject into a US comic-style miniature figure. Strong gold facial shadows, heroic proportions. High-contrast lighting, dramatic highlights, sharp ink-style outlines. Comic-book color grading, semi-realistic painted texture. Looks like a collectible superhero figurine from a comic universe. Dynamic pose with cinematic depth.' 
  },
  { 
    id: 'classic', 
    label: 'Klasik', 
    prompt: 'Transform the subject into a classic miniature statue-style figure inspired by classical sculpture and renaissance portrait aesthetics. Soft natural lighting, muted colors, refined facial expressions. Marble or porcelain-like texture with subtle surface details. Elegant, timeless, museum-quality miniature artwork. Clean and minimal background.' 
  },
  { 
    id: 'cyberpunk', 
    label: 'Cyberpunk', 
    prompt: 'Create a cyberpunk-style miniature character from the uploaded photo. Neon lighting, futuristic outfit accents, glowing cybernetic details. Dark moody environment with purple, cyan, and magenta highlights. High-tech textures, holographic elements, cyber city atmosphere. Stylized sci-fi miniature figurine with dramatic lighting and cinematic depth.' 
  }
];

const GLOBAL_INSTRUCTION = "Transform the uploaded photo into a high-quality miniature-style image. Preserve the main subject's facial identity, pose, and proportions from the original photo. Apply a miniature figurine aesthetic with realistic lighting, detailed textures, and clean edges. The subject should look like a collectible figure or diorama miniature.";
const MINIATURE_NEGATIVE = "blurry, low resolution, pixelated, noisy, overexposed, underexposed, distorted face, deformed body, extra limbs, missing limbs, inaccurate facial features, wrong anatomy, text, watermark, logo, signature, oversharpen, harsh shadows, flat lighting, messy background, cropped head, cut body, real human skin texture, photorealistic portrait";

export const CaricatureAiTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [style, setStyle] = useState(savedState?.style || CARICATURE_STYLES[0].id);
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const [prompt, setPrompt] = useState(savedState?.prompt || '');

    useEffect(() => { 
        onSaveState && onSaveState({ file, style, ratio, count, gridCols, loading, results, prompt }); 
    }, [file, style, ratio, count, gridCols, loading, results, prompt]);

    const handleGenerate = async () => {
        if (!file) return showToast("Mohon unggah foto terlebih dahulu!", true);
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            const selectedStyleObj = CARICATURE_STYLES.find(s => s.id === style) || CARICATURE_STYLES[0];
            
            const promptFinal = `${GLOBAL_INSTRUCTION}
            STYLE SPECIFIC: ${selectedStyleObj.prompt}
            USER INSTRUCTIONS: ${prompt || 'No additional instructions'}.
            \n\nNegative Prompt: ${MINIATURE_NEGATIVE}`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: promptFinal }];
                const cropped = await cropImageBase64(file.base64, file.type, ratio);
                parts.push({ inlineData: { mimeType: file.type, data: cropped } });
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });
            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { 
                onSaveState({ loading: false, results: imgs }); 
                triggerMobileFullscreen(); 
            } else throw new Error("Gagal memproses karikatur.");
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
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: [ { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, { text: `Edit this figurine caricature: ${instr}. Keep subject likeness 100% and maintain miniature style. High quality.` } ] }] });
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) { const updated = [...results]; updated[editingIndex] = imgData; onSaveState({ results: updated }); setEditingIndex(null); showToast("Berhasil diedit!", false); }
        } catch (e: any) { showToast(e.message, true); } finally { setIsEditingProcessing(false); }
    };

    // --- Added missing handleCancel function to fix reference error ---
    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        onSaveState({ loading: false });
        showToast("Proses dibatalkan", false);
    };

    const handleDownloadAll = async () => { 
        for (let i = 0; i < results.length; i++) { 
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `karikatur_ai_${Date.now()}_${i + 1}.png`; 
            link.click(); 
            await new Promise(r => setTimeout(r, 300)); 
        } 
    };
    
    const inputClass = isDarkMode 
        ? "bg-black border-zinc-800 text-gray-200 focus:border-emerald-500" 
        : "bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT: CONTROLS */}
            <div className="lg:col-span-4 space-y-8">
                <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">1. Unggah Foto Wajah</label>
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-56 border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                        {file ? <div className="relative w-full h-full group"><img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /><button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg active:scale-90 transition-transform"><X size={16}/></button></div> : <Camera size={40} className="opacity-20" />}
                    </DragDropUpload>
                </div>

                <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">2. PILIH GAYA KARIKATUR</label>
                    <div className="grid grid-cols-2 gap-3"> 
                        {CARICATURE_STYLES.map(s => ( 
                            <button 
                                key={s.id} 
                                onClick={() => setStyle(s.id)} 
                                className={`p-4 rounded-xl border text-[11px] font-black tracking-tight transition-all active:scale-95 ${style === s.id ? 'bg-[#10b981] text-white border-[#10b981] shadow-lg shadow-emerald-900/30' : isDarkMode ? 'bg-[#15181f] border-zinc-800 text-gray-400 hover:text-white' : 'bg-white border-gray-200 text-gray-600'}`} 
                            > 
                                {s.label} 
                            </button> 
                        ))} 
                    </div>
                </div>

                <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">3. INSTRUKSI KHUSUS</label>
                    <textarea 
                        value={prompt}
                        onChange={e => setPrompt(e.target.value)}
                        placeholder="Misal: Buat senyum lebih lebar..."
                        className={`w-full p-6 rounded-[1.5rem] text-xs h-32 border outline-none resize-none transition-all ${inputClass}`}
                    />
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['1:1', '3:4', '16:9']} />
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah" />
                    <button onClick={handleGenerate} disabled={loading || !file} className="w-full py-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-black shadow-xl uppercase tracking-widest text-xs transition-all active:scale-95 disabled:opacity-50">
                        {loading ? <Loader2 className="animate-spin mr-2 inline" size={16}/> : <Wand2 className="mr-2 inline" size={16}/>}
                        Buat Karikatur
                    </button>
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                            <XCircle size={14}/> Batalkan Proses
                        </button>
                    )}
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[3rem] border ${isDarkMode ? 'bg-black border-gray-500/50' : 'bg-white border-gray-500/50'} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-5 border-b ${isDarkMode ? 'border-zinc-900 bg-black/40' : 'border-gray-100'} flex items-center justify-between px-10`}>
                        <div className="flex items-center gap-4">
                            <Laugh size={24} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => <button key={n} onClick={() => setGridCols(n)} className={`w-8 h-8 flex items-center justify-center rounded-lg text-[10px] font-black transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>)}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-xl active:scale-95"><Archive size={14}/> DOWNLOAD SEMUA</button> )}
                    </div>
                    <div className="flex-1 p-10 overflow-y-auto custom-scrollbar flex items-center justify-center">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="karikatur-ai" emptyIcon={<Laugh />} targetCount={count} onEdit={setEditingIndex} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
        </div>
    );
};
