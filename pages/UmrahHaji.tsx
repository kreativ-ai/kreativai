import React, { useState, useEffect, useRef } from 'react';
import { 
  Plane, User, MapPin, Shirt, LayoutGrid, Archive, 
  Camera, Loader2, Sparkles, X, XCircle, Square, 
  RectangleHorizontal, RectangleVertical, Scan, Trash2 
} from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal, AiScannerOverlay } from '../components/UI';

export const UmrahHajiTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // --- STATE MANAGEMENT ---
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [selections, setSelections] = useState({
        gender: savedState?.selections?.gender || "Laki-laki",
        attire: savedState?.selections?.attire || "pakaian Ihram putih yang sesuai",
        location: savedState?.selections?.location || "Gaya pemotretan modern & profesional...",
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
        onSaveState && onSaveState({ file, selections, gridCols, loading, results });
    }, [file, selections, gridCols, loading, results]);

    // Handle analysis simulation
    useEffect(() => {
        if (file && results.length === 0 && !isAnalyzing) {
            setIsAnalyzing(true);
            setTimeout(() => setIsAnalyzing(false), 3000);
        }
    }, [file]);

    // --- CORE LOGIC: GENERATE ---
    const handleGenerate = async () => {
        if (!file) return showToast("Mohon unggah foto diri terlebih dahulu.", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const { gender, attire, location, ratio, count } = selections;
            
            let prompt = `Create a professional and high-quality photo of the person from the reference image, placed into an Umrah/Hajj setting.\nCRITICAL: You MUST Preserve the person's exact face, identity, and features perfectly. It must look exactly like them.\nSubject: The person is a ${gender} and should be wearing ${attire}. \nScene Setting: ${location}. \nStyle: High-quality studio photography, realistic, respectful, sharp details, 8k resolution.\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, messy hair, disrespectful, blurry eyes, low quality.`;

            const croppedUser = await cropImageBase64(file.base64, file.type, ratio);
            const baseParts = [{ inlineData: { mimeType: file.type, data: croppedUser } }];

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
            link.download = `umrah_haji_ai_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const btnBaseClass = (selected: boolean) => `flex-1 py-3 rounded-xl text-[10px] font-bold transition-all border ${
        selected ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
    }`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: CONTROLS - Card container removed */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <User size={12} className="text-emerald-500" /> 1. Unggah Foto Diri
                    </label>
                    <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className={`h-56 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                        {file ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={file} onSave={showToast}>
                                    <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                    {(isAnalyzing || loading) && <AiScannerOverlay />}
                                    <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-30"><Trash2 size={14}/></button>
                                </PreviewWithSave>
                            </div>
                        ) : (
                            <div className="text-center opacity-40 flex flex-col items-center">
                                <Camera size={32} className="mb-2" />
                                <p className="text-[10px] font-bold uppercase tracking-widest text-center px-4">Klik atau seret foto diri Anda</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">2. Pilih Jenis Kelamin</label>
                    <div className="flex gap-2">
                        <button onClick={() => setSelections(p => ({...p, gender: "Laki-laki"}))} className={btnBaseClass(selections.gender === "Laki-laki")}>Laki-laki</button>
                        <button onClick={() => setSelections(p => ({...p, gender: "Perempuan"}))} className={btnBaseClass(selections.gender === "Perempuan")}>Perempuan</button>
                    </div>
                </div>
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">3. Pilih Pakaian</label>
                    <div className="flex gap-2">
                        <button onClick={() => setSelections(p => ({...p, attire: "pakaian Ihram putih yang sesuai"}))} className={btnBaseClass(selections.attire === "pakaian Ihram putih yang sesuai")}>Pakaian Ihram</button>
                        <button onClick={() => setSelections(p => ({...p, attire: "pakaian bebas yang sopan (misal: kemeja koko atau batik untuk pria, gamis atau abaya untuk wanita)"}))} className={btnBaseClass(selections.attire !== "pakaian Ihram putih yang sesuai")}>Bebas Sopan</button>
                    </div>
                </div>
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60">4. Pilih Lokasi</label>
                    <div className="grid grid-cols-2 gap-2">
                        {[
                            { label: "Gaya Modern", value: "Gaya pemotretan modern & profesional..." },
                            { label: "Depan Ka'bah", value: "Di Depan Ka'bah (Masjidil Haram)..." },
                            { label: "Masjid Nabawi", value: "Masjid Nabawi (Madinah)..." },
                            { label: "Jabal Khandamah", value: "Di atas bukit Jabal Khandamah dengan latar Ka'bah..." },
                            { label: "Tawaf", value: "Tawaf di Ka'bah..." },
                            { label: "Raudhah", value: "Berdoa di Raudhah..." },
                            { label: "Arafah/Mina", value: "Padang Arafah / Mina..." },
                            { label: "Sunset Makkah", value: "Sunset di Makkah..." }
                        ].map(loc => ( <button key={loc.label} onClick={() => setSelections(p => ({...p, location: loc.value}))} className={btnBaseClass(selections.location === loc.value)} > {loc.label} </button> ))}
                    </div>
                </div>
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <RatioSelector ratio={selections.ratio} onChange={(r: string) => setSelections(p => ({...p, ratio: r}))} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['1:1', '3:4', '16:9', '9:16']} />
                    <CountSlider count={selections.count} onChange={(c: number) => setSelections(p => ({...p, count: c}))} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Variasi" />
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />} <span className="text-sm tracking-wide uppercase">Buat Foto Umrah/Haji</span> </button>
                        {loading && ( <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"> <XCircle size={14}/> Batalkan Proses </button> )}
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8`}>
                        <div className="flex items-center gap-4">
                            <Plane size={18} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button> ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl"> <Archive size={14}/> DOWNLOAD SEMUA </button> )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery images={results} ratio={selections.ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="umrah-haji-ai" emptyIcon={<Plane size={48} strokeWidth={1} />} targetCount={selections.count} onEdit={setEditingIndex} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={async (instruction: string) => { if (editingIndex === null) return; setIsEditingProcessing(true); try { const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: [ { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, { text: `Edit this photo: ${instruction}. Maintain the spiritual Umrah/Hajj theme and subject identity. High quality.` } ] }] }); const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data; if (imgData) { const updated = [...results]; updated[editingIndex] = imgData; onSaveState({ results: updated }); setEditingIndex(null); showToast("Berhasil disempurnakan!", false); } } catch (e: any) { showToast(e.message, true); } finally { setIsEditingProcessing(false); } }} isProcessing={isEditingProcessing} />
        </div>
    );
};
