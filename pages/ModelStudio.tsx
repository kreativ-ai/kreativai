
import React, { useState, useEffect, useRef } from 'react';
import { 
  User, Camera, RefreshCw, Sparkles, Upload, X, Loader2, 
  Scan, Square, RectangleHorizontal, RectangleVertical, 
  Download, Eye, Move, Armchair, Smile, Footprints, Wand2,
  LayoutGrid, UserRound, ZoomIn, ZoomOut, RotateCcw, Archive, XCircle,
  Scissors, Laugh, PenTool
} from 'lucide-react';
import { 
  fileToBase64, fetchGemini, cropImageBase64, 
  GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen 
} from '../utils';
import { 
  DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave 
} from '../components/UI';

const ANATOMY_SAFETY_PROMPT = "ensure correct anatomy, symmetrical face, clear details, high quality, 8k. CRITICAL IDENTITY: Maintain exact facial features of the source image. Do not change the person's identity.";

const PRESET_POSES = [
  { id: 'standing', label: 'Berdiri', prompt: 'Standing upright, confident posture' },
  { id: 'sitting', label: 'Duduk', prompt: 'Sitting comfortably on a chair or floor' },
  { id: 'running', label: 'Lari', prompt: 'Running dynamic action pose' },
  { id: 'jumping', label: 'Melompat', prompt: 'Jumping in the air, joyful expression' },
  { id: 'pointing', label: 'Menunjuk', prompt: 'Pointing forward with one hand' },
  { id: 'crossed_arms', label: 'Silang Tangan', prompt: 'Standing with arms crossed, professional' },
  { id: 'thinking', label: 'Berpikir', prompt: 'Thinking pose, hand on chin' },
  { id: 'waving', label: 'Melambai', prompt: 'Waving hand happily' },
  { id: 'sujud', label: 'Sujud', prompt: 'Prostrating respectfully' },
  { id: 'yoga', label: 'Yoga', prompt: 'Doing a graceful yoga pose' },
  { id: 'sporty', label: 'Sporty', prompt: 'Athletic and energetic sports pose' },
  { id: 'custom', label: 'Custom', prompt: '' }
];

