
import React, { useState, useEffect, useRef } from 'react';
import { Home, Heart, Baby, User, Calendar, Flower2, Type, Archive, LayoutGrid, XCircle, Upload, X, Camera, Info, Image as ImageIconLucide, Settings2, Loader2, Wand2 } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';
import { fetchGemini, triggerMobileFullscreen, fileToBase64, cropImageBase64, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { RatioSelector, CountSlider, ImageGallery, DragDropUpload, PreviewWithSave, EditSceneModal } from '../components/UI';

// Keep existing Family tool
export const FamilyPhotoTool = (props: any) => <GenericImageTool {...props} featureName="family" promptTemplate="Family photo portrait. {desc}. High quality." inputs={[{ key: 'desc', label: 'Deskripsi Suasana', type: 'textarea' }]} buttonLabel="Generate Foto" icon={<Home size={20}/>} />;

// Enhanced WeddingPhotoTool
export const WeddingPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [manFile, setManFile] = useState<any>(savedState?.manFile || null);
    const [womanFile, setWomanFile] = useState<any>(savedState?.womanFile || null);
    const [refFile, setRefFile] = useState<any>(savedState?.refFile || null);
    
    const [eventType, setEventType] = useState(savedState?.eventType || 'Prewedding');
    const [cameraSetting, setCameraSetting] = useState(savedState?.cameraSetting || 'Medium Shot');
    const [style, setStyle] = useState(savedState?.style || 'Bohemian');
    const [location, setLocation] = useState(savedState?.location || 'Pantai');
    const [watermark, setWatermark] = useState(savedState?.watermark || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 4);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    useEffect(() => {
        onSaveState && onSaveState({ manFile, womanFile, refFile, eventType, cameraSetting, style, location, watermark, ratio, count, gridCols, loading, results });
    }, [manFile, womanFile, refFile, eventType, cameraSetting, style, location, watermark, ratio, count, gridCols, loading, results]);

    const handleGenerate = async () => {
        if (!manFile || !womanFile) return showToast("Upload foto pria dan wanita wajib!", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            let prompt = `Professional Couple Photography.
            Event Type: ${eventType}.
            Setting: ${cameraSetting}.
            Style: ${style}.
            Location: ${location}.
            ${watermark ? `Include watermark text subtly at the bottom: "${watermark}".` : ''}
            
            INSTRUCTION: Create a realistic photo of a couple. 
            The man should have the facial features of the first reference image.
            The woman should have the facial features of the second reference image.
            ${refFile ? "Follow the composition and vibe of the third reference image." : "Ensure natural poses and romantic atmosphere."}
            High-end professional lighting, 8k resolution, cinematic look, photorealistic skin textures.`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                
                const parts: any[] = [{ text: prompt + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}` }];
                const croppedMan = await cropImageBase64(manFile.base64, manFile.type, ratio);
                parts.push({ inlineData: { mimeType: manFile.type, data: croppedMan } });
                const croppedWoman = await cropImageBase64(womanFile.base64, womanFile.type, ratio);
                parts.push({ inlineData: { mimeType: womanFile.type, data: croppedWoman } });
                if (refFile) parts.push({ inlineData: { mimeType: refFile.type, data: refFile.base64 } });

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
            } else throw new Error("Gagal generate gambar.");

        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this wedding/couple photo: ${instruction}. Keep facial identities consistent. High quality.` }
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
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            onSaveState({ loading: false });
            showToast("Proses dibatalkan", false);
        }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        showToast(`Mengunduh ${results.length} gambar...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a');
            link.href = `data:image/png;base64,${results[i]}`;
            link.download = `wedding_${new Date().getTime()}_${i + 1}.png`;
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            <div className="lg:col-span-5 space-y-6">
                <div className={`p-6 rounded-[2.5rem] border ${cardBg} space-y-6 shadow-xl`}>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Pria</label>
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setManFile(f) : fileToBase64(f).then(setManFile)} className={`h-40 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                                {manFile ? (
                                    <div className="relative w-full h-full group">
                                        <img src={`data:${manFile.type};base64,${manFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setManFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><X size={12}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40 flex flex-col items-center"><Heart size={24} className="mb-2"/><span className="text-[10px] font-bold">Pilih Foto</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Unggah Foto Wanita</label>
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setWomanFile(f) : fileToBase64(f).then(setWomanFile)} className={`h-40 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                                {womanFile ? (
                                    <div className="relative w-full h-full group">
                                        <img src={`data:${womanFile.type};base64,${womanFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setWomanFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><X size={12}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40 flex flex-col items-center"><Heart size={24} className="mb-2"/><span className="text-[10px] font-bold">Pilih Foto</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-wider opacity-60">3. Tipe Acara</label>
                            <select value={eventType} onChange={e => setEventType(e.target.value)} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}>
                                <option>Prewedding</option>
                                <option>Wedding Ceremony</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Gaya</label>
                            <select value={style} onChange={e => setStyle(e.target.value)} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}>
                                <option>Bohemian</option>
                                <option>Klasik Modern</option>
                                <option>Urban City</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">4. Pilih Lokasi</label>
                        <div className="grid grid-cols-2 gap-2">
                            {['Pantai', 'Gunung', 'Kota', 'Studio'].map(l => (
                                <button key={l} onClick={() => setLocation(l)} className={`p-3 rounded-xl border text-[10px] font-bold transition-all ${location === l ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : 'bg-zinc-800 border-zinc-700 text-gray-500 hover:bg-zinc-700'}`}>{l}</button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Wand2 size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Buat Foto Mempelai</span> 
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl`}>
                    <div className={`p-4 px-8 border-b border-zinc-800 flex items-center justify-between bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Heart size={18} className="text-emerald-500" />
                            <div className={`flex p-1 rounded-xl border border-zinc-800 items-center gap-1 bg-black`}>
                                {[1, 2, 3].map(n => (
                                    <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>
                                ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && (
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl">
                                <Archive size={14}/> DOWNLOAD
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-black/5">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="wedding-photo" emptyIcon={<Heart />} targetCount={count} onEdit={setEditingIndex} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
        </div>
    );
};

// NewbornTool
export const NewbornTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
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

    const handleGenerate = async () => {
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            const selectedTheme = theme === 'Kustom' ? customTheme : theme;
            let prompt = `Newborn baby photography. Gender: ${gender === 'boy' ? 'Boy' : 'Girl'}. Theme: ${selectedTheme}. High quality 8k photorealistic.`;
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
                const parts: any[] = [{ text: prompt }];
                if (file) {
                    const cropped = await cropImageBase64(file.base64, file.type, ratio);
                    parts.push({ inlineData: { mimeType: file.type, data: cropped } });
                }
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });
            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { onSaveState({ loading: false, results: imgs }); triggerMobileFullscreen(); }
        } catch (e: any) { onSaveState({ loading: false }); } 
        finally { abortControllerRef.current = null; }
    };

    const handleDownloadAll = async () => {
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `newborn_${i+1}.png`; link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
                <div className={`p-6 rounded-[2.5rem] border ${containerClass} space-y-6 shadow-xl`}>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Bayi (Opsional)</label>
                        <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className={`h-40 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                            {file ? <img src={`data:${file.type};base64,${file.base64}`} className="h-full object-contain p-2" /> : <div className="text-center opacity-40"><Camera size={24}/><p className="text-[10px] font-bold">Pilih Foto</p></div>}
                        </DragDropUpload>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Jenis Kelamin</label>
                        <div className="grid grid-cols-2 gap-3">
                            <button onClick={() => setGender('boy')} className={`p-3 rounded-xl border text-[10px] font-bold transition-all ${gender === 'boy' ? `bg-emerald-600 text-white` : `bg-zinc-800 text-gray-400 border-zinc-700`}`}>Laki-laki</button>
                            <button onClick={() => setGender('girl')} className={`p-3 rounded-xl border text-[10px] font-bold transition-all ${gender === 'girl' ? `bg-emerald-600 text-white` : `bg-zinc-800 text-gray-400 border-zinc-700`}`}>Perempuan</button>
                        </div>
                    </div>
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold shadow-lg flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>{loading ? <Loader2 className="animate-spin" /> : <Baby size={20}/>} Generate Foto</button>
                    </div>
                </div>
            </div>
            <div className="lg:col-span-7 flex flex-col h-full min-h-[500px]">
                <div className={`h-full rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl`}>
                    <div className={`p-4 border-b border-zinc-800 flex items-center justify-between px-6 bg-black/20`}><div className="flex items-center gap-4"><Baby size={18} className="text-emerald-500"/><h3 className="text-sm font-bold">Hasil Newborn</h3><div className={`flex p-1 rounded-xl border border-zinc-800 items-center bg-black`}>{[1, 2, 3].map(n => (<button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500'}`}>{n}</button>))}</div></div>{results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase">Download</button> )}</div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center"><ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="newborn" emptyIcon={<Baby size={32}/>} onEdit={setEditingIndex} /></div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={() => {}} />
        </div>
    );
};
