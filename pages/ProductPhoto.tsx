import React, { useState, useEffect, useRef } from 'react';
import { Camera, ShoppingBag, Trash2, User, Loader2, Dices, Image as ImageIconLucide, LayoutGrid, PenTool, ChevronDown, ChevronUp, Scan, Archive, XCircle, X, Sparkles, Users, Shirt, Monitor, Video, Scroll, Tag, Wand2, Box, MessageSquarePlus, Activity, CheckCircle2, ScrollText } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, ANATOMY_SAFETY_PROMPT, GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen, PRODUCT_CONCEPTS, PRODUCT_MODEL_CONCEPTS, iconMap } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal, AiScannerOverlay } from '../components/UI';

export const ProductPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, onNavigate }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [modelFile, setModelFile] = useState<any>(savedState?.modelFile || null);
    const [refStyleFile, setRefStyleFile] = useState<any>(savedState?.refStyleFile || null);
    const [description, setDescription] = useState(savedState?.description || "");
    const [modelDescription, setModelDescription] = useState(savedState?.modelDescription || "");
    const [customPrompt, setCustomPrompt] = useState(savedState?.customPrompt || "");
    
    // Define missing productInfo state to fix 'Cannot find name productInfo' errors
    const [productInfo, setProductInfo] = useState(savedState?.productInfo || { name: "", category: "" });

    // Multi-Selection State
    const [selectedConcepts, setSelectedConcepts] = useState<any[]>(savedState?.selectedConcepts || [{ id: 'white_studio', label: 'Studio Putih', desc: 'Latar putih bersih, pencahayaan merata. Standar e-commerce.' }]);
    const [isMultiMode, setIsMultiMode] = useState(savedState?.isMultiMode || false);
    const [lastClickedConcept, setLastClickedConcept] = useState<any>(savedState?.lastClickedConcept || selectedConcepts[0]);
    
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const [recommendedIds, setRecommendedIds] = useState<string[]>(savedState?.recommendedIds || []);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [showFullList, setShowFullList] = useState(savedState?.showFullList || false);
    
    const abortControllerRef = useRef<AbortController | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    const hasModelInput = modelFile || (modelDescription && modelDescription.trim().length > 0);
    const activeConcepts = hasModelInput ? PRODUCT_MODEL_CONCEPTS : PRODUCT_CONCEPTS;

    // Hitung jumlah preset yang dipilih
    const selectedPresetsCount = selectedConcepts.filter(c => !['random', 'ref_image', 'custom'].includes(c.id)).length;
    // Cek apakah sedang dalam mode preset/pilih konsep
    const isPresetMode = selectedConcepts.length > 0 && !['random', 'ref_image', 'custom'].includes(selectedConcepts[0]?.id);

    useEffect(() => {
        if (isMultiMode && selectedConcepts.length > 1) {
            setCount(selectedConcepts.length);
        }
    }, [selectedConcepts.length, isMultiMode]);

    useEffect(() => {
        // Sync productInfo in onSaveState
        onSaveState && onSaveState({ file, modelFile, refStyleFile, description, modelDescription, customPrompt, selectedConcepts, isMultiMode, lastClickedConcept, ratio, count, results, recommendedIds, showFullList, loading, gridCols, productInfo });
    }, [file, modelFile, refStyleFile, description, modelDescription, customPrompt, selectedConcepts, isMultiMode, lastClickedConcept, ratio, count, results, recommendedIds, showFullList, loading, gridCols, productInfo]);

    const handleAnalyzeProduct = async () => {
        if (!file) return;
        setIsAnalyzing(true);
        try {
            const validProductIds = PRODUCT_CONCEPTS.flatMap(c => c.items).map(i => i.id).join(', ');
            const validModelIds = PRODUCT_MODEL_CONCEPTS.flatMap(c => c.items).map(i => i.id).join(', ');

            const prompt = `Analisa gambar produk ini. Berikan output JSON:
            1. product_name: nama produk/brand.
            2. category: kategori produk.
            3. recommended_product_ids: pilih 5 ID konsep Paling cocok dari daftar ini: [${validProductIds}].
            4. recommended_model_ids: pilih 5 ID konsep Paling cocok dari daftar ini: [${validModelIds}].
            Format JSON: { "product_name": "", "category": "", "recommended_product_ids": [], "recommended_model_ids": [] }`;
            
            const res = await fetchGemini("gemini-3-flash-preview", { 
                contents: [{ parts: [{ inlineData: { mimeType: file.type, data: file.base64 } }, { text: prompt }] }], 
                generationConfig: { responseMimeType: "application/json" } 
            });
            
            const textResponse = res?.text;
            if (textResponse) {
                const parsed = JSON.parse(textResponse.replace(/```json|```/g, '').trim());
                const combinedRecs = [
                    ...(parsed.recommended_product_ids || []), 
                    ...(parsed.recommended_model_ids || [])
                ].map((id: string) => String(id).trim());
                
                setRecommendedIds(combinedRecs);
                setDescription(`Produk: ${parsed.product_name}. Kategori: ${parsed.category}.`);
                
                // Set product info from AI analysis
                setProductInfo({ name: parsed.product_name, category: parsed.category });

                showToast(`AI Selesai! Rekomendasi ditemukan.`, false);
                if (!showFullList) setShowFullList(true); 
            }
        } catch (e: any) { 
            console.error(e);
        } finally { 
            setIsAnalyzing(false); 
        }
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Upload foto produk wajib", true);
        const hasRefMode = selectedConcepts.some(c => c.id === 'ref_image');
        if (hasRefMode && !refStyleFile) return showToast("Upload contoh konsep/referensi wajib", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const isMultiActive = isMultiMode && selectedConcepts.length > 1;
            const targetCount = isMultiActive ? selectedConcepts.length : count;

            const promises = Array(targetCount).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 400));
                let promptBase = "";
                const hasModel = hasModelInput;
                const allConcepts = [...PRODUCT_CONCEPTS, ...PRODUCT_MODEL_CONCEPTS];
                
                const currentSelection = isMultiActive ? selectedConcepts[i] : selectedConcepts[0];

                if (currentSelection.id === 'random') {
                    const recId = recommendedIds.length > 0 ? recommendedIds[i % recommendedIds.length] : null;
                    const recConcept = allConcepts.flatMap(c => c.items).find(item => item.id === recId);
                    promptBase = recConcept ? recConcept.prompt : (hasModel ? "Fashion photography, model using product." : "Product photography, clean lighting.");
                } else if (currentSelection.id === 'custom') {
                    promptBase = customPrompt || (hasModel ? "Professional high-quality model and product photography." : "Professional high-quality product photography.");
                } else if (currentSelection.id === 'ref_image') {
                    promptBase = `mimic the style, composition and concept of the reference image using this product ${hasModel ? 'and model' : ''}.`;
                } else {
                    const concept = allConcepts.flatMap(c => c.items).find(item => item.id === currentSelection.id);
                    promptBase = concept?.prompt || "";
                }

                let identityPrompt = "";
                if (modelFile) {
                    identityPrompt = `
                    CRITICAL IDENTITY INSTRUCTION:
                    - You MUST use the exact facial features and identity of the person in the provided model image.
                    - The generated face must look 100% IDENTICAL to the source model photo.
                    - Maintain eye shape, nose structure, lips, and unique facial characteristics.
                    - Do NOT generate a random or generic face. Clone the identity.
                    `;
                }

                let prompt = `Professional High-End ${hasModel ? 'Lifestyle' : 'Product'} Photography. ${promptBase}. 
                Product Details: ${description}. 
                ${modelDescription ? `Model Context/Pose: ${modelDescription}.` : ''} 
                ${identityPrompt}
                Ultra-high resolution, 8k. Clean cinematic environment.`;
                
                prompt += ` ${ANATOMY_SAFETY_PROMPT} \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, different person, changing face, generic AI face, distorted face, bad likeness, text, words, mismatched colors, messy background.`;
                
                const parts: any[] = [
                    { inlineData: { mimeType: file.type, data: file.base64 } }
                ];
                
                if (modelFile) {
                    parts.push({ inlineData: { mimeType: modelFile.type, data: modelFile.base64 } });
                }
                
                if (currentSelection.id === 'ref_image' && refStyleFile) {
                    parts.push({ inlineData: { mimeType: refStyleFile.type, data: refStyleFile.base64 } });
                }
                
                parts.push({ text: prompt });
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { 
                onSaveState({ loading: false, results: imgs }); 
                triggerMobileFullscreen(); 
            }
            else throw new Error("Gagal menghasilkan foto.");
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
        } 
        onSaveState({ loading: false }); 
        showToast("Proses dibatalkan", false); 
    };

    const handleEditConfirm = async (instruction: string) => {
      if (editingIndex === null) return;
      setIsEditingProcessing(true);
      try {
          const res = await fetchGemini("gemini-2.5-flash-image", {
              contents: [{ parts: [{ inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, { text: `Edit this photo: ${instruction}. Keep product labels consistent. High quality.` }] }]
          });
          const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
          if (imgData) {
              const updated = [...results];
              updated[editingIndex] = imgData;
              onSaveState({ results: updated });
              setEditingIndex(null);
              showToast("Berhasil diedit!", false);
              triggerMobileFullscreen();
          }
      } catch (e: any) {
          showToast(e.message, true);
      } finally {
          setIsEditingProcessing(false);
      }
    };

    const handleGenerateCaption = (imgBase64?: string) => {
        const dataToTransfer = imgBase64 || (results.length > 0 ? results[results.length - 1] : null);
        if (dataToTransfer) {
            onSaveState({ 
                directImageTransfer: { data: dataToTransfer, timestamp: Date.now() },
                transferData: `Produk: ${productInfo.name || ''}. Deskripsi: ${description || ''}`
            });
        } else {
            const context = `Produk: ${productInfo.name || ''}. Deskripsi: ${description || ''}`;
            onSaveState({ transferData: context, transferTs: Date.now() });
        }
        if (onNavigate) onNavigate('hashtags');
    };

    const handleGenerateScript = (imgBase64?: string) => {
        const context = `Produk: ${productInfo.name || ''}. Deskripsi: ${description || ''}`;
        if (imgBase64) {
            onSaveState({ 
                directImageTransfer: { data: imgBase64, timestamp: Date.now() },
                transferData: context,
                transferTs: Date.now()
            });
        } else {
            onSaveState({ transferData: context, transferTs: Date.now() });
        }
        if (onNavigate) onNavigate('script-story');
    };

    const handleDownloadAll = async () => {
        if (!results || results.length === 0) return;
        showToast(`Mengunduh ${results.length} gambar...`, false);
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a');
            link.href = `data:image/png;base64,${results[i]}`;
            link.download = `foto_produk_${new Date().getTime()}_${i + 1}.png`;
            link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const toggleConcept = (item: any) => {
        setLastClickedConcept(item);
        const specialIds = ['random', 'ref_image', 'custom'];
        const isSpecial = specialIds.includes(item.id);

        if (isSpecial) {
            setSelectedConcepts([item]);
            setShowFullList(false);
            return;
        }

        if (!isMultiMode) {
            setSelectedConcepts([item]);
            return;
        }

        const hasSpecialActive = selectedConcepts.some(c => specialIds.includes(c.id));
        let newSelection = hasSpecialActive ? [] : [...selectedConcepts];

        const index = newSelection.findIndex(c => c.id === item.id);
        if (index > -1) {
            newSelection.splice(index, 1);
        } else {
            if (newSelection.length < 10) {
                newSelection.push(item);
            } else {
                showToast("Maksimal 10 konsep dipilih", true);
            }
        }

        if (newSelection.length === 0) {
            newSelection = [activeConcepts[0].items[0]];
        }

        setSelectedConcepts(newSelection);
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const isMode = (id: string) => selectedConcepts.length === 1 && selectedConcepts[0].id === id;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            <div className="lg:col-span-4 space-y-6 flex flex-col h-auto">
                <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Foto Produk (Wajib)</label>
                            {file ? (
                                <div className="space-y-2">
                                    <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-44 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                                        <div className="relative w-full h-full group">
                                            <PreviewWithSave file={file} onSave={showToast}>
                                                <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                                <button onClick={(e) => {e.stopPropagation(); setFile(null); setRecommendedIds([]);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-30"><Trash2 size={12}/></button>
                                                {isAnalyzing && <AiScannerOverlay />}
                                            </PreviewWithSave>
                                        </div>
                                    </div>
                                    <button onClick={handleAnalyzeProduct} disabled={isAnalyzing} className="w-full py-2 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-500 hover:text-emerald-400 transition-colors" >
                                        {isAnalyzing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                                        {isAnalyzing ? 'Sedang Mendeteksi...' : 'Deteksi AI'}
                                    </button>
                                </div>
                            ) : (
                                <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-44 cursor-pointer hover:border-emerald-500/50 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`} >
                                    <div className="flex flex-col items-center gap-2 text-gray-500 opacity-60 group-hover:opacity-100 transition-opacity">
                                        <ShoppingBag size={24} className="mb-2" />
                                        <p className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-tight">Upload Produk</p>
                                    </div>
                                </DragDropUpload>
                            )}
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Foto Model (Opsional)</label>
                            {modelFile ? (
                                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-44 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                                    <div className="relative w-full h-full group">
                                        <PreviewWithSave file={modelFile} onSave={showToast}>
                                            <img src={`data:${modelFile.type};base64,${modelFile.base64}`} className="h-full w-full object-contain p-2" />
                                            <button onClick={(e) => {e.stopPropagation(); setModelFile(null); setRecommendedIds([]);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-30"><Trash2 size={12}/></button>
                                        </PreviewWithSave>
                                    </div>
                                </div>
                            ) : (
                                <DragDropUpload onFileSelect={(f: any) => f.base64 ? setModelFile(f) : fileToBase64(f).then(setModelFile)} className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all h-44 cursor-pointer hover:border-emerald-500/50 ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`} >
                                    <div className="flex flex-col items-center gap-2 text-gray-500 opacity-60 group-hover:opacity-100 transition-opacity">
                                        <User size={24} className="mb-2" />
                                        <p className="text-[10px] font-bold text-gray-400 text-center uppercase tracking-tight">Upload Model</p>
                                    </div>
                                </DragDropUpload>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1 relative">
                            <label className={`text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-1.5 ${isAnalyzing ? 'text-emerald-500' : ''}`}>
                                {isAnalyzing && <Scan size={10} className="animate-pulse" />}
                                {isAnalyzing ? 'Scanning...' : 'Deskripsi Produk'}
                            </label>
                            <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Botol kaca, warna biru..." className={`w-full p-3 rounded-2xl text-[10px] min-h-[44px] border outline-none resize-none transition-all ${inputClass} ${isAnalyzing ? 'opacity-40' : ''}`} />
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Deskripsi Model</label>
                            <div className="relative">
                                <textarea value={modelDescription} onChange={e => setModelDescription(e.target.value)} placeholder="Wanita Asia, casual..." className={`w-full p-3 rounded-2xl text-[10px] min-h-[44px] border outline-none resize-none transition-all ${inputClass}`} />
                                {modelDescription && (
                                    <button onClick={() => setModelDescription('')} className={`absolute top-2 right-2 p-1.5 rounded-lg transition-all ${isDarkMode ? 'bg-zinc-800 text-gray-400 hover:bg-red-900/50 hover:text-red-400' : 'bg-gray-100 text-gray-500 hover:bg-red-100 hover:text-red-500'}`} title="Hapus Deskripsi">
                                        <X size={12}/>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">{hasModelInput ? <Users size={12} className="text-emerald-500" /> : <ShoppingBag size={12} />}Konsep {hasModelInput ? 'Produk + Model' : 'Produk Saja'}</label>
                    
                    <div className="grid grid-cols-2 gap-2.5 items-start">
                        <button onClick={() => toggleConcept({ id: 'random', label: 'Random (10 Foto)', desc: 'AI akan menghasilkan 10 foto produk secara acak.', prompt: "produce images from 5 photo concepts that match the product type" })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('random') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                           <Dices size={16} className={isMode('random') ? 'text-white' : 'text-emerald-500'} /> 
                           <span className="text-[10px] font-bold truncate">Random (10 Foto)</span> 
                        </button>
                        
                        <button onClick={() => toggleConcept({ id: 'ref_image', label: 'Upload Contoh', desc: `mimic the style, composition and concept of the reference image using this product ${hasModelInput ? 'and model' : ''}.` })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('ref_image') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                           <ImageIconLucide size={16} className={isMode('ref_image') ? 'text-white' : 'text-emerald-500'} /> 
                           <span className="text-[10px] font-bold truncate">Upload Contoh</span> 
                        </button>
                        
                        <button onClick={() => { 
                            setShowFullList(!showFullList); 
                        }} className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${showFullList && !['random', 'ref_image', 'custom'].includes(selectedConcepts[0]?.id) ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                            <LayoutGrid size={16} className={showFullList ? 'text-white' : 'text-emerald-500'} /> 
                            <div className="flex flex-1 items-center justify-between min-w-0"> 
                                <span className="text-[10px] font-bold truncate">Pilih Konsep {selectedPresetsCount > 0 && `(${selectedPresetsCount})`}</span> 
                                {showFullList ? <ChevronUp size={12} className="opacity-50"/> : <ChevronDown size={12} className="opacity-50"/>} 
                            </div> 
                        </button>

                        <button onClick={() => toggleConcept({ id: 'custom', label: 'Custom', desc: 'Gunakan instruksi kustom Anda sendiri untuk mengatur suasana foto.' })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('custom') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                           <PenTool size={16} className={isMode('custom') ? 'text-white' : 'text-emerald-500'} /> 
                           <span className="text-[10px] font-bold truncate">Custom (Tulis Sendiri)</span> 
                        </button>
                    </div>

                    <div className="space-y-1 pt-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">KETERANGAN</label>
                        <textarea value={isMode('custom') ? customPrompt : (lastClickedConcept?.desc || "")} onChange={e => isMode('custom') ? setCustomPrompt(e.target.value) : null} readOnly={!isMode('custom')} placeholder={isMode('custom') ? "Tulis instruksi konsep kustom Anda di sini..." : "Pilih konsep di atas..."} className={`w-full p-3 rounded-2xl text-[10px] border outline-none resize-none transition-all ${inputClass} ${isMode('custom') ? 'min-h-[100px] ring-2 ring-emerald-500/20' : 'h-[38px] overflow-hidden opacity-80 italic font-medium'}`} />
                    </div>

                    {showFullList && (
                        <div className="space-y-6 pt-4 animate-in slide-in-from-top-4 duration-300">
                            {isPresetMode && (
                                <div className="flex items-center gap-2 px-1 pb-2">
                                    <input 
                                        type="checkbox" 
                                        id="multi-mode-toggle-product-main"
                                        checked={isMultiMode} 
                                        onChange={(e) => {
                                            setIsMultiMode(e.target.checked);
                                            if (!e.target.checked && selectedConcepts.length > 1) {
                                                setSelectedConcepts([selectedConcepts[selectedConcepts.length - 1]]);
                                            }
                                        }} 
                                        className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <label htmlFor="multi-mode-toggle-product-main" className="text-[10px] font-black uppercase tracking-tighter text-emerald-500/60 cursor-pointer">pilih lebih dari 1 konsep</label>
                                </div>
                            )}

                            {activeConcepts.filter(c => c.category !== "Opsi Tambahan").map((cat, catIdx) => (
                                <div key={catIdx} className="space-y-2">
                                    <h4 className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter border-b border-zinc-800 pb-1">{cat.category}</h4>
                                    <div className="grid grid-cols-2 gap-2">
                                        {cat.items.map((item) => {
                                            const isSelected = selectedConcepts.some(c => c.id === item.id);
                                            const isRecommended = recommendedIds.includes(item.id);
                                            const IconComp = item.icon && iconMap[item.icon as any] ? iconMap[item.icon as any] : (modelFile ? Users : Box);
                                            
                                            let btnClass = "flex items-center gap-2 p-2.5 rounded-xl border text-left transition-all relative overflow-hidden group ";
                                            if (isSelected) {
                                                btnClass += "bg-emerald-600 text-white border-emerald-600 shadow-md";
                                            } else if (isRecommended) {
                                                btnClass += "border-2 border-emerald-500 bg-emerald-500/10 shadow-[0_0_12px_rgba(16,185,129,0.4)]";
                                                if(isDarkMode) btnClass += " text-gray-200 hover:bg-zinc-800";
                                                else btnClass += " text-gray-800 hover:bg-gray-50";
                                            } else {
                                                if(isDarkMode) btnClass += "bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700";
                                                else btnClass += "bg-white border-gray-200 text-gray-600 hover:bg-gray-50";
                                            }

                                            return (
                                                <button key={item.id} onClick={() => toggleConcept(item)} className={btnClass} > 
                                                    <div className={`${isSelected ? 'text-white' : 'text-emerald-500'} group-hover:scale-110 transition-transform`}>
                                                        {isSelected ? <CheckCircle2 size={14}/> : <IconComp size={14}/>}
                                                    </div> 
                                                    <span className="text-[9px] font-bold truncate">{item.label}</span> 
                                                    {isRecommended && !isSelected && (
                                                        <div className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,1)]"></div>
                                                    )} 
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {isMode('ref_image') && (
                        <div className="space-y-2 animate-in slide-in-from-top-2 duration-300 pt-4">
                             <label className="text-[10px] font-bold uppercase tracking-widest opacity-80 text-emerald-500">Upload Contoh Konsep</label>
                             <DragDropUpload onFileSelect={(f: any) => f.base64 ? setRefStyleFile(f) : fileToBase64(f).then(setRefStyleFile)} className={`h-32 border-2 border-emerald-500/30 border-dashed rounded-3xl relative flex flex-col items-center justify-center ${isDarkMode ? 'bg-emerald-500/5' : 'bg-emerald-50'}`}>
                                {refStyleFile ? ( <PreviewWithSave file={refStyleFile} onSave={showToast}><img src={`data:${refStyleFile.type};base64,${refStyleFile.base64}`} className="h-full object-contain p-2" /><button onClick={(e) => {e.stopPropagation(); setRefStyleFile(null);}} className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-lg"><X size={14}/></button></PreviewWithSave> ) : ( <div className="flex flex-col items-center gap-1 text-emerald-600 opacity-60"><ImageIconLucide size={20} /><span className="text-[8px] font-bold uppercase tracking-widest">Pilih Gambar Referensi</span></div> )}
                             </DragDropUpload>
                        </div>
                    )}
                </div>
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Aspek Rasio</label>
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor={themeColor} customOptions={['original', '1:1', '9:16', '16:9', '3:4', '4:3']} />
                    </div>
                    <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Jumlah Hasil</label>
                        <span className="text-[10px] font-bold px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-full border border-emerald-500/20">{count} Gambar</span>
                    </div>
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor={themeColor} min={1} max={10} label="" />
                </div>
                <div className="pt-2">
                    <button onClick={handleGenerate} disabled={loading || isAnalyzing} className={`w-full py-3 bg-${themeColor}-600 hover:bg-${themeColor}-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <Camera size={18} />} <span className="text-sm tracking-wide uppercase">Generate Foto Produk</span> </button>
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                            <XCircle size={14}/> Batalkan Proses
                        </button>
                    )}
                </div>
            </div>
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl`}>
                    <div className={`p-4 px-6 border-b flex items-center justify-between backdrop-blur-md ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-50/50 border-gray-100'}`}>
                        <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                            <LayoutGrid size={12} className="mx-1 opacity-40" />
                            {[1, 2, 3].map(n => (
                                <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-${themeColor}-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>
                            ))}
                        </div>
                        {results && results.length > 0 && !loading && (
                            <div className="flex items-center gap-2 animate-in fade-in zoom-in-95">
                                <button onClick={handleDownloadAll} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-bold uppercase transition-all active:scale-95 shadow-lg ${themeColor === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`} > <Archive size={14} /> Download Semua </button>
                            </div>
                        )}
                    </div>
                    <div className="flex-1 p-6 md:p-8 bg-black/5 overflow-y-auto custom-scrollbar">
                        <ImageGallery images={results} ratio={ratio === 'original' ? '1:1' : ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor={themeColor} featureName="foto-produk" emptyIcon={<Camera />} onEdit={setEditingIndex} onGenerateCaption={handleGenerateCaption} onGenerateScript={handleGenerateScript} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
        </div>
    );
};