export const ModelStudioTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, activeSubMenu }: any) => {
  const [activeTab, setActiveTab] = useState(savedState?.activeTab || 'create');
  
  // State: Buat Model
  const [createData, setCreateData] = useState({
    setting: savedState?.createData?.setting || 'flat_bg',
    prompt: savedState?.createData?.prompt || '',
    ratio: savedState?.createData?.ratio || '1:1',
    results: savedState?.createData?.results || [],
    count: savedState?.createData?.count || 2,
    loadingRandom: false
  });

  // State: Ubah Pose
  const [reposeData, setReposeData] = useState({
    image: savedState?.reposeData?.image || null,
    prompt: savedState?.reposeData?.prompt || '',
    selectedPoseId: savedState?.reposeData?.selectedPoseId || 'standing',
    ratio: savedState?.reposeData?.ratio || '1:1',
    count: savedState?.reposeData?.count || 2,
    results: savedState?.reposeData?.results || []
  });

  // State: Ubah Angle
  const [angleData, setAngleData] = useState({
    image: savedState?.angleData?.image || null,
    rotate: savedState?.angleData?.rotate || 0,
    zoom: savedState?.angleData?.zoom || 0,
    vertical: savedState?.angleData?.vertical || 0,
    isRandom: savedState?.angleData?.isRandom || false,
    count: savedState?.angleData?.count || 2,
    results: savedState?.angleData?.results || []
  });

  // State: Ubah Ekspresi
  const [expressionData, setExpressionData] = useState({
    image: savedState?.expressionData?.image || null,
    prompt: savedState?.expressionData?.prompt || '',
    count: savedState?.expressionData?.count || 2,
    results: savedState?.expressionData?.results || []
  });

  // State: Ubah Rambut
  const [hairData, setHairData] = useState({
    image: savedState?.hairData?.image || null,
    prompt: savedState?.hairData?.prompt || '',
    count: savedState?.hairData?.count || 2,
    results: savedState?.hairData?.results || []
  });

  const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
  const loading = savedState?.loading || false;
  const abortControllerRef = useRef<AbortController | null>(null);
  const reposeTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-expand textarea for custom repose prompt
  useEffect(() => {
    if (activeTab === 'repose' && reposeData.selectedPoseId === 'custom' && reposeTextareaRef.current) {
        reposeTextareaRef.current.style.height = 'auto';
        reposeTextareaRef.current.style.height = `${reposeTextareaRef.current.scrollHeight}px`;
    }
  }, [reposeData.prompt, reposeData.selectedPoseId, activeTab]);

  // Sync activeTab with activeSubMenu from sidebar
  useEffect(() => {
    const validTabs = ['create', 'repose', 'angle', 'expression', 'hair'];
    if (activeSubMenu && validTabs.includes(activeSubMenu)) {
        setActiveTab(activeSubMenu);
    }
  }, [activeSubMenu]);

  useEffect(() => {
    onSaveState && onSaveState({ activeTab, createData, reposeData, angleData, expressionData, hairData, loading, gridCols });
  }, [activeTab, createData, reposeData, angleData, expressionData, hairData, loading, gridCols]);

  const handleCancel = () => {
    if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
        onSaveState({ loading: false });
        showToast("Proses dibatalkan", false);
    }
  };

  const handleGenerateCommon = async (tab: string, promptText: string, sourceImage?: any, targetRatio?: string) => {
    onSaveState({ loading: true });
    abortControllerRef.current = new AbortController();

    const currentDataMap: any = {
      create: createData,
      repose: reposeData,
      angle: angleData,
      expression: expressionData,
      hair: hairData
    };
    
    const count = currentDataMap[tab].count;
    const finalRatio = targetRatio || currentDataMap[tab].ratio || '1:1';

    try {
      const promises = Array(count).fill(null).map(async (_, i) => {
        await new Promise(r => setTimeout(r, i * 600));
        const parts: any[] = [{ text: promptText + ` Variation ${i+1}` }];
        
        if (sourceImage) {
          parts.push({ inlineData: { mimeType: sourceImage.type, data: sourceImage.base64 } });
        }

        const res = await fetchGemini("gemini-2.5-flash-image", {
          contents: [{ parts }],
          generationConfig: { imageConfig: { aspectRatio: finalRatio } }
        }, 3, abortControllerRef.current?.signal);
        
        return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
      });

      const imgs = (await Promise.all(promises)).filter(Boolean);
      if (imgs.length > 0) {
        const updateMap: any = {
          create: () => setCreateData(p => ({ ...p, results: imgs })),
          repose: () => setReposeData(p => ({ ...p, results: imgs })),
          angle: () => setAngleData(p => ({ ...p, results: imgs })),
          expression: () => setExpressionData(p => ({ ...p, results: imgs })),
          hair: () => setHairData(p => ({ ...p, results: imgs }))
        };
        updateMap[tab]();
        triggerMobileFullscreen();
      }
    } catch (e) {
      console.error(e);
    } finally {
      onSaveState({ loading: false });
    }
  };

  const handleGenerateCreate = () => {
    const prompt = `${createData.prompt}, photorealistic, 8k, professional photoshoot. ${ANATOMY_SAFETY_PROMPT} Aspect Ratio: ${createData.ratio} \n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}`;
    handleGenerateCommon('create', prompt);
  };

  const handleGenerateRepose = () => {
    const selectedPose = PRESET_POSES.find(p => p.id === reposeData.selectedPoseId);
    const finalPosePrompt = reposeData.selectedPoseId === 'custom' ? reposeData.prompt : (selectedPose?.prompt || 'Standing pose');
    
    const prompt = `Recreate the person in this image but change their pose to "${finalPosePrompt}". 
    
    CRITICAL IDENTITY INSTRUCTION:
    - Maintain the exact same person identity, facial features, and likeness.
    - The face must look exactly like the reference.
    
    Ensure anatomical correctness. ${ANATOMY_SAFETY_PROMPT} Aspect Ratio: ${reposeData.ratio} 
    \n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, mismatched person, different clothes, changing face.`;
    handleGenerateCommon('repose', prompt, reposeData.image);
  };

  const handleGenerateAngle = async () => {
    if (!angleData.image) return;
    let angleInstruction = "";
    if (angleData.isRandom) {
        angleInstruction = "apply a random creative professional cinematography camera angle (e.g., low angle, high angle, Dutch angle, bird's eye view, etc.)";
    } else {
        angleInstruction = `strictly apply this camera angle: Rotation ${angleData.rotate} degrees, Zoom Level ${angleData.zoom} (0-10), Vertical Tilt ${angleData.vertical} (-1 to 1)`;
    }
    
    let basePrompt = `Generate a photorealistic image recreating this EXACT subject, but ${angleInstruction}. 
    CRITICAL: Maintain subject identity perfectly. The face must be identical.
    8k resolution, professional lighting. ${ANATOMY_SAFETY_PROMPT} \n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}`;
    handleGenerateCommon('angle', basePrompt, angleData.image, '1:1');
  };

  const handleGenerateExpression = () => {
    const prompt = `Recreate the person in this image but change their facial expression to "${expressionData.prompt}". 
    CRITICAL: Maintain the exact same identity, face features, hair, clothing, and background. 
    Only the mouth and eye expression should change. The person must be recognizable as the same individual.
    8k photorealistic. ${ANATOMY_SAFETY_PROMPT} \n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}`;
    handleGenerateCommon('expression', prompt, expressionData.image, '1:1');
  };

  const handleGenerateHair = () => {
    const prompt = `Recreate the person in this image but change their hair style/color to "${hairData.prompt}". 
    CRITICAL: Maintain the exact same face identity, facial features, clothing, and background. 
    Only the hair should change.
    8k photorealistic. ${ANATOMY_SAFETY_PROMPT} \n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}`;
    handleGenerateCommon('hair', prompt, hairData.image, '1:1');
  };

  const generateRandomPrompt = async () => {
    setCreateData(p => ({ ...p, loadingRandom: true }));
    try {
      let settingInstruction = "";
      switch (createData.setting) {
        case 'flat_bg': settingInstruction = "Latar belakang studio polos/flat netral."; break;
        case 'scenic_bg': settingInstruction = "Latar belakang lokasi menarik (kafe, jalanan, taman)."; break;
        case 'with_product': settingInstruction = "Model memegang produk generik (smartphone, kopi, tas)."; break;
      }
      const res = await fetchGemini("gemini-3-flash-preview", {
        contents: [{ parts: [{ text: `Buatkan satu prompt deskriptif dalam Bahasa Indonesia untuk foto model fotorealistis. Detailkan etnis (utamakan Indonesia), gaya rambut, ekspresi, pakaian. ${settingInstruction} Jawab hanya promptnya saja.` }] }]
      });
      const text = res?.text;
      if (text) setCreateData(p => ({ ...p, prompt: text.trim() }));
    } catch (error) {
      showToast("Gagal membuat prompt acak.", true);
    } finally {
      setCreateData(p => ({ ...p, loadingRandom: false }));
    }
  };

  const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
  const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
      {/* LEFT: CONTROLS - Card container removed */}
      <div className="lg:col-span-4 space-y-6">
          {/* TAB 1: CREATE */}
          {activeTab === 'create' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-left-2">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Pengaturan Model</label>
                <select value={createData.setting} onChange={(e) => setCreateData(p => ({...p, setting: e.target.value}))} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`} >
                  <option value="flat_bg">Model dengan background flat</option>
                  <option value="scenic_bg">Model dengan background lokasi</option>
                  <option value="with_product">Model dengan produk generik</option>
                </select>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Deskripsi Model</label>
                  <button onClick={generateRandomPrompt} disabled={createData.loadingRandom} className="text-emerald-500 hover:text-emerald-400 transition-colors">
                    {createData.loadingRandom ? <Loader2 className="animate-spin" size={14}/> : <Wand2 size={14}/>}
                  </button>
                </div>
                <textarea value={createData.prompt} onChange={(e) => setCreateData(p => ({...p, prompt: e.target.value}))} className={`w-full h-24 p-4 rounded-2xl text-xs font-medium resize-none border outline-none ${inputClass}`} placeholder="Seorang model pria Indonesia, casual..." />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. Pilih Rasio</label>
                <RatioSelector ratio={createData.ratio} onChange={(r: string) => setCreateData(p => ({...p, ratio: r}))} isDarkMode={isDarkMode} themeColor="emerald" />
              </div>
              <CountSlider count={createData.count} onChange={(c: number) => setCreateData(p => ({...p, count: c}))} min={1} max={4} label="Jumlah Hasil" isDarkMode={isDarkMode} themeColor="emerald" />
              <button onClick={handleGenerateCreate} disabled={loading || !createData.prompt} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>
                {loading ? <Loader2 className="animate-spin" size={20}/> : <Sparkles size={20}/>}
                <span className="text-sm tracking-wide uppercase">Generate</span>
              </button>
            </div>
          )}

          {/* TAB 2: REPOSE */}
          {activeTab === 'repose' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-left-2">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Model</label>
                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all min-h-[160px] h-auto ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                  {reposeData.image ? (
                    <div className="relative w-full h-auto group">
                      <PreviewWithSave file={reposeData.image} onSave={showToast}>
                        <img src={`data:${reposeData.image.type};base64,${reposeData.image.base64}`} className="w-full h-auto max-h-[500px] object-contain p-2 rounded-2xl" />
                        <button onClick={(e) => {e.stopPropagation(); setReposeData(p => ({...p, image: null}))}} className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-xl shadow-lg z-10 hover:scale-110 transition-transform"><X size={14}/></button>
                      </PreviewWithSave>
                    </div>
                  ) : (
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(res => setReposeData(p => ({...p, image: res})))} className="w-full flex flex-col items-center py-6">
                      <UserRound size={32} className="text-gray-500 opacity-40 mb-2" />
                      <p className="text-[10px] font-bold text-gray-400">Pilih Foto Referensi</p>
                    </DragDropUpload>
                  )}
                </div>
              </div>
              
              <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Pilih Pose Baru</label>
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_POSES.map(pose => {
                    const isSelected = reposeData.selectedPoseId === pose.id;
                    return (
                      <button 
                        key={pose.id}
                        onClick={() => setReposeData(p => ({...p, selectedPoseId: pose.id}))}
                        className={`p-2.5 rounded-xl border text-[10px] font-bold transition-all active:scale-95 text-center
                          ${isSelected 
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg' 
                            : isDarkMode ? 'bg-transparent border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-transparent border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                      >
                        {pose.id === 'custom' && <PenTool size={10} className="inline mr-1" />}
                        {pose.label}
                      </button>
                    );
                  })}
                </div>

                {reposeData.selectedPoseId === 'custom' && (
                  <div className="animate-in fade-in slide-in-from-top-2 pt-2">
                    <textarea 
                        ref={reposeTextareaRef}
                        value={reposeData.prompt}
                        onChange={(e) => setReposeData(p => ({...p, prompt: e.target.value}))}
                        placeholder="Deskripsikan pose kustom (misal: Sedang memegang payung sambil tersenyum)..."
                        className={`w-full p-4 rounded-2xl text-[10px] border outline-none resize-none transition-all leading-relaxed ${inputClass} min-h-[80px] overflow-hidden`}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-4 pt-2 border-t border-zinc-800">
                <RatioSelector ratio={reposeData.ratio} onChange={(r: string) => setReposeData(p => ({...p, ratio: r}))} isDarkMode={isDarkMode} themeColor="emerald" />
                <CountSlider count={reposeData.count} onChange={(c: number) => setReposeData(p => ({...p, count: c}))} min={1} max={4} label="Jumlah Hasil" isDarkMode={isDarkMode} themeColor="emerald" />
                <button onClick={handleGenerateRepose} disabled={loading || !reposeData.image || (reposeData.selectedPoseId === 'custom' && !reposeData.prompt)} className={`w-full py-4 bg-emerald-600 text-white rounded-3xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>
                  {loading ? <Loader2 size={20} className="animate-spin" /> : <Move size={20}/>}
                  <span className="text-sm tracking-wide uppercase">Terapkan Pose</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: ANGLE */}
          {activeTab === 'angle' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-left-2">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Model</label>
                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all min-h-[160px] h-auto ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                  {angleData.image ? (
                    <div className="relative w-full h-auto group">
                      <PreviewWithSave file={angleData.image} onSave={showToast}>
                        <img src={`data:${angleData.image.type};base64,${angleData.image.base64}`} className="h-full w-auto max-h-[500px] object-contain p-2 rounded-2xl" />
                        <button onClick={(e) => {e.stopPropagation(); setAngleData(p => ({...p, image: null}))}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg z-10 hover:scale-110 transition-transform"><X size={14}/></button>
                      </PreviewWithSave>
                    </div>
                  ) : (
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(res => setAngleData(p => ({...p, image: res})))} className="w-full flex flex-col items-center py-6">
                      <Camera size={32} className="text-gray-500 opacity-40 mb-2" />
                      <p className="text-[10px] font-bold text-gray-400">Pilih Foto Utama</p>
                    </DragDropUpload>
                  )}
                </div>
              </div>

              <div 
                className={`p-4 rounded-2xl border flex items-center justify-between transition-all cursor-pointer select-none ${isDarkMode ? 'bg-[#121214] border-zinc-800 hover:border-zinc-700' : 'bg-gray-50 border-gray-200 hover:border-gray-300'}`}
                onClick={() => setAngleData(p => ({...p, isRandom: !p.isRandom}))}
              >
                <span className="text-xs font-bold text-gray-300 tracking-tight">Random Angle (AI Concept)</span>
                <div className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${angleData.isRandom ? 'bg-emerald-600' : 'bg-zinc-700'}`}>
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-300 ${angleData.isRandom ? 'left-6' : 'left-1'}`}></div>
                </div>
              </div>

              <div className={`space-y-4 transition-opacity duration-300 ${angleData.isRandom ? 'opacity-30 pointer-events-none' : 'opacity-100'}`}>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-zinc-500"><span>PANNING</span><span className="text-emerald-500">{angleData.rotate}°</span></div>
                  <input type="range" min="-90" max="90" step="45" value={angleData.rotate} onChange={(e) => setAngleData(p => ({...p, rotate: parseInt(e.target.value)}))} className="w-full h-1.5 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-600"/>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-zinc-500"><span>ZOOM</span><span className="text-emerald-500">{angleData.zoom}x</span></div>
                  <input type="range" min="0" max="10" step="1" value={angleData.zoom} onChange={(e) => setAngleData(p => ({...p, zoom: parseInt(e.target.value)}))} className="w-full h-1.5 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-600"/>
                </div>
              </div>
              
              <CountSlider count={angleData.count} onChange={(c: number) => setAngleData(p => ({...p, count: c}))} min={1} max={4} label="Jumlah Hasil" isDarkMode={isDarkMode} themeColor="emerald" />
              <button onClick={handleGenerateAngle} disabled={loading || !angleData.image} className={`w-full py-4 bg-emerald-600 text-white rounded-3xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>
                {loading ? <Loader2 size={20} className="animate-spin"/> : <RotateCcw size={20}/>}
                <span className="text-sm tracking-wide uppercase">Ubah Angle</span>
              </button>
            </div>
          )}

          {/* TAB 4: EXPRESSION */}
          {activeTab === 'expression' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-left-2">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Wajah</label>
                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all min-h-[160px] h-auto ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                  {expressionData.image ? (
                    <div className="relative w-full h-auto group">
                      <PreviewWithSave file={expressionData.image} onSave={showToast}>
                        <img src={`data:${expressionData.image.type};base64,${expressionData.image.base64}`} className="h-full w-auto max-h-[500px] object-contain p-2 rounded-2xl" />
                        <button onClick={(e) => {e.stopPropagation(); setExpressionData(p => ({...p, image: null}))}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg z-10 hover:scale-110 transition-transform"><X size={14}/></button>
                      </PreviewWithSave>
                    </div>
                  ) : (
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(res => setExpressionData(p => ({...p, image: res})))} className="w-full flex flex-col items-center py-6">
                      <Laugh size={32} className="text-gray-500 opacity-40 mb-2" />
                      <p className="text-[10px] font-bold text-gray-400">Pilih Foto Wajah</p>
                    </DragDropUpload>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Ekspresi Baru</label>
                <input type="text" value={expressionData.prompt} onChange={(e) => setExpressionData(p => ({...p, prompt: e.target.value}))} placeholder="Tertawa lebar, marah, sedih..." className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`} />
              </div>
              <CountSlider count={expressionData.count} onChange={(c: number) => setExpressionData(p => ({...p, count: c}))} min={1} max={4} label="Jumlah Hasil" isDarkMode={isDarkMode} themeColor="emerald" />
              <button onClick={handleGenerateExpression} disabled={loading || !expressionData.image || !expressionData.prompt} className={`w-full py-4 bg-emerald-600 text-white rounded-3xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>
                {loading ? <Loader2 size={20} className="animate-spin"/> : <Laugh size={20}/>}
                <span className="text-sm tracking-wide uppercase">Ubah Ekspresi</span>
              </button>
            </div>
          )}

          {/* TAB 5: HAIR */}
          {activeTab === 'hair' && (
            <div className="space-y-5 animate-in fade-in slide-in-from-left-2">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto Model</label>
                <div className={`border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all min-h-[160px] h-auto ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50'}`}>
                  {hairData.image ? (
                    <div className="relative w-full h-full">
                      <img src={`data:${hairData.image.type};base64,${hairData.image.base64}`} className="h-full w-auto max-h-[500px] object-contain p-2 rounded-2xl" />
                      <button onClick={() => setHairData(p => ({...p, image: null}))} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl"><X size={14}/></button>
                    </div>
                  ) : (
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(res => setHairData(p => ({...p, image: res})))} className="w-full flex flex-col items-center py-6">
                      <Scissors size={32} className="text-gray-500 opacity-40 mb-2" />
                      <p className="text-[10px] font-bold text-gray-400">Pilih Foto Model</p>
                    </DragDropUpload>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Gaya/Warna Rambut</label>
                <input type="text" value={hairData.prompt} onChange={(e) => setHairData(p => ({...p, prompt: e.target.value}))} placeholder="Short bob blonde, curly red..." className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`} />
              </div>
              <CountSlider count={hairData.count} onChange={(c: number) => setHairData(p => ({...p, count: c}))} min={1} max={4} label="Jumlah Hasil" isDarkMode={isDarkMode} themeColor="emerald" />
              <button onClick={handleGenerateHair} disabled={loading || !hairData.image || !hairData.prompt} className={`w-full py-4 bg-emerald-600 text-white rounded-3xl font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50`}>
                {loading ? <Loader2 size={20} className="animate-spin"/> : <Scissors size={20}/>}
                <span className="text-sm tracking-wide uppercase">Ubah Rambut</span>
              </button>
            </div>
          )}

          {loading && (
            <button onClick={handleCancel} className="w-full py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2">
              <XCircle size={14}/> Batalkan
            </button>
          )}
      </div>

      {/* RIGHT: RESULTS */}
      <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
        <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
          <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-8`}>
            <div className="flex items-center gap-4">
              <UserRound size={18} className="text-emerald-500"/>
              {/* Grid Switcher */}
              <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                  <LayoutGrid size={12} className="mx-1 opacity-40" />
                  {[1, 2, 3].map(n => (
                      <button 
                          key={n} 
                          onClick={() => setGridCols(n)} 
                          className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-${themeColor}-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`}
                      >
                          {n}
                      </button>
                  ))}
              </div>
            </div>
          </div>
          <div className="flex-1 p-6 md:p-8 overflow-y-auto custom-scrollbar bg-black/5">
            {activeTab === 'create' && <ImageGallery images={createData.results} ratio={createData.ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="model-gen" emptyIcon={<UserRound size={32}/>} targetCount={createData.count} />}
            {activeTab === 'repose' && <ImageGallery images={reposeData.results} ratio={reposeData.ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="repose-gen" emptyIcon={<Move size={32}/>} targetCount={reposeData.count} />}
            {activeTab === 'angle' && <ImageGallery images={angleData.results} ratio="1:1" loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="angle-gen" emptyIcon={<Camera size={32}/>} targetCount={angleData.count} />}
            {activeTab === 'expression' && <ImageGallery images={expressionData.results} ratio="1:1" loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="expr-gen" emptyIcon={<Laugh size={32}/>} targetCount={expressionData.count} />}
            {activeTab === 'hair' && <ImageGallery images={hairData.results} ratio="1:1" loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="hair-gen" emptyIcon={<Scissors size={32}/>} targetCount={hairData.count} />}
          </div>
        </div>
      </div>
    </div>
  );
};
