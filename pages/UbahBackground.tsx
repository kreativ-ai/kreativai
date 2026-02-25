import React, { useState, useEffect, useRef } from 'react';
import { 
  Image as ImageIcon, Palette, Loader2, Wand2, Archive, LayoutGrid, XCircle, 
  Trash2, ImageIcon as ImageIconLucide, Sparkles, X, Scan, Camera, UploadCloud 
} from 'lucide-react';
import { fileToBase64, fetchGemini, cropImageBase64, GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave } from '../components/UI';

export const UbahBackgroundTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [bgFile, setBgFile] = useState<any>(savedState?.bgFile || null);
    const [changeMethod, setChangeMethod] = useState<'color' | 'image' | 'prompt'>(savedState?.changeMethod || 'color');
    const [selectedColor, setSelectedColor] = useState(savedState?.selectedColor || 'putih');
    const [customColor, setCustomColor] = useState(savedState?.customColor || "");
    const [bgDescription, setBgDescription] = useState(savedState?.bgDescription || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [results, setResults] = useState<string[]>(savedState?.results || []); 
    const loading = savedState?.loading || false;
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ file, bgFile, changeMethod, selectedColor, customColor, bgDescription, ratio, count, gridCols, results, loading });
    }, [file, bgFile, changeMethod, selectedColor, customColor, bgDescription, ratio, count, gridCols, results, loading]);

    const handleGenerate = async () => {
        if (!file) return showToast("Unggah foto subjek terlebih dahulu!", true);
        if (changeMethod === 'image' && !bgFile) return showToast("Unggah foto latar belakang!", true);
        if (changeMethod === 'prompt' && !bgDescription) return showToast("Isi deskripsi latar belakang!", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
                let prompt = "";
                const parts: any[] = [{ inlineData: { mimeType: file.type, data: file.base64 } }];

                if (changeMethod === 'color') {
                    const colorVal = selectedColor === 'custom' ? customColor : selectedColor;
                    prompt = `Professional studio product photography. Place the subject from the provided image on a solid clean ${colorVal} background. Ensure realistic soft shadows on the floor. 8k high quality.`;
                } else if (changeMethod === 'image' && bgFile) {
                    parts.push({ inlineData: { mimeType: bgFile.type, data: bgFile.base64 } });
                    prompt = `Extract the main subject from the first image and realistically place it into the second background image. Match the lighting, shadows, and perspective perfectly. 8k photorealistic.`;
                } else {
                    prompt = `Professional photography. Place the subject from the provided image into this environment: ${bgDescription}. Ensure high-end lighting integration and realistic ground contact shadows. Cinematic quality, 8k.`;
                }

                prompt += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, mismatched lighting, bad integration, low quality.`;
                parts.push({ text: prompt });

                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                setResults(imgs);
                onSaveState({ results: imgs, loading: false });
                showToast("Background berhasil diubah!", false);
                triggerMobileFullscreen();
            } else throw new Error("Gagal memproses gambar.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); 
            link.href = `data:image/png;base64,${results[i]}`; 
            link.download = `ubah_bg_${Date.now()}_${i + 1}.png`; 
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: INPUT - Card container removed */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Subjek (Produk/Orang)</label>
                    <DragDropUpload onFileSelect={(f: any) => {setFile(null); setResults([]); fileToBase64(f).then(setFile);}} className={`h-48 border-2 border-dashed rounded-3xl flex items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                        {file ? ( <div className="relative w-full h-full group"> <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><Trash2 size={14}/></button> </div> ) : ( <div className="flex flex-col items-center gap-3 text-gray-500 opacity-40"> <Camera size={32} /> <p className="text-[10px] font-bold uppercase">Pilih Foto Subjek</p> </div> )}
                    </DragDropUpload>
                </div>
                <div className="space-y-4 pt-2 border-t border-zinc-800">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Pilih Metode Ganti Background</label>
                    <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} gap-1`}>
                        <button onClick={() => setChangeMethod('color')} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${changeMethod === 'color' ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500'}`}>WARNA</button>
                        <button onClick={() => setChangeMethod('prompt')} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${changeMethod === 'prompt' ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500'}`}>TEKS AI</button>
                        <button onClick={() => setChangeMethod('image')} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${changeMethod === 'image' ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500'}`}>FOTO SENDIRI</button>
                    </div>
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                        {changeMethod === 'color' && ( <div className="grid grid-cols-4 gap-2"> {['Putih', 'Abu-abu', 'Biru', 'Merah', 'Kuning', 'Hujau', 'Hitam', 'custom'].map(c => ( <button key={c} onClick={() => setSelectedColor(c)} className={`p-2 rounded-xl border text-[9px] font-black uppercase transition-all ${selectedColor === c ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-transparent border-zinc-700 text-gray-500'}`}>{c}</button> ))} {selectedColor === 'custom' && <input value={customColor} onChange={e => setCustomColor(e.target.value)} placeholder="Misal: Soft Pastel Pink..." className={`col-span-4 mt-2 p-3 rounded-xl text-[10px] outline-none border ${inputClass}`} />} </div> )}
                        {changeMethod === 'prompt' && ( <textarea value={bgDescription} onChange={e => setBgDescription(e.target.value)} placeholder="Jelaskan latar belakang yang diinginkan (e.g. Di kafe mewah yang estetik dengan pencahayaan hangat...)" className={`w-full p-4 rounded-2xl text-[10px] h-24 border outline-none resize-none transition-all ${inputClass}`} /> )}
                        {changeMethod === 'image' && ( <div className="space-y-3"> <label className="text-[9px] font-bold text-gray-500 uppercase ml-1">Upload Foto Latar Belakang</label> <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setBgFile)} className={`h-40 border-2 border-dashed rounded-3xl flex items-center justify-center transition-all bg-[#0f1115] border-zinc-800 hover:bg-[#15181f]`}> {bgFile ? ( <div className="relative h-full w-full group"> <img src={`data:${bgFile.type};base64,${bgFile.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={(e) => {e.stopPropagation(); setBgFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-600 text-white rounded-xl shadow-lg"><X size={12}/></button> </div> ) : ( <div className="text-center opacity-40 flex flex-col items-center"> <ImageIcon size={32} /> <p className="text-[10px] font-bold uppercase mt-1">Pilih Background</p> </div> )} </DragDropUpload> </div> )}
                    </div>
                </div>
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="JUMLAH VARIASI" />
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <Wand2 size={18} />} <span className="text-sm tracking-wide uppercase">Ubah Background AI</span> </button>
                        {loading && ( <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-600/10 text-red-600 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"> <XCircle size={14}/> Batalkan Proses </button> )}
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Sparkles size={16} className="text-emerald-500" />
                            <div className={`flex p-1 rounded-lg border border-zinc-800 items-center gap-1 bg-black`}>
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button> ))}
                                <LayoutGrid size={12} className="mx-1 opacity-40 text-white" />
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-xl active:scale-95"> <Archive size={14}/> DOWNLOAD SEMUA </button> )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="ubah-background" emptyIcon={<ImageIcon size={48} strokeWidth={1} />} targetCount={count} />
                    </div>
                </div>
            </div>
        </div>
    );
};
