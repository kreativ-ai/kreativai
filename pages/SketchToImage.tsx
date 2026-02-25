import React, { useState, useEffect, useRef } from 'react';
import { 
  Brush, PencilRuler, Wand2, X, Sparkles, Image as ImageIcon, 
  Square, Smartphone, Monitor, RectangleVertical, RectangleHorizontal,
  Loader2, Download, Eye, AlertTriangle, ChevronLeft, ChevronRight
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { fileToBase64, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, CountSlider } from '../components/UI';

export const SketchToImageTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [imageFile, setImageFile] = useState<any>(savedState?.imageFile || null);
    const [purpose, setPurpose] = useState(savedState?.purpose || 'Foto Realistis');
    const [customPurpose, setCustomPurpose] = useState(savedState?.customPurpose || '');
    const [prompt, setPrompt] = useState(savedState?.prompt || '');
    const [variationCount, setVariationCount] = useState(savedState?.variationCount || 1);
    const [aspectRatio, setAspectRatio] = useState(savedState?.aspectRatio || 'original');
    const [results, setResults] = useState<any[]>(savedState?.results || []);
    const [loading, setLoading] = useState(false);
    const [magicLoading, setMagicLoading] = useState(false);

    // Preview Modal State
    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [previewIndex, setPreviewIndex] = useState(0);

    useEffect(() => {
        onSaveState && onSaveState({ 
            imageFile, purpose, customPurpose, prompt, 
            variationCount, aspectRatio, results 
        });
    }, [imageFile, purpose, customPurpose, prompt, variationCount, aspectRatio, results]);

    const handleMagicPrompt = async () => {
        if (!imageFile) return showToast("Upload sketsa terlebih dahulu!", true);
        
        setMagicLoading(true);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const finalPurpose = purpose === 'Kustom' ? (customPurpose || 'sebuah gambar yang indah') : purpose;
            
            const systemPrompt = `You are a creative assistant. Analyze the user's sketch and their stated goal ("tujuan"). Based on both, write a concise, descriptive prompt in Indonesian for an AI image generator to turn the sketch into a finished image. Include details about style, color, and mood, without describing aspect ratio. Respond ONLY with the prompt text.`;
            const userQuery = `Analisis sketsa ini. Tujuannya adalah untuk membuat: ${finalPurpose}.`;

            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: [
                    { parts: [
                        { text: userQuery },
                        { inlineData: { mimeType: imageFile.type, data: imageFile.base64 } }
                    ]}
                ],
                config: { systemInstruction: systemPrompt }
            });

            const resultText = response.text;
            if (resultText) {
                setPrompt(resultText.trim());
                showToast("Instruksi otomatis berhasil dibuat!", false);
            }
        } catch (error: any) {
            showToast("Gagal membuat instruksi: " + error.message, true);
        } finally {
            setMagicLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!imageFile) return showToast("Upload sketsa terlebih dahulu!", true);
        
        setLoading(true);
        setResults(Array(variationCount).fill({ loading: true }));
        
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const finalPurpose = purpose === 'Kustom' ? (customPurpose || 'sebuah gambar yang indah') : purpose;
            
            let finalAspectRatio = aspectRatio;
            if (aspectRatio === 'original') {
                finalAspectRatio = '1:1'; 
            }

            const generationPromises = Array.from({ length: variationCount }, async (_, i) => {
                try {
                    const finalPrompt = `Transform the provided sketch into a finished, high-quality, professional image. The composition and main subject of the sketch MUST be followed exactly.
                    - The intended final purpose is: "${finalPurpose}".
                    - Additional user instructions: "${prompt}".
                    - The result should be photorealistic, detailed, and visually stunning. This is variation number ${i + 1}.`;

                    const response = await ai.models.generateContent({
                        model: 'gemini-2.5-flash-image',
                        contents: {
                            parts: [
                                { text: finalPrompt },
                                { inlineData: { mimeType: imageFile.type, data: imageFile.base64 } }
                            ]
                        },
                        config: {
                            imageConfig: {
                                aspectRatio: finalAspectRatio as any
                            }
                        }
                    });

                    let imageUrl = '';
                    for (const part of response.candidates[0].content.parts) {
                        if (part.inlineData) {
                            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
                            break;
                        }
                    }

                    if (!imageUrl) throw new Error("Gagal menerima data gambar.");
                    return { url: imageUrl, loading: false };
                } catch (err: any) {
                    return { error: err.message, loading: false };
                }
            });

            const newResults = await Promise.all(generationPromises);
            setResults(newResults);
            showToast("Gambar berhasil dibuat!", false);
            triggerMobileFullscreen();
        } catch (error: any) {
            showToast("Terjadi kesalahan: " + error.message, true);
        } finally {
            setLoading(false);
        }
    };

    const openPreview = (index: number) => {
        setPreviewIndex(index);
        setPreviewImage(results[index].url);
    };

    const nextPreview = () => {
        const nextIdx = (previewIndex + 1) % results.length;
        if (results[nextIdx]?.url) {
            setPreviewIndex(nextIdx);
            setPreviewImage(results[nextIdx].url);
        }
    };

    const prevPreview = () => {
        const prevIdx = (previewIndex - 1 + results.length) % results.length;
        if (results[prevIdx]?.url) {
            setPreviewIndex(prevIdx);
            setPreviewImage(results[prevIdx].url);
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const subContainerClass = isDarkMode ? "bg-black/40 border-zinc-800" : "bg-gray-50 border-gray-200";
    const inputClass = isDarkMode ? "bg-black border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500";

    const purposes = ["Logo", "Banner", "Foto Produk", "3D Render", "Gaya Kartun", "Foto Realistis", "Kustom"];
    const ratios = [
        { id: 'original', label: 'Asli', icon: <ImageIcon size={14} /> },
        { id: '1:1', label: '1:1', icon: <Square size={14} /> },
        { id: '9:16', label: '9:16', icon: <Smartphone size={14} /> },
        { id: '16:9', label: '16:9', icon: <Monitor size={14} /> },
        { id: '3:4', label: '3:4', icon: <RectangleVertical size={14} /> },
        { id: '4:3', label: '4:3', icon: <RectangleHorizontal size={14} /> },
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
                <div className={`p-6 rounded-[2rem] border ${containerClass} space-y-6 shadow-xl`}>
                    {/* 1. Upload Sketsa */}
                    <div className="space-y-3">
                        <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Gambar Sketsa</h3>
                        <DragDropUpload 
                            onFileSelect={(f: any) => fileToBase64(f).then(setImageFile)} 
                            className={`border-2 border-dashed rounded-2xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'} ${imageFile ? 'h-auto min-h-[150px]' : 'h-48'}`}
                        >
                            {imageFile ? (
                                <div className="relative w-full h-full group flex items-center justify-center">
                                    <img src={`data:${imageFile.type};base64,${imageFile.base64}`} className="max-w-full rounded-xl object-contain" alt="Preview" />
                                    <button 
                                        onClick={(e) => { e.stopPropagation(); setImageFile(null); }} 
                                        className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg hover:scale-110 transition-transform"
                                    >
                                        <X size={14} />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-gray-400 opacity-60">
                                    <PencilRuler size={32} />
                                    <p className="text-xs font-bold uppercase">Klik atau seret sketsa ke sini</p>
                                    <p className="text-[10px]">Mendukung JPG, PNG, WEBP, HEIC</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {/* 2. Tujuan Gambar */}
                    <div className="space-y-3">
                        <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Tujuan Gambar</h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {purposes.map(p => (
                                <button
                                    key={p}
                                    onClick={() => setPurpose(p)}
                                    className={`py-2 px-3 rounded-xl border text-[10px] font-bold transition-all ${purpose === p ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-900/20' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                                >
                                    {p === 'Foto Produk' ? 'Produk' : p === 'Gaya Kartun' ? 'Kartun' : p === 'Foto Realistis' ? 'Realistis' : p}
                                </button>
                            ))}
                        </div>
                        {purpose === 'Kustom' && (
                            <input 
                                type="text" 
                                value={customPurpose}
                                onChange={(e) => setCustomPurpose(e.target.value)}
                                placeholder="Tulis tujuan kustom Anda..."
                                className={`w-full p-3 rounded-xl text-xs border outline-none transition-all ${inputClass}`}
                            />
                        )}
                    </div>

                    {/* 3. Instruksi Detail */}
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. Instruksi Detail</h3>
                            <button 
                                onClick={handleMagicPrompt}
                                disabled={magicLoading || !imageFile}
                                className={`p-2 rounded-lg transition-all ${magicLoading ? 'bg-zinc-800 text-emerald-500 animate-pulse' : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white border border-emerald-500/20'} disabled:opacity-30`}
                                title="Buat Instruksi Otomatis"
                            >
                                {magicLoading ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />}
                            </button>
                        </div>
                        <textarea 
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="Contoh: Buat menjadi nyata dengan pencahayaan sinematik..."
                            className={`w-full p-4 rounded-2xl text-xs border outline-none resize-none transition-all h-24 ${inputClass}`}
                        />
                    </div>

                    {/* 4. Jumlah Variasi */}
                    <div className="space-y-3">
                        <CountSlider 
                            count={variationCount}
                            onChange={setVariationCount}
                            min={1}
                            max={4}
                            label="4. Jumlah Variasi"
                            isDarkMode={isDarkMode}
                            themeColor="emerald"
                        />
                    </div>

                    {/* 5. Rasio Aspek */}
                    <div className="space-y-3">
                        <h3 className="text-[10px] font-bold uppercase tracking-widest opacity-60">5. Pilih Rasio</h3>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {ratios.map(r => (
                                <button
                                    key={r.id}
                                    onClick={() => setAspectRatio(r.id)}
                                    className={`flex flex-col items-center gap-1 py-2 rounded-xl border transition-all ${aspectRatio === r.id ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                                >
                                    {r.icon}
                                    <span className="text-[8px] font-bold">{r.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <button 
                        onClick={handleGenerate}
                        disabled={loading || !imageFile}
                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 mt-4"
                    >
                        {loading ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
                        <span className="text-sm tracking-wide uppercase">{loading ? 'Memproses...' : `Buat ${variationCount} Gambar`}</span>
                    </button>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[500px]">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/5`}>
                    <div className={`p-6 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between bg-black/10`}>
                        <div className="flex items-center gap-4">
                            <Brush size={18} className="text-emerald-500" />
                            <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Sketsa ke Gambar</h3>
                        </div>
                        {results.length > 0 && !loading && (
                            <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 text-[10px] font-bold rounded-full border border-emerald-500/20 uppercase tracking-widest">
                                AI Generated
                            </span>
                        )}
                    </div>

                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/20">
                        {results.length === 0 && !loading && (
                            <div className="h-full flex flex-col items-center justify-center opacity-20 space-y-4 text-center">
                                <div className={`w-20 h-20 rounded-full flex items-center justify-center border-2 border-dashed ${isDarkMode ? 'border-zinc-700' : 'border-gray-300'}`}>
                                    <ImageIcon size={32} />
                                </div>
                                <div className="max-w-xs">
                                    <p className="text-xs font-bold uppercase tracking-widest">Belum ada hasil</p>
                                    <p className="text-[10px] mt-2 leading-relaxed">Gambar ajaib Anda akan muncul di sini setelah Anda menekan tombol buat.</p>
                                </div>
                            </div>
                        )}

                        {loading && (
                            <div className="h-full flex flex-col items-center justify-center space-y-6 animate-in fade-in duration-500">
                                <div className="relative w-16 h-16">
                                    <div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div>
                                    <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                                    <div className="absolute inset-0 flex items-center justify-center text-emerald-500">
                                        <Wand2 size={24} className="animate-pulse" />
                                    </div>
                                </div>
                                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-500 animate-pulse text-center">AI Sedang Menggambar Masterpiece Anda...</p>
                            </div>
                        )}

                        {!loading && results.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {results.map((res, idx) => (
                                    <div 
                                        key={idx} 
                                        className={`group relative rounded-[2rem] overflow-hidden border ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-100'} shadow-lg transition-all hover:shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500`}
                                        style={{ aspectRatio: aspectRatio === 'original' ? '1/1' : aspectRatio.replace(':', '/') }}
                                    >
                                        {res.error ? (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center gap-2">
                                                <AlertTriangle size={24} className="text-red-500" />
                                                <p className="text-[10px] text-red-500 font-medium">{res.error}</p>
                                            </div>
                                        ) : (
                                            <>
                                                <img 
                                                    src={res.url} 
                                                    className="w-full h-full object-cover cursor-pointer transition-transform duration-700 group-hover:scale-110" 
                                                    alt={`Result ${idx + 1}`}
                                                    onClick={() => openPreview(idx)}
                                                />
                                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all duration-300 flex items-center justify-center gap-3">
                                                    <button 
                                                        onClick={() => openPreview(idx)}
                                                        className="w-10 h-10 rounded-full bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-white hover:text-black transition-all"
                                                        title="Lihat"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    <a 
                                                        href={res.url} 
                                                        download={`sketsa_ai_${idx + 1}.png`}
                                                        className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white hover:bg-emerald-600 transition-all shadow-lg"
                                                        title="Download"
                                                    >
                                                        <Download size={18} />
                                                    </a>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* PREVIEW MODAL */}
            {previewImage && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/95 backdrop-blur-sm animate-in fade-in duration-300">
                    <button 
                        onClick={() => setPreviewImage(null)}
                        className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-red-500 text-white rounded-full transition-all z-10"
                    >
                        <X size={24} />
                    </button>

                    <div className="relative max-w-5xl w-full h-full flex items-center justify-center">
                        <button 
                            onClick={prevPreview}
                            className="absolute left-0 p-4 bg-white/5 hover:bg-white/10 text-white rounded-full transition-all"
                        >
                            <ChevronLeft size={32} />
                        </button>

                        <img 
                            src={previewImage} 
                            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl" 
                            alt="Preview Large" 
                        />

                        <button 
                            onClick={nextPreview}
                            className="absolute right-0 p-4 bg-white/5 hover:bg-white/10 text-white rounded-full transition-all"
                        >
                            <ChevronRight size={32} />
                        </button>

                        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4">
                            <a 
                                href={previewImage} 
                                download="sketsa_ai_full.png"
                                className="px-8 py-3 bg-emerald-600 text-white rounded-full font-bold shadow-xl flex items-center gap-2 hover:bg-emerald-700 transition-all"
                            >
                                <Download size={20} />
                                <span>Download Gambar</span>
                            </a>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
