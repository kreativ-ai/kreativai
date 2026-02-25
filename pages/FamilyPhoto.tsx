import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, Camera, Upload, Trash2, Check, Sparkles, Loader2, 
  XCircle, Archive, LayoutGrid, Wand2, X, Info, Plus
} from 'lucide-react';
import { 
  fileToBase64, cropImageBase64, fetchGemini, 
  GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen 
} from '../utils';
import { 
  DragDropUpload, RatioSelector, CountSlider, ImageGallery, 
  PreviewWithSave, EditSceneModal 
} from '../components/UI';

const THEME_OPTIONS = [
  "Mafia", "Yakuza", "Agen Rahasia", "Pejuang Abad Pertengahan", 
  "Prajurit Romawi", "Bajak Laut", "Robot Futuristik", 
  "Pahlawan Super", "Ibadah Haji/Umrah", "Kustom"
];

const LOCATION_OPTIONS = [
  "Pantai", "Taman", "Air Terjun", "Gunung", 
  "Ruang Tamu", "Pusat Kota", "Studio Foto", "Kustom"
];

export const FamilyPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [selectedTheme, setSelectedTheme] = useState(savedState?.selectedTheme || THEME_OPTIONS[0]);
    const [customTheme, setCustomTheme] = useState(savedState?.customTheme || "");
    const [selectedLocation, setSelectedLocation] = useState(savedState?.selectedLocation || LOCATION_OPTIONS[0]);
    const [customLocation, setCustomLocation] = useState(savedState?.customLocation || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);

    const [results, setResults] = useState<string[]>(savedState?.results || []);
    const [loading, setLoading] = useState(savedState?.loading || false);
    const abortControllerRef = useRef<AbortController | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    useEffect(() => {
        onSaveState && onSaveState({ 
            file, selectedTheme, customTheme, selectedLocation, 
            customLocation, ratio, count, gridCols, results, loading 
        });
    }, [file, selectedTheme, customTheme, selectedLocation, customLocation, ratio, count, gridCols, results, loading]);

    const handleGenerate = async () => {
        if (!file) return showToast("Unggah foto keluarga Anda terlebih dahulu!", true);
        
        onSaveState({ loading: true, results: [] });
        setLoading(true);
        setResults([]);
        abortControllerRef.current = new AbortController();

        try {
            const themeVal = selectedTheme === 'Kustom' ? customTheme : selectedTheme;
            const locationVal = selectedLocation === 'Kustom' ? customLocation : selectedLocation;

            let prompt = `Photorealistic Family Portrait transformation.
            The source image contains a family. 
            TASK: Transform the family members from the image into a new scene.
            
            CRITICAL IDENTITY RULES:
            - Preserve the exact facial features, ages, and likeness of every person in the source image.
            - Maintain the family composition/structure.
            
            SCENE DETAILS:
            - Theme: ${themeVal}. Everyone should be wearing outfits matching this theme.
            - Location: ${locationVal}.
            
            Quality: Professional photography, 8k resolution, cinematic lighting, realistic skin textures, high-end studio or outdoor look.
            \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted faces, changing identity, messy features, different people.`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [
                    { inlineData: { mimeType: file.type, data: file.base64 } },
                    { text: prompt }
                ];

                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                setResults(imgs);
                triggerMobileFullscreen();
                showToast("Sewa Fotografer AI Berhasil!", false);
            } else throw new Error("Gagal memproses foto.");

        } catch (error: any) {
            if (error.name !== 'AbortError') showToast(error.message, true);
        } finally {
            setLoading(false);
            abortControllerRef.current = null;
        }
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setLoading(false);
    };

    const handleEditConfirm = async (instr: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this family photo: ${instr}. Keep facial identities 100% consistent. High quality.` }
                ] }]
            });
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) {
                const updated = [...results];
                updated[editingIndex] = imgData;
                setResults(updated);
                setEditingIndex(null);
                showToast("Berhasil disempurnakan!", false);
            }
        } catch (e: any) { showToast(e.message, true); }
        finally { setIsEditingProcessing(false); }
    };

    const handleDownloadAll = async () => {
        if (!results || results.length === 0) return;
        showToast(`Mengunduh ${results.length} gambar...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); 
            link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `family_shoot_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const StepLabel = ({ num, text }: { num: number, text: string }) => (
        <div className="flex items-center gap-3 mb-4">
            <div className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center text-[10px] font-bold text-white">{num}</div>
            <span className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{text}</span>
        </div>
    );

    const inputClass = isDarkMode ? "bg-zinc-800 border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-white border-gray-300 text-gray-900 focus:border-emerald-500";
    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
                {/* 1. Unggah Foto */}
                <div className="space-y-3">
                    <StepLabel num={1} text="Unggah Foto Keluarga" />
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-40 border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-300'}`}>
                        {file ? (
                            <div className="relative w-full h-full group p-4">
                                <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain" />
                                <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-3 right-3 p-2 bg-red-500 text-white rounded-xl shadow-lg active:scale-90 transition-transform"><Trash2 size={16}/></button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-gray-400 opacity-60">
                                <Plus size={32} />
                                <p className="text-[10px] font-bold uppercase tracking-widest">Pilih Foto Utama</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                {/* 2. Pilih Tema */}
                <div className="space-y-3">
                    <StepLabel num={2} text="Pilih Tema Foto" />
                    <div className="flex flex-wrap gap-2">
                        {THEME_OPTIONS.map(opt => (
                            <button 
                                key={opt}
                                onClick={() => setSelectedTheme(opt)}
                                className={`py-2.5 px-4 rounded-xl border text-[11px] font-bold transition-all active:scale-95 flex items-center gap-2
                                    ${selectedTheme === opt 
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                        : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                            >
                                {selectedTheme === opt && <Check size={14} />}
                                {opt}
                            </button>
                        ))}
                    </div>
                    {selectedTheme === 'Kustom' && (
                        <input 
                            value={customTheme}
                            onChange={e => setCustomTheme(e.target.value)}
                            placeholder="Contoh: Petualang Rimba, Keluarga Kerajaan..."
                            className={`w-full p-3 rounded-xl text-xs font-bold border outline-none animate-in slide-in-from-top-1 ${inputClass}`}
                        />
                    )}
                </div>

                {/* 3. Pilih Lokasi */}
                <div className="space-y-3">
                    <StepLabel num={3} text="Pilih Lokasi Foto" />
                    <div className="flex flex-wrap gap-2">
                        {LOCATION_OPTIONS.map(opt => (
                            <button 
                                key={opt}
                                onClick={() => setSelectedLocation(opt)}
                                className={`py-2.5 px-4 rounded-xl border text-[11px] font-bold transition-all active:scale-95 flex items-center gap-2
                                    ${selectedLocation === opt 
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                        : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                            >
                                {selectedLocation === opt && <Check size={14} />}
                                {opt}
                            </button>
                        ))}
                    </div>
                    {selectedLocation === 'Kustom' && (
                        <input 
                            value={customLocation}
                            onChange={e => setCustomLocation(e.target.value)}
                            placeholder="Contoh: Menara Eiffel, Hutan Pinus, Kapal Pesiar..."
                            className={`w-full p-3 rounded-xl text-xs font-bold border outline-none animate-in slide-in-from-top-1 ${inputClass}`}
                        />
                    )}
                </div>

                {/* 4. Rasio & Generate */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <StepLabel num={4} text="Pilih Rasio" />
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                    
                    <div className="space-y-3">
                        <div className="flex justify-between items-center px-1">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">5. Jumlah Variasi</label>
                            <span className="text-xs font-black text-emerald-500">{count} Foto</span>
                        </div>
                        <CountSlider count={count} onChange={setCount} min={1} max={4} label="" isDarkMode={isDarkMode} themeColor="emerald" />
                    </div>

                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Mulai Pemotretan AI</span> 
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-5 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between`}>
                        <div className="flex items-center gap-4">
                            <Home size={20} className="text-emerald-500" />
                            <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Studio Foto Keluarga</h3>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2].map(n => (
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
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl active:scale-95">
                                <Archive size={14}/> DOWNLOAD
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="family-shoot" 
                            emptyIcon={<Home size={48} strokeWidth={1}/>} 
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