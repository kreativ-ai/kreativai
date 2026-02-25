import React, { useState, useEffect, useRef } from 'react';
import { Baby, User, Calendar, Flower2, Type, Archive, LayoutGrid, XCircle, Camera, Loader2, Wand2, X } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

export const NewbornPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [gender, setGender] = useState(savedState?.gender || 'boy');
    const [theme, setTheme] = useState(savedState?.theme || 'Studio Putih');
    const [customTheme, setCustomTheme] = useState(savedState?.customTheme || "");
    const [babyName, setBabyName] = useState(savedState?.babyName || "");
    const [birthDate, setBirthDate] = useState(savedState?.birthDate || "");
    const [decoration, setDecoration] = useState(savedState?.decoration || "");
    const [showDecorationInput, setShowDecorationInput] = useState(savedState?.showDecorationInput || false);
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    useEffect(() => {
        onSaveState && onSaveState({ file, gender, theme, customTheme, babyName, birthDate, decoration, showDecorationInput, ratio, count, gridCols, loading, results });
    }, [file, gender, theme, customTheme, babyName, birthDate, decoration, showDecorationInput, ratio, count, gridCols, loading, results]);

    const themes = [
        { id: 'Studio Putih', label: 'Studio Putih' },
        { id: 'Pastel', label: 'Pastel' },
        { id: 'Keranjang', label: 'Keranjang' },
        { id: 'Muslim/Adat', label: 'Muslim/Adat' },
        { id: 'Kustom', label: 'Kustom' },
    ];

    const handleGenerate = async () => {
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            const selectedTheme = theme === 'Kustom' ? customTheme : theme;
            let prompt = `Newborn baby photography.
            Gender: ${gender === 'boy' ? 'Baby Boy' : 'Baby Girl'}.
            Theme: ${selectedTheme}.
            ${babyName ? `Include baby name text: "${babyName}" creatively in the scene (e.g. on a block or card).` : ''}
            ${birthDate ? `Include birth date text: "${birthDate}" subtly.` : ''}
            ${decoration ? `Decoration details: ${decoration}.` : ''}
            Style: Soft studio lighting, cute, angelic, professional photography, 8k resolution, highly detailed, photorealistic.`;

            if (file) {
                prompt += ` 
                CRITICAL IDENTITY INSTRUCTION:
                - You MUST use the exact facial features and identity of the baby from the provided image.
                - The generated face must look 100% IDENTICAL to the source photo.
                - Maintain the baby's look while integrating them seamlessly into the new environment and pose.
                - Do NOT generate a random baby face.
                `;
            }

            prompt += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, different baby, distorted face, changing face, scary face.`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
                const parts: any[] = [{ text: prompt }];
                if (file) {
                    const cropped = await cropImageBase64(file.base64, file.type, ratio);
                    parts.push({ inlineData: { mimeType: file.type, data: cropped } });
                }
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });
            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { onSaveState({ loading: false, results: imgs }); triggerMobileFullscreen(); }
            else throw new Error("Gagal generate gambar.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally { abortControllerRef.current = null; }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this newborn photo: ${instruction}. Maintain the baby's facial features and identity. High quality.` }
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

    const handleCancel = () => {
        if (abortControllerRef.current) { abortControllerRef.current.abort(); onSaveState({ loading: false }); showToast("Proses dibatalkan", false); }
    };

    const handleDownloadAll = async () => {
        if (!results || results.length === 0) return;
        showToast(`Mengunduh ${results.length} gambar...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `newborn_${new Date().getTime()}_${i + 1}.png`; link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-${themeColor}-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-${themeColor}-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto (Opsional)</label>
                        <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-48 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                            {file ? ( <div className="relative w-full h-full group"><PreviewWithSave file={file} onSave={showToast}><img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /><button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all"><X size={14}/></button></PreviewWithSave></div> ) : ( <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className="w-full flex flex-col items-center"><Camera size={24} className="text-gray-500 opacity-40 mb-2" /><p className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-widest">Gunakan Foto Bayi Asli</p></DragDropUpload> )}
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Pilih Jenis Kelamin</label>
                        <div className="flex gap-3">
                            <button onClick={() => setGender('boy')} className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${gender === 'boy' ? `bg-${themeColor}-600 text-white border-${themeColor}-600 shadow-lg` : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-white border-gray-200 text-gray-600'}`}><User size={16} /> <span>Laki-laki</span></button>
                            <button onClick={() => setGender('girl')} className={`flex-1 py-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${gender === 'girl' ? `bg-${themeColor}-600 text-white border-${themeColor}-600 shadow-lg` : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-white border-gray-200 text-gray-600'}`}><User size={16} /> <span>Perempuan</span></button>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. Pilih Tema</label>
                        <div className="grid grid-cols-2 gap-2">
                            {themes.map((t) => ( <button key={t.id} onClick={() => setTheme(t.id)} className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all ${theme === t.id ? `bg-${themeColor}-600 text-white border-${themeColor}-600 shadow-lg` : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-white border-gray-200 text-gray-600'}`}>{t.label}</button> ))}
                        </div>
                        {theme === 'Kustom' && ( <div className="animate-in fade-in slide-in-from-top-2 pt-1"><input value={customTheme} onChange={(e) => setCustomTheme(e.target.value)} placeholder="Tulis tema kustom Anda..." className={`w-full p-3 rounded-xl text-sm border outline-none transition-all ${inputClass}`}/></div> )}
                    </div>
                    <div className="space-y-3">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">4. Tambahan Elemen</label>
                        <div className="space-y-2">
                            <div className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${inputClass}`}><Type size={16} className="opacity-50" /><input value={babyName} onChange={(e) => setBabyName(e.target.value)} placeholder="Nama Bayi (opsional)" className="bg-transparent outline-none w-full text-sm"/></div>
                            <div className={`flex items-center gap-2 p-3 rounded-xl border transition-all ${inputClass}`}><Calendar size={16} className="opacity-50" /><input value={birthDate} onChange={(e) => setBirthDate(e.target.value)} placeholder="Tgl Lahir (opsional)" className="bg-transparent outline-none w-full text-sm"/></div>
                            <div className="space-y-2"><button onClick={() => setShowDecorationInput(!showDecorationInput)} className={`w-full p-3 rounded-xl border flex items-center justify-center gap-2 transition-all ${showDecorationInput ? `bg-${themeColor}-600 text-white border-${themeColor}-600 shadow-lg` : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}><Flower2 size={16} /> <span>Dekorasi</span></button>{showDecorationInput && ( <textarea value={decoration} onChange={(e) => setDecoration(e.target.value)} placeholder="Tulis detail dekorasi tambahan..." className={`w-full p-3 rounded-xl text-sm h-20 resize-none border outline-none animate-in fade-in slide-in-from-top-1 ${inputClass}`}/> )}</div>
                        </div>
                    </div>
                    <div className="space-y-4 pt-2 border-t border-zinc-800">
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor={themeColor} />
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor={themeColor} min={1} max={4} label="" />
                        <div className="pt-2"><button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50`}>{loading ? 'Memproses...' : <><Baby size={20}/> Generate Foto</>}</button>{loading && ( <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"><XCircle size={14}/> Batalkan Proses</button> )}</div>
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-6 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Baby size={18} className={`text-${themeColor}-500`}/>
                            <h3 className="text-sm font-bold hidden sm:block uppercase tracking-widest">Hasil Foto Newborn</h3>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-${themeColor}-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`}>{n}</button> ))}
                            </div>
                        </div>
                        {results && results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all animate-in fade-in zoom-in-95 shadow-lg ${themeColor === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}><Archive size={14}/> Download Semua</button> )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5">
                        <ImageGallery 
                            images={results} 
                            ratio={ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor={themeColor} 
                            featureName="newborn" 
                            emptyIcon={<Baby size={32}/>} 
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