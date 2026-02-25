
import React, { useState, useEffect, useRef } from 'react';
import { Loader2, Crown, PenTool, Upload, Trash2, Image as ImageIconLucide, Archive, LayoutGrid, XCircle } from 'lucide-react';
import { fetchGemini, LOGO_STYLES, fileToBase64, iconMap, triggerMobileFullscreen } from '../utils';
import { RatioSelector, CountSlider, ImageGallery, SketchPad, DragDropUpload, PreviewWithSave } from '../components/UI';

export const LogoGenTool = ({ showToast, savedState, onSaveState, isDarkMode, themeColor }: any) => {
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    
    // State
    const [mode, setMode] = useState(savedState?.mode || 'sketch'); // 'sketch', 'upload', or 'text'
    const [sketchImage, setSketchImage] = useState<string | null>(savedState?.sketchImage || null);
    const [productImage, setProductImage] = useState<any>(savedState?.productImage || null);
    const [brandDesc, setBrandDesc] = useState(savedState?.brandDesc || "");
    const [style, setStyle] = useState(savedState?.style || LOGO_STYLES[0].id);
    const [additionalPrompt, setAdditionalPrompt] = useState(savedState?.additionalPrompt || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 1);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => { 
        onSaveState && onSaveState({ loading, results, mode, sketchImage, productImage, brandDesc, style, additionalPrompt, ratio, count, gridCols }); 
    }, [loading, results, mode, sketchImage, productImage, brandDesc, style, additionalPrompt, ratio, count, gridCols]);

    const handleGenerate = async () => {
        if (mode === 'sketch' && !sketchImage) return showToast("Gambar sketsa logo terlebih dahulu!", true);
        if (mode === 'upload' && !productImage) return showToast("Upload foto produk terlebih dahulu!", true);
        if (mode === 'text' && !brandDesc) return showToast("Isi deskripsi brand terlebih dahulu!", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const selectedStyleLabel = LOGO_STYLES.find(s => s.id === style)?.label || style;
            let prompt = `Professional Logo Design. Style: ${selectedStyleLabel}. ${additionalPrompt}. High quality vector graphic, clean lines, minimalist, trending on dribbble.`;
            
            if (mode === 'text') {
                prompt += ` Brand Description: ${brandDesc}.`;
            } else if (mode === 'upload') {
                prompt += ` Create a logo inspired by this product image. Brand Description: ${brandDesc}. Maintain the essence of the product but simplify it into a logo.`;
            } else {
                prompt += ` Based on the provided sketch. Maintain the composition but make it professional.`;
            }

            const parts: any[] = [];
            
            if (mode === 'sketch' && sketchImage) {
                parts.push({ inlineData: { mimeType: 'image/png', data: sketchImage } });
            } else if (mode === 'upload' && productImage) {
                parts.push({ inlineData: { mimeType: productImage.type, data: productImage.base64 } });
            }

            parts.push({ text: prompt });

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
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
            } else {
                throw new Error("Gagal generate logo.");
            }
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(`Error: ${e.message}`, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        onSaveState({ loading: false });
        showToast("Proses dibatalkan", false);
    };

    const handleDownloadAll = async () => {
        if (!results || results.length === 0) return;
        showToast(`Mengunduh ${results.length} logo...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a');
            link.href = `data:image/png;base64,${results[i]}`;
            link.download = `logo_${new Date().getTime()}_${i + 1}.png`;
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Panel: Form */}
                <div className="space-y-5">
                    
                    {/* Top Tabs */}
                    <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                        <button 
                            onClick={() => setMode('sketch')}
                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-lg transition-all ${mode === 'sketch' ? `bg-white dark:bg-zinc-800 text-${themeColor}-600 dark:text-white shadow-sm` : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 bg-transparent'}`}
                        >
                            Coret Sketsa
                        </button>
                        <button 
                            onClick={() => setMode('upload')}
                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-lg transition-all ${mode === 'upload' ? `bg-white dark:bg-zinc-800 text-${themeColor}-600 dark:text-white shadow-sm` : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 bg-transparent'}`}
                        >
                            Upload Produk
                        </button>
                        <button 
                            onClick={() => setMode('text')}
                            className={`flex-1 py-2 text-[10px] sm:text-xs font-bold rounded-lg transition-all ${mode === 'text' ? `bg-white dark:bg-zinc-800 text-${themeColor}-600 dark:text-white shadow-sm` : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 bg-transparent'}`}
                        >
                            Deskripsi
                        </button>
                    </div>

                    {/* 1. Input Area */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">
                            {mode === 'sketch' ? 'Area Sketsa' : mode === 'upload' ? 'Upload Produk' : 'Deskripsi Brand'}
                        </label>
                        
                        {mode === 'sketch' && (
                            <SketchPad onChange={setSketchImage} initialImage={sketchImage} isDarkMode={isDarkMode} />
                        )}

                        {mode === 'upload' && (
                            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setProductImage(f) : fileToBase64(f).then(setProductImage)} className={`h-48 flex flex-col items-center justify-center rounded-xl border-2 border-dashed hover:border-${themeColor}-500/50 ${isDarkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-gray-50 border-gray-200'}`}>
                                {productImage ? (
                                    <PreviewWithSave file={productImage} onSave={(msg: string, err: boolean) => showToast(msg, err)}>
                                        <img src={`data:${productImage.type};base64,${productImage.base64}`} className="w-full h-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setProductImage(null);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600 transition-all z-20 hover:scale-110" title="Hapus Gambar"><Trash2 size={16}/></button>
                                    </PreviewWithSave>
                                ) : (
                                    <div className="flex flex-col items-center gap-2 text-gray-400">
                                        <Upload size={24}/>
                                        <p className="text-xs font-bold">Upload Foto Produk</p>
                                    </div>
                                )}
                            </DragDropUpload>
                        )}

                        {mode === 'text' && (
                            <textarea 
                                value={brandDesc} 
                                onChange={e => setBrandDesc(e.target.value)} 
                                placeholder="Jelaskan nama brand, jenis usaha, dan nilai yang ingin ditonjolkan..." 
                                className={`w-full h-40 p-4 rounded-xl resize-none outline-none border transition-all ${inputClass}`} 
                            />
                        )}
                        
                        {mode === 'upload' && (
                             <textarea 
                                value={brandDesc} 
                                onChange={e => setBrandDesc(e.target.value)} 
                                placeholder="Tambahkan nama brand atau detail spesifik..." 
                                className={`w-full h-20 p-3 mt-2 rounded-xl resize-none outline-none border transition-all ${inputClass}`} 
                            />
                        )}
                    </div>

                    {/* 2. Gaya Logo (Grid Button) */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">
                            Gaya Logo
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                            {LOGO_STYLES.map((s) => {
                                const isSelected = style === s.id;
                                // Added type assertion to s to fix property access errors
                                const Icon = (s as any).icon && iconMap[(s as any).icon] ? iconMap[(s as any).icon] : PenTool;
                                return (
                                    <button 
                                        key={s.id} 
                                        onClick={() => setStyle(s.id)}
                                        className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all relative overflow-hidden group
                                            ${isSelected 
                                                ? `bg-${themeColor}-900/30 border-${themeColor}-500 ring-1 ring-${themeColor}-500` 
                                                : isDarkMode ? 'bg-transparent border-zinc-700 hover:bg-zinc-800' : 'bg-transparent border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        <div className={`p-1.5 rounded-lg flex-shrink-0 ${isSelected ? `bg-${themeColor}-500 text-white` : `bg-gray-200 dark:bg-zinc-600 text-gray-500 dark:text-gray-300 group-hover:text-white group-hover:bg-${themeColor}-500 transition-colors`}`}>
                                            <Icon size={16} />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span className={`text-[10px] font-bold truncate ${isSelected ? `text-${themeColor}-400` : 'text-gray-700 dark:text-gray-200'}`}>{s.label}</span>
                                            {/* Added type assertion to s to fix property access error */}
                                            {(s as any).desc && <span className="text-[9px] opacity-60 truncate">{(s as any).desc}</span>}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 3. Instruksi Tambahan */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">
                            Instruksi Tambahan (Opsional)
                        </label>
                        <textarea 
                            value={additionalPrompt} 
                            onChange={e => setAdditionalPrompt(e.target.value)} 
                            placeholder="Warna dominan, elemen spesifik, dll..." 
                            className={`w-full h-20 p-3 rounded-xl resize-none outline-none border transition-all ${inputClass}`} 
                        />
                    </div>

                    {/* 4. Rasio (Full Width) */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">
                            Rasio
                        </label>
                        <RatioSelector 
                            ratio={ratio} 
                            onChange={setRatio} 
                            isDarkMode={isDarkMode} 
                            themeColor={themeColor} 
                            customOptions={['1:1', '3:4', '4:3', '9:16', '16:9']} 
                        />
                    </div>

                    {/* 5. Jumlah (Moved below Ratio) */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">
                            Jumlah
                        </label>
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor={themeColor} max={4} label="" />
                    </div>

                    {/* Submit Button */}
                    <button 
                        onClick={handleGenerate} 
                        disabled={loading} 
                        className={`w-full py-4 bg-[#0F172A] hover:bg-[#1E293B] text-white rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed`}
                    >
                        {loading ? 'Memproses...' : 'Buat Logo'}
                    </button>
                    {loading && <button onClick={handleCancel} className="w-full py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">Batalkan Proses <XCircle size={14}/></button>}

                </div>

                {/* Right Panel: Results */}
                <div className={`lg:col-span-2 rounded-xl p-4 min-h-[500px] border flex flex-col ${containerClass}`}>
                    <ImageGallery images={results} ratio={ratio} columns={gridCols} showToast={showToast} emptyIcon={<PenTool size={20}/>} loading={loading} isDarkMode={isDarkMode} themeColor={themeColor} featureName="logo-design" />
                </div>
            </div>
        </div>
    );
};
