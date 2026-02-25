
import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, UploadCloud, X, Loader2, Sparkles, Wand2, Sofa, Plus, 
  Scan, Square, RectangleHorizontal, RectangleVertical, 
  Download, Eye, Layout, LayoutGrid, Archive, XCircle, MousePointer2, Camera, Building2
} from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64 } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave } from '../components/UI';

export const HomeDesignTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, activeSubMenu }: any) => {
  const [activeTab, setActiveTab] = useState<'interior' | 'eksterior'>(savedState?.activeTab || 'interior');

  const [interiorImage, setInteriorImage] = useState<any>(savedState?.interiorImage || null);
  const [interiorConcepts, setInteriorConcepts] = useState<string[]>(savedState?.interiorConcepts || []);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [furniturePrompt, setFurniturePrompt] = useState('');
  const [isGeneratingFurniture, setIsGeneratingFurniture] = useState(false);
  const [aiFurnitureList, setAiFurnitureList] = useState<any[]>(savedState?.aiFurnitureList || []);
  const [manualFurnitureList, setManualFurnitureList] = useState<any[]>(savedState?.manualFurnitureList || []);
  const [interiorInstruction, setInteriorInstruction] = useState(savedState?.interiorInstruction || '');
  const [isMagicInstructionLoading, setIsMagicInstructionLoading] = useState(false);
  const [interiorRatio, setInteriorRatio] = useState(savedState?.interiorRatio || 'Auto');
  const [interiorResults, setInteriorResults] = useState<string[]>(savedState?.interiorResults || []);

  const [exteriorImage, setExteriorImage] = useState<any>(savedState?.exteriorImage || null);
  const [exteriorStyles, setExteriorStyles] = useState<string[]>(savedState?.exteriorStyles || []);
  const [exteriorCustomStyle, setExteriorCustomStyle] = useState(savedState?.exteriorCustomStyle || '');
  const [exteriorInstruction, setExteriorInstruction] = useState(savedState?.exteriorInstruction || '');
  const [isExteriorMagicLoading, setIsExteriorMagicLoading] = useState(false);
  const [exteriorRatio, setExteriorRatio] = useState(savedState?.exteriorRatio || 'Auto');
  const [exteriorResults, setExteriorResults] = useState<string[]>(savedState?.exteriorResults || []);

  const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
  const [isGenerating, setIsGenerating] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (activeSubMenu === 'interior' || activeSubMenu === 'eksterior') {
        setActiveTab(activeSubMenu);
    }
  }, [activeSubMenu]);

  useEffect(() => {
    onSaveState && onSaveState({ 
        activeTab, interiorImage, interiorConcepts, aiFurnitureList, manualFurnitureList, 
        interiorInstruction, interiorRatio, interiorResults, exteriorImage, 
        exteriorStyles, exteriorCustomStyle, exteriorInstruction, exteriorRatio, 
        exteriorResults, gridCols 
    });
  }, [activeTab, interiorImage, interiorConcepts, aiFurnitureList, manualFurnitureList, interiorInstruction, interiorRatio, interiorResults, exteriorImage, exteriorStyles, exteriorCustomStyle, exteriorInstruction, exteriorRatio, exteriorResults, gridCols]);

  const handleInteriorUpload = async (f: any) => {
    const data = f.base64 ? f : await fileToBase64(f);
    setInteriorImage(data);
    setInteriorConcepts([]);
  };

  const handleAnalyzeRoom = async () => {
    if (!interiorImage) return;
    setIsAnalyzing(true);
    try {
      const prompt = `Analyze the provided room image and suggest 6 distinct interior design concepts. Each concept should be a short phrase (2-4 words) in Indonesian. Respond ONLY with a JSON array of strings.`;
      const res = await fetchGemini("gemini-3-flash-preview", {
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: interiorImage.type, data: interiorImage.base64 } }] }],
        generationConfig: { responseMimeType: "application/json" }
      });
      setInteriorConcepts(JSON.parse(res?.text || "[]"));
    } catch (e) { showToast("Gagal menganalisa ruangan.", true); }
    finally { setIsAnalyzing(false); }
  };

  const handleGenerateAiFurniture = async () => {
    if (!furniturePrompt) return;
    setIsGeneratingFurniture(true);
    try {
      const prompt = `A photorealistic image of a single piece of furniture: ${furniturePrompt}. Solid white background, 8k.`;
      const res = await fetchGemini("gemini-2.5-flash-image", {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { imageConfig: { aspectRatio: '1:1' } }
      });
      const b64 = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
      if (b64) setAiFurnitureList(prev => [...prev, { base64: b64, type: 'image/png', url: `data:image/png;base64,${b64}` }]);
      setFurniturePrompt('');
    } catch (e) { showToast("Gagal membuat furnitur.", true); }
    finally { setIsGeneratingFurniture(false); }
  };

  const handleManualFurnitureUpload = async (file: File) => {
    const data = await fileToBase64(file);
    setManualFurnitureList(prev => [...prev, data]);
  };

  const handleMagicInstructionInterior = async () => {
      if (!interiorImage) return;
      setIsMagicInstructionLoading(true);
      try {
          const prompt = `Analisa foto ruangan dan daftar furniture yang akan diletakkan. Buatkan instruksi penataan ruang yang singkat dan estetik dalam Bahasa Indonesia.`;
          const parts: any[] = [{ text: prompt }, { inlineData: { mimeType: interiorImage.type, data: interiorImage.base64 } }];
          [...aiFurnitureList, ...manualFurnitureList].forEach(f => parts.push({ inlineData: { mimeType: f.type, data: f.base64 } }));
          const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts }] });
          if (res?.text) setInteriorInstruction(res.text.trim());
      } catch (e) { showToast("Gagal buat instruksi otomatis", true); }
      finally { setIsMagicInstructionLoading(false); }
  };

  const handleMagicInstructionExterior = async () => {
      if (!exteriorImage) return;
      setIsExteriorMagicLoading(true);
      try {
          const stylesStr = exteriorStyles.join(', ');
          const prompt = `Analisa foto rumah ini. Berikan instruksi renovasi eksterior singkat dalam Bahasa Indonesia berdasarkan gaya pilihan: ${stylesStr}.`;
          const parts: any[] = [{ text: prompt }, { inlineData: { mimeType: exteriorImage.type, data: exteriorImage.base64 } }];
          const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts }] });
          if (res?.text) setExteriorInstruction(res.text.trim());
      } catch (e) { showToast("Gagal buat instruksi otomatis", true); }
      finally { setIsExteriorMagicLoading(false); }
  };

  const handleGenerateInterior = async () => {
    if (!interiorImage || !interiorInstruction) return;
    setIsGenerating(true);
    setInteriorResults([]);
    abortControllerRef.current = new AbortController();
    try {
        const prompt = `Photorealistically redesign this room. Instructions: "${interiorInstruction}". Maintain original structure. High end 8k photography.`;
        const parts: any[] = [{ text: prompt }, { inlineData: { mimeType: interiorImage.type, data: interiorImage.base64 } }];
        [...aiFurnitureList, ...manualFurnitureList].forEach(f => parts.push({ inlineData: { mimeType: f.type, data: f.base64 } }));
        const promises = Array(2).fill(null).map(async (_, i) => {
            await new Promise(r => setTimeout(r, i * 600));
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: interiorRatio === 'Auto' ? '1:1' : interiorRatio } } }, 3, abortControllerRef.current?.signal);
            return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
        });
        const imgs = (await Promise.all(promises)).filter(Boolean);
        setInteriorResults(imgs);
        triggerMobileFullscreen();
    } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); }
    finally { setIsGenerating(false); abortControllerRef.current = null; }
  };

  const handleGenerateExterior = async () => {
    if (!exteriorImage || !exteriorInstruction) return;
    setIsGenerating(true);
    setExteriorResults([]);
    abortControllerRef.current = new AbortController();
    try {
        const styles = [...exteriorStyles, exteriorCustomStyle].filter(Boolean).join(', ');
        const prompt = `Redesign house exterior facade. Core structure must remain identical. Instructions: "${exteriorInstruction}", styles: "${styles}". 8k architecture photography.`;
        const promises = Array(2).fill(null).map(async (_, i) => {
            await new Promise(r => setTimeout(r, i * 600));
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: exteriorImage.type, data: exteriorImage.base64 } }] }], generationConfig: { imageConfig: { aspectRatio: exteriorRatio === 'Auto' ? '1:1' : exteriorRatio } } }, 3, abortControllerRef.current?.signal);
            return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
        });
        const imgs = (await Promise.all(promises)).filter(Boolean);
        setExteriorResults(imgs);
        triggerMobileFullscreen();
    } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); }
    finally { setIsGenerating(false); abortControllerRef.current = null; }
  };

  const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
  const inputClass = isDarkMode ? `bg-[#121214] border-zinc-800 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

  const StepLabel = ({ num, text }: { num: number, text: string }) => (
    <div className="flex items-center gap-3 mb-3">
        <div className="w-6 h-6 rounded-full bg-[#1e222d] flex items-center justify-center text-[11px] font-bold text-white border border-zinc-700">{num}</div>
        <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">{text}</span>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
      {/* LEFT: CONTROLS - Flattened */}
      <div className="lg:col-span-5 space-y-8">
            {activeTab === 'interior' ? (
                <div className="space-y-8 animate-in fade-in slide-in-from-top-2">
                    <div>
                        <StepLabel num={1} text="Foto Ruangan" />
                        <DragDropUpload onFileSelect={handleInteriorUpload} className={`h-48 border border-zinc-800 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all bg-[#0f1115] hover:bg-[#15181f]`}>
                            {interiorImage ? (
                                <div className="relative w-full h-full group">
                                    <PreviewWithSave file={interiorImage} onSave={showToast}>
                                        <img src={`data:${interiorImage.type};base64,${interiorImage.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setInteriorImage(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><X size={14}/></button>
                                    </PreviewWithSave>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center gap-2 opacity-60">
                                    <Home size={32} className="text-gray-400 mb-1" />
                                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Klik atau seret foto</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {interiorImage && (
                        <div className="space-y-3">
                            <div className="flex justify-between items-center">
                                <StepLabel num={2} text="Konsep Cepat" />
                                <button onClick={handleAnalyzeRoom} disabled={isAnalyzing} className="text-[9px] font-bold text-emerald-500 px-3 py-1.5 bg-emerald-500/10 rounded-lg border border-emerald-500/20 hover:bg-emerald-500/20 transition-all disabled:opacity-50"> {isAnalyzing ? '...' : 'ANALISA AI'} </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {interiorConcepts.map((c, i) => ( <button key={i} onClick={() => setInteriorInstruction(p => `${c}. ${p}`)} className={`p-2.5 rounded-xl border text-[10px] text-left transition-all ${isDarkMode?'bg-[#15181f] border-zinc-800 text-gray-400 hover:text-white':'bg-gray-50'}`}>{c}</button> ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <StepLabel num={3} text="Furnitur AI" />
                        <div className="flex gap-2 mb-4">
                            <input value={furniturePrompt} onChange={e => setFurniturePrompt(e.target.value)} placeholder="Contoh: Sofa minimalis..." className={`flex-1 p-3 rounded-xl text-xs border outline-none font-medium ${inputClass}`} />
                            <button onClick={handleGenerateAiFurniture} disabled={isGeneratingFurniture || !furniturePrompt} className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl hover:bg-emerald-500 hover:text-white border border-emerald-500/20 transition-all"> {isGeneratingFurniture ? <Loader2 size={16} className="animate-spin"/> : <Wand2 size={16}/>} </button>
                        </div>
                        <div className="h-20 border border-zinc-800 border-dashed rounded-2xl bg-[#0f1115] flex items-center justify-center mb-6 overflow-hidden">
                            {aiFurnitureList.length > 0 ? (
                                <div className="flex gap-2 p-2 overflow-x-auto custom-scrollbar w-full">
                                    {aiFurnitureList.map((f, i) => (
                                        <div key={i} className="relative h-14 w-14 flex-shrink-0 rounded-lg overflow-hidden border border-zinc-700 bg-white">
                                            <img src={f.url} className="h-full w-full object-contain" />
                                            <button onClick={() => setAiFurnitureList(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-0 right-0 p-0.5 bg-red-500 text-white rounded-bl-md"><X size={8}/></button>
                                        </div>
                                    ))}
                                </div>
                            ) : ( <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">Furnitur AI</span> )}
                        </div>
                    </div>

                    <div className="space-y-5">
                        <StepLabel num={4} text="Instruksi & Rasio" />
                        <div className="relative group">
                            <textarea value={interiorInstruction} onChange={e => setInteriorInstruction(e.target.value)} placeholder="Contoh: Letakkan sofa di depan jendela..." className={`w-full h-24 p-4 rounded-2xl text-[11px] border outline-none resize-none transition-all pr-12 leading-relaxed ${inputClass}`} />
                            <button onClick={handleMagicInstructionInterior} disabled={isMagicInstructionLoading || !interiorImage} className="absolute bottom-3 right-3 p-2 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-xl border border-emerald-500/20 transition-all disabled:opacity-30"> {isMagicInstructionLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2.5">
                            {['Auto', '1:1', '16:9', '9:16'].map(r => ( <button key={r} onClick={() => setInteriorRatio(r)} className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border font-bold transition-all active:scale-95 ${interiorRatio === r ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20' : 'bg-transparent border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-gray-300'}`} > {r === 'Auto' && <Scan size={14} />} {r === '1:1' && <Square size={14} />} {r === '16:9' && <RectangleHorizontal size={14} />} {r === '9:16' && <RectangleVertical size={14} />} <span className="text-[10px] tracking-tight">{r}</span> </button> ))}
                        </div>
                    </div>

                    <button onClick={handleGenerateInterior} disabled={isGenerating || !interiorImage} className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 transition-all" > {isGenerating ? <Loader2 size={24} className="animate-spin"/> : <Sparkles size={20}/>} <span className="uppercase tracking-widest text-sm">{isGenerating ? 'Memproses...' : 'Ulang Desain Interior'}</span> </button>
                </div>
            ) : (
                <div className="space-y-8 animate-in fade-in slide-in-from-top-2">
                    <div>
                        <StepLabel num={1} text="Foto Luar Rumah" />
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setExteriorImage)} className={`h-48 border border-zinc-800 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all bg-[#0f1115] hover:bg-[#15181f]`}>
                            {exteriorImage ? ( <div className="relative w-full h-full group"> <PreviewWithSave file={exteriorImage} onSave={showToast}> <img src={`data:${exteriorImage.type};base64,${exteriorImage.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={(e) => {e.stopPropagation(); setExteriorImage(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><X size={14}/></button> </PreviewWithSave> </div> ) : ( <div className="flex flex-col items-center justify-center gap-2 opacity-60"> <Building2 size={40} className="text-gray-400 mb-1" /> <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Klik atau seret foto</p> </div> )}
                        </DragDropUpload>
                    </div>

                    <div>
                        <StepLabel num={2} text="Pilih Gaya Renovasi" />
                        <div className="grid grid-cols-2 gap-2.5">
                            {['GANTI CAT', 'MODERN', 'TAMAN', 'PAGAR', 'MINIMALIS', 'KUSTOM'].map(s => ( <button key={s} onClick={() => setExteriorStyles(p => p.includes(s) ? p.filter(x => x!==s) : [...p, s])} className={`py-3 px-1 border rounded-xl text-[10px] font-black tracking-tight transition-all active:scale-95 ${exteriorStyles.includes(s) ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20' : 'bg-transparent border-zinc-800 text-gray-300 hover:text-white hover:bg-[#1c212b]'}`} > {s} </button> ))}
                        </div>
                        {exteriorStyles.includes('KUSTOM') && ( <div className="mt-3 animate-in fade-in slide-in-from-top-1"> <input value={exteriorCustomStyle} onChange={e => setExteriorCustomStyle(e.target.value)} placeholder="Tulis gaya kustom..." className={`w-full p-3.5 rounded-xl text-xs font-bold border outline-none ${inputClass}`} /> </div> )}
                    </div>

                    <div className="space-y-5">
                        <StepLabel num={3} text="Instruksi & Rasio" />
                        <div className="relative group">
                            <textarea value={exteriorInstruction} onChange={e => setExteriorInstruction(e.target.value)} placeholder="Contoh: Ganti cat menjadi putih modern..." className={`w-full h-24 p-4 rounded-2xl text-[11px] border outline-none resize-none leading-relaxed pr-12 ${inputClass}`} />
                            <button onClick={handleMagicInstructionExterior} disabled={isExteriorMagicLoading || !exteriorImage} className="absolute bottom-3 right-3 p-2 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-xl border border-emerald-500/20 transition-all disabled:opacity-30"> {isExteriorMagicLoading ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2.5">
                            {['Auto', '1:1', '16:9', '9:16'].map(r => ( <button key={r} onClick={() => setExteriorRatio(r)} className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border font-bold transition-all active:scale-95 ${exteriorRatio === r ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20' : 'bg-transparent border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-gray-300'}`} > {r === 'Auto' && <Scan size={14} />} {r === '1:1' && <Square size={14} />} {r === '16:9' && <RectangleHorizontal size={14} />} {r === '9:16' && <RectangleVertical size={14} />} <span className="text-[10px] tracking-tight">{r}</span> </button> ))}
                        </div>
                    </div>

                    <button onClick={handleGenerateExterior} disabled={isGenerating || !exteriorImage} className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 transition-all" > {isGenerating ? <Loader2 size={24} className="animate-spin"/> : <Sparkles size={20}/>} <span className="uppercase tracking-widest text-sm">{isGenerating ? 'Memproses...' : 'Renovasi Eksterior AI'}</span> </button>
                </div>
            )}
            {isGenerating && <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-600/10 text-red-600 rounded-xl text-[10px] font-bold flex items-center justify-center gap-2 transition-all"><XCircle size={14}/> Batalkan</button>}
      </div>

      <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
        <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
            <div className={`p-5 px-8 border-b border-zinc-800 flex items-center justify-between`}>
                <div className="flex items-center gap-4">
                    <Sparkles size={16} className="text-emerald-500" />
                    <div className={`flex p-1 rounded-xl border border-zinc-800 items-center gap-1 bg-black`}>
                        {[1, 2].map(n => <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold ${gridCols === n ? 'bg-emerald-600 text-white' : 'text-zinc-500'}`}>{n}</button>)}
                        <LayoutGrid size={12} className="mx-1 text-white opacity-40" />
                    </div>
                </div>
                {(interiorResults.length > 0 || exteriorResults.length > 0) && !isGenerating && (
                    <button onClick={() => {
                        const res = activeTab === 'interior' ? interiorResults : exteriorResults;
                        res.forEach((img, i) => { const a = document.createElement('a'); a.href = `data:image/png;base64,${img}`; a.download = `home_design_${activeTab}_${i+1}.png`; a.click(); });
                    }} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl shadow-emerald-900/20 active:scale-95"> <Archive size={14}/> DOWNLOAD </button>
                )}
            </div>
            <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                <ImageGallery images={activeTab === 'interior' ? interiorResults : exteriorResults} ratio={activeTab === 'interior' ? (interiorRatio === 'Auto' ? '1:1' : interiorRatio) : (exteriorRatio === 'Auto' ? '1:1' : exteriorRatio)} loading={isGenerating} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName={`home-design-${activeTab}`} emptyIcon={activeTab === 'interior' ? <Sofa size={48}/> : <Building2 size={48}/>} />
            </div>
        </div>
      </div>
    </div>
  );
};
