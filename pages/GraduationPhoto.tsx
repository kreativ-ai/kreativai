
import React, { useState, useEffect, useRef } from 'react';
import { 
  GraduationCap, User, MapPin, Sparkles, LayoutGrid, Archive, 
  Camera, Loader2, X, XCircle, Award, Type, ImageIcon as ImageIconLucide, 
  UploadCloud, Shirt, Image as ImageIcon, Info, Eye, Download, Search,
  Square, RectangleHorizontal, RectangleVertical, Scan, Briefcase, Trash2
} from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const GraduationPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // --- STATE MANAGEMENT ---
    const [userFile, setUserFile] = useState<any>(savedState?.userFile || null);
    const [clothingRef, setClothingRef] = useState<any>(savedState?.clothingRef || null);
    const [locationRef, setLocationRef] = useState<any>(savedState?.locationRef || null);
    const [accessoryRef, setAccessoryRef] = useState<any>(savedState?.accessoryRef || null);

    const [selections, setSelections] = useState({
        clothing: savedState?.selections?.clothing || "Toga Standar Hitam",
        location: savedState?.selections?.location || "Studio Wisuda Abstrak",
        accessory: savedState?.selections?.accessory || "Memegang Ijazah/Map Tabung",
        ratio: savedState?.selections?.ratio || "Auto",
        count: savedState?.selections?.count || 2,
        additionalPrompt: savedState?.selections?.additionalPrompt || ""
    });

    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    // Sync with savedState
    useEffect(() => {
        onSaveState && onSaveState({ 
            userFile, clothingRef, locationRef, accessoryRef, 
            selections, gridCols, loading, results 
        });
    }, [userFile, clothingRef, locationRef, accessoryRef, selections, gridCols, loading, results]);

    // --- HELPER FUNCTIONS ---
    const handleInputChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement | HTMLInputElement>) => {
        const { name, value } = e.target;
        setSelections(prev => ({ ...prev, [name]: value }));
        
        // Clear custom refs if switching away from custom
        if (name === 'clothing' && value !== 'custom') setClothingRef(null);
        if (name === 'location' && value !== 'custom') setLocationRef(null);
        if (name === 'accessory' && value !== 'custom') setAccessoryRef(null);
    };

    // --- CORE LOGIC: GENERATE ---
    const handleGenerate = async () => {
        if (!userFile) return showToast("Mohon unggah foto wajah terlebih dahulu.", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            // 1. Determine Aspect Ratio
            let targetRatio = selections.ratio;
            if (targetRatio === 'Auto' && userFile.aspectRatioNum) {
                const r = userFile.aspectRatioNum;
                if (r > 1.5) targetRatio = '16:9';
                else if (r > 1.1) targetRatio = '4:3';
                else if (r > 0.9) targetRatio = '1:1';
                else if (r > 0.6) targetRatio = '3:4';
                else targetRatio = '9:16';
            }
            if (targetRatio === 'Auto') targetRatio = '3:4'; // Fallback

            // 2. Build Prompt
            const clothingVal = selections.clothing;
            const locationVal = selections.location;
            const accessoryVal = selections.accessory;
            const additionalVal = selections.additionalPrompt;

            let prompt = `Create a photorealistic Professional Graduation Portrait.
            
            CRITICAL IDENTITY INSTRUCTION:
            - You MUST use the exact facial features and identity of the person in the provided reference image.
            - The generated face must look 100% IDENTICAL to the source photo.
            - Maintain eye shape, nose structure, lips, and unique facial characteristics.
            - Do NOT generate a random or generic face. Clone the identity.
            
            Subject: Frontal or slightly angled portrait of the person.
            Clothing: ${clothingVal === 'custom' ? 'Wear the clothing shown in the Clothing Reference image.' : `Wear: ${clothingVal}.`}
            Location: ${locationVal === 'custom' ? 'Background matches the Location Reference image.' : `Background: ${locationVal}.`}
            Accessories: ${accessoryVal === 'custom' ? 'Include the accessory from the Reference image.' : `Props: ${accessoryVal}.`}
            
            Style: High quality studio photography, professional lighting, sharp details, 8k resolution.
            ${additionalVal ? `Additional Instructions: ${additionalVal}.` : ''}
            \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, profile view, messy hair, glasses glare, distorted face, different person, changing face.`;

            // 3. Prepare Image Parts
            const baseImageParts: any[] = [];
            const croppedUser = await cropImageBase64(userFile.base64, userFile.type, targetRatio);
            baseImageParts.push({ inlineData: { mimeType: userFile.type, data: croppedUser } });
            
            if (clothingVal === 'custom' && clothingRef) {
                baseImageParts.push({ inlineData: { mimeType: clothingRef.type, data: clothingRef.base64 } });
            }
            if (locationVal === 'custom' && locationRef) {
                baseImageParts.push({ inlineData: { mimeType: locationRef.type, data: locationRef.base64 } });
            }
            if (accessoryVal === 'custom' && accessoryRef) {
                baseImageParts.push({ inlineData: { mimeType: accessoryRef.type, data: accessoryRef.base64 } });
            }

            // 4. Generate Variations
            const promises = Array(selections.count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts: [...baseImageParts, { text: prompt + ` Variation ${i + 1}` }] }], 
                    generationConfig: { imageConfig: { aspectRatio: targetRatio === 'original' ? '1:1' : targetRatio } } 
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
            link.download = `wisuda_ai_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: CONTROLS - Flattened */}
            <div className="lg:col-span-5 space-y-6">
                {/* 1. Foto Wajah */}
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <User size={12} className="text-emerald-500" /> 1. Foto Wajah (Wajib)
                    </label>
                    <DragDropUpload onFileSelect={(f: any) => f.base64 ? setUserFile(f) : fileToBase64(f).then(setUserFile)} className={`h-48 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                        {userFile ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={userFile} onSave={showToast}>
                                    <img src={`data:${userFile.type};base64,${userFile.base64}`} className="h-full w-full object-contain p-2" />
                                    <button onClick={(e) => {e.stopPropagation(); setUserFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all"><Trash2 size={14}/></button>
                                </PreviewWithSave>
                            </div>
                        ) : (
                            <div className="text-center opacity-40 flex flex-col items-center">
                                <Camera size={32} className="mb-2" />
                                <p className="text-[10px] font-bold uppercase tracking-widest">Pilih Foto Portrait</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                {/* 2. Gaya Pakaian */}
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <Shirt size={12} className="text-emerald-500" /> 2. Gaya Pakaian
                    </label>
                    <select 
                        name="clothing" 
                        value={selections.clothing} 
                        onChange={handleInputChange}
                        className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}
                    >
                        <option value="Toga Standar Hitam">Toga Wisuda Standar (Hitam)</option>
                        <option value="Kebaya Modern & Elegan">Kebaya Modern (Wanita)</option>
                        <option value="Jas Formal & Dasi">Jas Formal Profesional (Pria)</option>
                        <option value="Batik Formal Nusantara">Batik Formal Nusantara</option>
                        <option value="custom">Upload Referensi Pakaian...</option>
                    </select>

                    {selections.clothing === 'custom' && (
                        <div className="mt-3 animate-in fade-in slide-in-from-top-2">
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setClothingRef(f) : fileToBase64(f).then(setClothingRef)} className={`h-24 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-100'}`}>
                                {clothingRef ? (
                                    <div className="relative h-full group">
                                        <img src={`data:${clothingRef.type};base64,${clothingRef.base64}`} className="h-full object-contain p-1" />
                                        <button onClick={() => setClothingRef(null)} className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40"><span className="text-[8px] font-bold uppercase">Upload Foto Baju</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    )}
                </div>

                {/* 3. Lokasi Foto */}
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <MapPin size={12} className="text-emerald-500" /> 3. Lokasi Foto
                    </label>
                    <select 
                        name="location" 
                        value={selections.location} 
                        onChange={handleInputChange}
                        className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}
                    >
                        <option value="Studio Wisuda Abstrak">Studio Wisuda (Background Abstrak)</option>
                        <option value="Taman Kampus Hijau">Taman Kampus Asri</option>
                        <option value="Depan Gedung Universitas Megah">Depan Gedung Universitas</option>
                        <option value="Perpustakaan Klasik">Perpustakaan Klasik</option>
                        <option value="Podium Wisuda">Di Atas Podium Wisuda</option>
                        <option value="Outdoor Golden Hour">Outdoor (Cahaya Golden Hour)</option>
                        <option value="custom">Upload Referensi Lokasi...</option>
                    </select>
                    
                    {selections.location === 'custom' && (
                        <div className="mt-3 animate-in fade-in slide-in-from-top-2">
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setLocationRef(f) : fileToBase64(f).then(setLocationRef)} className={`h-24 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-100'}`}>
                                {locationRef ? (
                                    <div className="relative h-full group">
                                        <img src={`data:${locationRef.type};base64,${locationRef.base64}`} className="h-full object-contain p-1" />
                                        <button onClick={() => setLocationRef(null)} className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40"><span className="text-[8px] font-bold uppercase">Upload Foto Lokasi</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    )}
                </div>

                {/* 4. Aksesoris */}
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <Award size={12} className="text-emerald-500" /> 4. Aksesoris
                    </label>
                    <select 
                        name="accessory" 
                        value={selections.accessory} 
                        onChange={handleInputChange}
                        className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}
                    >
                        <option value="Memegang Ijazah/Map Tabung">Memegang Ijazah/Map</option>
                        <option value="Memegang Buket Bunga">Memegang Buket Bunga</option>
                        <option value="Memakai Medali Kelulusan">Memakai Medali Kelulusan</option>
                        <option value="Memakai Selempang (Sash)">Memakai Selempang (Cumlaude)</option>
                        <option value="Tanpa Aksesoris">Tanpa Aksesoris</option>
                        <option value="custom">Upload Referensi Aksesoris...</option>
                    </select>

                    {selections.accessory === 'custom' && (
                        <div className="mt-3 animate-in fade-in slide-in-from-top-2">
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setAccessoryRef(f) : fileToBase64(f).then(setAccessoryRef)} className={`h-24 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-100'}`}>
                                {accessoryRef ? (
                                    <div className="relative h-full group">
                                        <img src={`data:${accessoryRef.type};base64,${accessoryRef.base64}`} className="h-full object-contain p-1" />
                                        <button onClick={() => setAccessoryRef(null)} className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40"><span className="text-[8px] font-bold uppercase">Upload Foto Aksesoris</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    )}
                </div>

                {/* 5. Instruksi Tambahan */}
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                        <Type size={12} className="text-emerald-500" /> 5. Instruksi Tambahan
                    </label>
                    <textarea 
                        name="additionalPrompt"
                        value={selections.additionalPrompt}
                        onChange={handleInputChange}
                        placeholder="Detail khusus: pencahayaan, mood, detail baju, dll..."
                        className={`w-full p-4 rounded-2xl text-[10px] h-20 border outline-none resize-none transition-all ${inputClass}`}
                    />
                </div>

                {/* Ratio & Count */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Rasio Foto</label>
                        <RatioSelector ratio={selections.ratio} onChange={(r: string) => setSelections(p => ({...p, ratio: r}))} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['Auto', '1:1', '3:4', '16:9']} />
                    </div>
                    <CountSlider count={selections.count} onChange={(c: number) => setSelections(p => ({...p, count: c}))} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah Variasi" />
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading || !userFile} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />} <span className="text-sm tracking-wide uppercase">Buat Foto Wisuda</span> </button>
                        {loading && ( <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-600/10 hover:bg-red-600/20 text-red-600 rounded-xl text-[10px] font-bold border border-red-600/30 flex items-center justify-center gap-2 transition-all"> <XCircle size={14}/> Batalkan </button> )}
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-6`}>
                        <div className="flex items-center gap-4">
                            <GraduationCap size={18} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40 text-white" />
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button> ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl"> <Archive size={14}/> DOWNLOAD SEMUA </button> )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={selections.ratio === 'Auto' ? '3:4' : selections.ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="wisuda-ai" 
                            emptyIcon={<GraduationCap size={48} strokeWidth={1} />} 
                            targetCount={selections.count}
                            onEdit={setEditingIndex}
                        />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={async (instruction: string) => { if (editingIndex === null) return; setIsEditingProcessing(true); try { const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: [ { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, { text: `Edit this graduation photo: ${instruction}. Maintain the subject's face and the graduation theme. High quality.` } ] }] }); const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data; if (imgData) { const updated = [...results]; updated[editingIndex] = imgData; onSaveState({ results: updated }); setEditingIndex(null); showToast("Berhasil disempurnakan!", false); } } catch (e: any) { showToast(e.message, true); } finally { setIsEditingProcessing(false); } }} isProcessing={isEditingProcessing} />
        </div>
    );
};
