import React, { useState, useEffect, useRef } from 'react';
import { LayoutTemplate, Upload, Trash2, Loader2, X, Archive, LayoutGrid, XCircle, Scan, Copy, MessageSquarePlus } from 'lucide-react';
import { fetchGemini, POSTER_STYLES, fileToBase64, cropImageBase64, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, AiScannerOverlay } from '../components/UI';

export const PosterTool = ({ showToast, savedState, onSaveState, isDarkMode, themeColor, onNavigate }: any) => {
    const [productImg, setProductImg] = useState<any>(savedState?.productImg || null);
    const [logoImg, setLogoImg] = useState<any>(savedState?.logoImg || null);
    const [modelImg, setModelImg] = useState<any>(savedState?.modelImg || null);
    const [refImg, setRefImg] = useState<any>(savedState?.refImg || null);
    const [refAspectRatio, setRefAspectRatio] = useState<string>(savedState?.refAspectRatio || "1/1");
    
    const [textFields, setTextFields] = useState<any[]>(savedState?.textFields || [
        { id: 'header', label: 'HEADER (TEXT UTAMA)', value: '', placeholder: 'Contoh: BIG SALE 50%' },
        { id: 'subtext', label: 'TEXT TAMBAHAN', value: '', placeholder: 'Deskripsikan detail: Tanggal, lokasi...' }
    ]);
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [selectedStyle, setSelectedStyle] = useState(savedState?.selectedStyle || POSTER_STYLES[0].id);
    const [mode, setMode] = useState<'style' | 'ref'>(savedState?.mode || 'style'); 
    
    const [isAnalyzingRef, setIsAnalyzingRef] = useState(false);
    const [isAnalyzingProduct, setIsAnalyzingProduct] = useState(false);
    const [lastUsedPrompt, setLastUsedPrompt] = useState(savedState?.lastUsedPrompt || "");
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    useEffect(() => { 
        onSaveState && onSaveState({ productImg, logoImg, modelImg, refImg, refAspectRatio, textFields, ratio, count, selectedStyle, mode, loading, results, gridCols, lastUsedPrompt }); 
    }, [productImg, logoImg, modelImg, refImg, refAspectRatio, textFields, ratio, count, selectedStyle, mode, loading, results, gridCols, lastUsedPrompt]);

    const analyzeReferenceDesign = async (file: any) => {
        setIsAnalyzingRef(true);
        try {
            const prompt = `Analyze this poster design. Extract all visible text blocks and categorize them (Header, Subheader, Body, Price, etc). 
            Return HANYA JSON array of objects: [{"label": "CATEGORY_NAME", "value": "EXTRACTED_TEXT"}]. 
            Keep it concise. Max 5 segments.`;
            
            const res = await fetchGemini("gemini-3-flash-preview", {
                contents: [{ parts: [
                    { inlineData: { mimeType: file.type, data: file.base64 } },
                    { text: prompt }
                ]}],
                generationConfig: { responseMimeType: "application/json" }
            });

            const textResponse = res?.text;
            if (textResponse) {
                const parsed = JSON.parse(textResponse.replace(/```json|```/g, '').trim());
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const newFields = parsed.map((item: any, idx: number) => ({
                        id: `detected_${idx}`,
                        label: item.label.toUpperCase(),
                        value: item.value,
                        placeholder: ''
                    }));
                    setTextFields(newFields);
                    showToast("Teks dari desain referensi berhasil dideteksi!", false);
                }
            }
        } catch (e) {
            console.error(e);
            showToast("Gagal mendeteksi teks dari referensi.", true);
        } finally {
            setIsAnalyzingRef(false);
        }
    };

    const handleProductUpload = async (f: any) => {
        const fileObj = f.base64 ? f : await fileToBase64(f);
        setProductImg(fileObj);
        setIsAnalyzingProduct(true);
        setTimeout(() => setIsAnalyzingProduct(false), 2500);
    };

    const handleRefUpload = async (f: any) => {
        const fileObj = f.base64 ? f : await fileToBase64(f);
        const img = new Image();
        img.onload = () => {
            setRefAspectRatio(`${img.width}/${img.height}`);
            setRefImg(fileObj);
            analyzeReferenceDesign(fileObj);
        };
        img.src = `data:${fileObj.type};base64,${fileObj.base64}`;
    };

    const handleGenerate = async () => {
        if (!productImg) return showToast("Upload gambar produk wajib!", true);
        if (mode === 'ref' && !refImg) return showToast("Upload referensi desain wajib!", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            const styleLabel = POSTER_STYLES.find(s => s.id === selectedStyle)?.label || selectedStyle;
            const textContent = textFields.map(f => `${f.label}: "${f.value || f.placeholder}"`).join(', ');
            
            let prompt = `Professional Poster Design. 
            Include these exact texts: ${textContent}. 
            Style/Vibe: ${mode === 'style' ? styleLabel : 'Inspired by the reference image'}.
            High quality commercial graphics, photorealistic product integration, clean composition. 4k resolution.`;

            setLastUsedPrompt(prompt);

            const parts: any[] = [{ text: prompt }];
            if (productImg) {
                const croppedProduct = await cropImageBase64(productImg.base64, productImg.type, ratio);
                parts.push({ inlineData: { mimeType: productImg.type, data: croppedProduct } });
            }
            if (logoImg) parts.push({ inlineData: { mimeType: logoImg.type, data: logoImg.base64 } });
            if (modelImg) parts.push({ inlineData: { mimeType: modelImg.type, data: modelImg.base64 } });
            if (mode === 'ref' && refImg) parts.push({ inlineData: { mimeType: refImg.type, data: refImg.base64 } });

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 500));
                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio } } 
                }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else throw new Error("Gagal generate poster.");
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
            onSaveState({ loading: false });
            showToast("Proses dibatalkan", false);
        }
    };

    const handleDownloadAll = async () => {
        if (!results || results.length === 0) return;
        showToast(`Mengunduh ${results.length} poster...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `poster_${new Date().getTime()}_${i + 1}.png`; link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const handleTransferToHashtags = () => {
        if (results.length === 0) {
            showToast("Belum ada data poster untuk diproses.", true);
            return;
        }
        const textContent = textFields.map(f => `${f.label}: ${f.value || f.placeholder}`).join('\n');
        const fullContext = `Konten Poster:\n${textContent}\nGaya: ${selectedStyle}\nPrompt AI: ${lastUsedPrompt}`;
        
        onSaveState({ ...savedState, transferData: fullContext, transferTs: Date.now() });
        onNavigate('hashtags');
    };

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT COLUMN: SOURCE ASSETS - Card removed */}
            <div className="lg:col-span-3 space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-wider opacity-60">UPLOAD GAMBAR PRODUK</label>
                    <DragDropUpload onFileSelect={handleProductUpload} className={`h-64 border-2 border-dashed rounded-3xl flex items-center justify-center overflow-hidden transition-all relative ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                        {productImg ? (
                            <div className="relative w-full h-full group">
                                <img src={`data:${productImg.type};base64,${productImg.base64}`} className="h-full w-full object-contain p-2" />
                                {isAnalyzingProduct && <AiScannerOverlay />}
                                <button onClick={(e) => {e.stopPropagation(); setProductImg(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg z-30"><Trash2 size={14}/></button>
                            </div>
                        ) : (
                            <div className="text-center opacity-40 flex flex-col items-center"><Upload size={24}/><span className="text-[10px] font-bold mt-1">Upload Produk</span></div>
                        )}
                    </DragDropUpload>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-60">UPLOAD LOGO</label>
                        <DragDropUpload onFileSelect={(f: any) => f.base64 ? setLogoImg(f) : fileToBase64(f).then(setLogoImg)} className={`aspect-square border-2 border-dashed rounded-3xl flex items-center justify-center overflow-hidden ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                            {logoImg ? ( <div className="relative w-full h-full group"><img src={`data:${logoImg.type};base64,${logoImg.base64}`} className="h-full w-full object-contain p-4" /><button onClick={(e) => {e.stopPropagation(); setLogoImg(null);}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button></div> ) : <div className="text-center opacity-40 flex flex-col items-center"><Upload size={18}/><span className="text-[8px] font-bold mt-1">Logo</span></div>}
                        </DragDropUpload>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-60">UPLOAD MODEL</label>
                        <DragDropUpload onFileSelect={(f: any) => f.base64 ? setModelImg(f) : fileToBase64(f).then(setModelImg)} className={`aspect-square border-2 border-dashed rounded-3xl flex items-center justify-center overflow-hidden ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                            {modelImg ? ( <div className="relative w-full h-full group"><img src={`data:${modelImg.type};base64,${modelImg.base64}`} className="h-full w-full object-cover" /><button onClick={(e) => {e.stopPropagation(); setModelImg(null);}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button></div> ) : <div className="text-center opacity-40 flex flex-col items-center"><Upload size={18}/><span className="text-[8px] font-bold mt-1">Model</span></div>}
                        </DragDropUpload>
                    </div>
                </div>
                <div className="space-y-4">
                    <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} border-transparent bg-transparent gap-1`}>
                        <button onClick={() => setMode('style')} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${mode === 'style' ? `bg-emerald-600 text-white shadow-lg` : 'text-gray-500'}`}>Pilih Gaya</button>
                        <button onClick={() => setMode('ref')} className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all ${mode === 'ref' ? `bg-emerald-600 text-white shadow-lg` : 'text-gray-500'}`}>Upload Ref</button>
                    </div>
                    {mode === 'style' ? (
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">GAYA DESAIN</label>
                            <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto custom-scrollbar p-1">
                                {POSTER_STYLES.map(style => (
                                    <button key={style.id} onClick={() => setSelectedStyle(style.id)} className={`p-2.5 rounded-xl border text-[10px] font-bold text-left transition-all ${selectedStyle === style.id ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`} > {style.label} </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">UPLOAD CONTOH DESAIN</label>
                            <DragDropUpload 
                                onFileSelect={handleRefUpload} 
                                className={`border-2 border-dashed rounded-3xl flex items-center justify-center overflow-hidden transition-all relative ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-200 bg-gray-50'} ${refImg ? '' : 'h-40'}`}
                                style={refImg ? { aspectRatio: refAspectRatio } : {}}
                            >
                                {refImg ? (
                                    <div className="relative w-full h-full group">
                                        <img src={`data:${refImg.type};base64,${refImg.base64}`} className="h-full w-full object-contain p-2" />
                                        {isAnalyzingRef && <AiScannerOverlay />}
                                        <button onClick={(e) => {e.stopPropagation(); setRefImg(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg z-30"><Trash2 size={14}/></button>
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40 flex flex-col items-center"><LayoutTemplate size={24}/><span className="text-[10px] font-bold mt-1">Upload Referensi</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    )}
                </div>
            </div>

            {/* CENTER COLUMN: TEXT CONTROLS - Card removed */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-4">
                    {textFields.map((field, idx) => (
                        <div key={field.id || idx} className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">{field.label}</label>
                            {field.id === 'header' || (field.label.includes('HEADER')) ? (
                                <input value={field.value} onChange={e => { const updated = [...textFields]; updated[idx].value = e.target.value; setTextFields(updated); }} placeholder={field.placeholder} className={`w-full p-4 rounded-2xl text-xs font-bold border outline-none transition-all ${inputClass}`} />
                            ) : (
                                <textarea value={field.value} onChange={e => { const updated = [...textFields]; updated[idx].value = e.target.value; setTextFields(updated); }} placeholder={field.placeholder} className={`w-full p-4 rounded-2xl text-[10px] h-24 border outline-none resize-none transition-all ${inputClass}`} />
                            )}
                        </div>
                    ))}
                </div>
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">ASPEK RASIO</label>
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                </div>
                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">JUMLAH HASIL</label>
                        <span className="text-[10px] font-bold px-3 py-1 bg-emerald-500 text-white rounded-full">{count} Gambar</span>
                    </div>
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={10} label="" />
                </div>
                <div className="pt-2">
                    <button onClick={handleGenerate} disabled={loading || isAnalyzingRef} className={`w-full py-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <LayoutTemplate size={20} />} <span className="text-sm tracking-widest uppercase">Generate Poster</span> </button>
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                            <XCircle size={14}/> Batalkan Proses
                        </button>
                    )}
                </div>
            </div>

            {/* RIGHT COLUMN: RESULTS */}
            <div className="lg:col-span-5 h-full min-h-[600px] flex flex-col">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2].map(n => (
                                    <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>
                                ))}
                            </div>
                        </div>
                        {results && results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all shadow-lg animate-in fade-in zoom-in-95"><Archive size={14}/> Download Semua</button> )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <div className="space-y-6 w-full">
                            <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor={themeColor} featureName="poster" emptyIcon={<LayoutTemplate />} />
                            {results.length > 0 && lastUsedPrompt && (
                                <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-500">
                                    <div className="flex items-center justify-between px-2">
                                        <label className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Prompt AI Yang Digunakan</label>
                                        <button onClick={() => { navigator.clipboard.writeText(lastUsedPrompt); showToast("Prompt disalin!", false); }} className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg text-[9px] font-bold uppercase hover:bg-emerald-500 hover:text-white transition-all"> <Copy size={12}/> Copy Prompt </button>
                                    </div>
                                    <div className={`p-4 rounded-2xl border font-mono text-[10px] leading-relaxed break-words whitespace-pre-wrap ${isDarkMode ? 'bg-[#0a0a0a] border-zinc-800 text-zinc-500' : 'bg-gray-50 border-gray-200 text-gray-500'}`}> {lastUsedPrompt} </div>
                                    <button onClick={handleTransferToHashtags} className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold shadow-xl flex items-center justify-center gap-2 transition-all active:scale-95" > <MessageSquarePlus size={18} /> <span className="text-xs uppercase tracking-widest">Buat Caption + Hashtag</span> </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
