
import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, X, Info, LayoutGrid, Archive, XCircle, Loader2, Wand2, 
  Download, Image as ImageIconLucide, Camera, User, UserCheck, 
  MapPin, Sparkles, Plus, Type, Square, RectangleHorizontal, 
  RectangleVertical, ChevronRight, Globe, Palette, Home, Coffee, Leaf, Church, UploadCloud,
  PenTool, Building2, Trees, Umbrella, Wind, Building, Scan, CheckCircle2
} from 'lucide-react';
import { 
  fetchGemini, triggerMobileFullscreen, fileToBase64, 
  cropImageBase64, GLOBAL_NEGATIVE_PROMPT 
} from '../utils';
import { 
  DragDropUpload, RatioSelector, CountSlider, ImageGallery, 
  PreviewWithSave, EditSceneModal 
} from '../components/UI';

const PRESET_STYLES = [
  { label: 'Klasik B&W', value: 'Klasik Hitam Putih', icon: <Palette size={14}/> },
  { label: 'Bohemian', value: 'Bohemian Sunset', icon: <Wind size={14}/> },
  { label: 'Urban', value: 'Urban Modern', icon: <Building size={14}/> },
  { label: 'Fantasi', value: 'Fantasi Ajaib', icon: <Sparkles size={14}/> }
];

const PRESET_LOCATIONS = [
  { label: 'Rumah', value: 'Interior rumah yang hangat dan elegan', icon: <Home size={14}/> },
  { label: 'Cafe', value: 'Cafe estetik dengan pencahayaan hangat', icon: <Coffee size={14}/> },
  { label: 'Taman', value: 'Taman bunga yang asri dan hijau', icon: <Leaf size={14}/> },
  { label: 'Tempat Ibadah', value: 'Tempat ibadah yang sakral dan megah', icon: <Church size={14}/> },
  { label: 'Gedung/Aula', value: 'Gedung pernikahan atau aula mewah dengan dekorasi lengkap', icon: <Building2 size={14}/> },
  { label: 'Kota', value: 'Pemandangan city skyline atau jalanan kota modern', icon: <MapPin size={14}/> },
  { label: 'Hutan', value: 'Hutan pinus atau pepohonan rindang yang estetik', icon: <Trees size={14}/> },
  { label: 'Pantai', value: 'Tepi pantai dengan pasir putih dan ombak tenang', icon: <Umbrella size={14}/> }
];

export const WeddingPhotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // Assets
    const [manFile, setManFile] = useState<any>(savedState?.manFile || null);
    const [womanFile, setWomanFile] = useState<any>(savedState?.womanFile || null);
    const [styleRefFile, setStyleRefFile] = useState<any>(savedState?.styleRefFile || null);
    const [locationRefFile, setLocationRefFile] = useState<any>(savedState?.locationRefFile || null);
    
    // Face Analysis State
    const [manFaceSignature, setManFaceSignature] = useState(savedState?.manFaceSignature || "");
    const [womanFaceSignature, setWomanFaceSignature] = useState(savedState?.womanFaceSignature || "");
    const [isAnalyzingMan, setIsAnalyzingMan] = useState(false);
    const [isAnalyzingWoman, setIsAnalyzingWoman] = useState(false);

    // Form Config
    const [eventType, setEventType] = useState(savedState?.eventType || 'Pre-Wedding');
    const [cameraSetting, setCameraSetting] = useState(savedState?.cameraSetting || 'Medium Shot');
    
    const [style, setStyle] = useState(savedState?.style || PRESET_STYLES[1].value);
    const [styleMode, setStyleMode] = useState<'preset' | 'custom' | 'upload'>(savedState?.styleMode || 'preset');
    const [customStyleText, setCustomStyleText] = useState(savedState?.customStyleText || "");

    const [location, setLocation] = useState(savedState?.location || PRESET_LOCATIONS[0].value);
    const [locationMode, setLocationMode] = useState<'preset' | 'custom' | 'upload'>(savedState?.locationMode || 'preset');
    const [customLocationText, setCustomLocationText] = useState(savedState?.customLocationText || "");

    const [watermark, setWatermark] = useState(savedState?.watermark || "");
    
    // UI Config
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    // Process state
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];
    const abortControllerRef = useRef<AbortController | null>(null);

    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    useEffect(() => {
        onSaveState && onSaveState({ 
            manFile, womanFile, styleRefFile, locationRefFile, eventType, cameraSetting, style, styleMode, customStyleText,
            location, locationMode, customLocationText, watermark, ratio, count, gridCols, loading, results,
            manFaceSignature, womanFaceSignature
        });
    }, [manFile, womanFile, styleRefFile, locationRefFile, eventType, cameraSetting, style, styleMode, customStyleText, location, locationMode, customLocationText, watermark, ratio, count, gridCols, loading, results, manFaceSignature, womanFaceSignature]);

    // Handle Face Detection/Analysis
    const analyzeFace = async (file: any, type: 'man' | 'woman') => {
        if (!file) return;
        type === 'man' ? setIsAnalyzingMan(true) : setIsAnalyzingWoman(true);
        
        try {
            const prompt = `Perform a high-precision smart face detection and feature extraction for this individual. 
            Identify the unique facial geometry, bone structure, eye shape, nose bridge, and lip contours. 
            Describe these features in a single dense paragraph of technical descriptive tags that will help an AI Image Generator recreate this EXACT face with 100% likeness. 
            Focus ONLY on facial features, ignore background. Respond only with the paragraph.`;

            const res = await fetchGemini("gemini-3-flash-preview", {
                contents: [{ parts: [
                    { inlineData: { mimeType: file.type, data: file.base64 } },
                    { text: prompt }
                ]}]
            });

            const signature = res?.text || "";
            if (type === 'man') setManFaceSignature(signature);
            else setWomanFaceSignature(signature);
        } catch (e) {
            console.error("Face analysis failed", e);
        } finally {
            type === 'man' ? setIsAnalyzingMan(false) : setIsAnalyzingWoman(false);
        }
    };

    const handleManUpload = async (f: any) => {
        const fileObj = f.base64 ? f : await fileToBase64(f);
        setManFile(fileObj);
        analyzeFace(fileObj, 'man');
    };

    const handleWomanUpload = async (f: any) => {
        const fileObj = f.base64 ? f : await fileToBase64(f);
        setWomanFile(fileObj);
        analyzeFace(fileObj, 'woman');
    };

    const handleGenerate = async () => {
        if (!manFile || !womanFile) return showToast("Upload foto pria dan wanita wajib!", true);
        if (styleMode === 'upload' && !styleRefFile) return showToast("Upload referensi gaya wajib!", true);
        if (locationMode === 'upload' && !locationRefFile) return showToast("Upload referensi lokasi wajib!", true);

        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        
        try {
            const finalStyle = styleMode === 'custom' ? customStyleText : (styleMode === 'upload' ? 'Follow the visual style and fashion from the provided style reference image' : style);
            const finalLocation = locationMode === 'custom' ? customLocationText : (locationMode === 'upload' ? 'Set the scene exactly in the environment shown in the provided location reference image' : location);

            let prompt = `Create a high-quality photorealistic ${eventType} photograph of a couple.
            
            CRITICAL RULES FOR FACE ACCURACY (NEAR 100% LIKENESS):
            - You MUST use the exact faces from the source images. 
            - Image 1 is THE MAN: ${manFaceSignature || 'Match the face from image 1 perfectly.'}
            - Image 2 is THE WOMAN: ${womanFaceSignature || 'Match the face from image 2 perfectly.'}
            - Maintain identical facial geometry, bone structure, eye details, and expressions from the reference images.
            - Do not modify facial features. The subjects must be 100% recognizable as the people in the source photos.
            - Do NOT generate random faces.
            
            SCENE DETAILS:
            - Camera Shot: ${cameraSetting}
            - Visual Style: ${finalStyle}
            - Location/Background: ${finalLocation}
            
            Visual Quality: Professional high-end wedding photography, 8k resolution, cinematic lighting, realistic skin textures, sharp focus on faces.
            ${watermark ? `Add the watermark text "${watermark}" subtly in a bottom corner.` : ""}`;

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: prompt + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, mismatched identity, caricature, mask-like, different person, changing face.` }];
                
                // Base faces
                const croppedMan = await cropImageBase64(manFile.base64, manFile.type, ratio);
                parts.push({ inlineData: { mimeType: manFile.type, data: croppedMan } });
                const croppedWoman = await cropImageBase64(womanFile.base64, womanFile.type, ratio);
                parts.push({ inlineData: { mimeType: womanFile.type, data: croppedWoman } });
                
                // Additional references
                if (styleMode === 'upload' && styleRefFile) {
                    parts.push({ inlineData: { mimeType: styleRefFile.type, data: styleRefFile.base64 } });
                }
                if (locationMode === 'upload' && locationRefFile) {
                    parts.push({ inlineData: { mimeType: locationRefFile.type, data: locationRefFile.base64 } });
                }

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
            } else throw new Error("AI gagal menghasilkan gambar.");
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
                    { text: `Edit this couple photo: ${instruction}. Keep faces identical to original subjects. Professional quality.` }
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
        } finally { setIsEditingProcessing(false); }
    };

    const handleCancel = () => { if (abortControllerRef.current) abortControllerRef.current.abort(); onSaveState({ loading: false }); };

    const handleDownloadAll = async () => {
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `wedding_${i+1}.png`; link.click();
            await new Promise(r => setTimeout(r, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-black border-gray-500/50" : "bg-white border-gray-500/50";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-white border-gray-300 text-gray-900 focus:border-emerald-500`;
    
    const StepLabel = ({ num, text }: { num: number, text: string }) => (
        <div className="flex items-center gap-3 mb-3">
            <div className="w-5 h-5 rounded-full bg-[#1e222d] flex items-center justify-center text-[10px] font-bold text-white border border-zinc-700">{num}.</div>
            <span className="text-[10px] font-bold text-gray-300 uppercase tracking-widest">{text}</span>
        </div>
    );

    const OptionBtn = ({ label, icon, isSelected, onClick, className = "" }: any) => (
        <button 
            onClick={onClick} 
            className={`py-3 px-3 border rounded-xl text-[10px] font-black tracking-tight transition-all active:scale-95 flex items-center gap-3
                ${isSelected 
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20' 
                    : `bg-transparent border-zinc-800 text-gray-400 hover:text-white hover:bg-[#1c212b] ${className}`}`}
        >
            <div className={`${isSelected ? 'text-white' : 'text-emerald-500'}`}>{icon}</div>
            <span className="uppercase">{label}</span>
        </button>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT SIDE: CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-6">
                    
                    {/* 1 & 2: Upload Foto */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <StepLabel num={1} text="Unggah Foto Pria" />
                            <DragDropUpload onFileSelect={handleManUpload} className={`h-44 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center transition-all bg-[#0f1115] border-zinc-800 hover:bg-[#15181f]`}>
                                {manFile ? (
                                    <div className="relative w-full h-full">
                                        <img src={`data:${manFile.type};base64,${manFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setManFile(null); setManFaceSignature("");}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg z-10"><X size={12}/></button>
                                        
                                        {isAnalyzingMan ? (
                                            <div className="absolute inset-0 bg-emerald-500/20 flex flex-col items-center justify-center backdrop-blur-[2px]">
                                                <div className="w-full h-[2px] bg-emerald-400 absolute top-0 animate-[scan_2s_infinite] shadow-[0_0_15px_#10b981]"></div>
                                                <Scan size={24} className="text-emerald-400 animate-pulse mb-1" />
                                                <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest">Smart Face Detection...</span>
                                            </div>
                                        ) : manFaceSignature && (
                                            <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-emerald-600/90 px-2 py-0.5 rounded-full text-white animate-in zoom-in-95">
                                                <CheckCircle2 size={10} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">Face ID Verified</span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40 flex flex-col items-center"><Heart size={24} className="mb-2"/><span className="text-[9px] font-bold uppercase">Pilih Foto Pria</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                        <div className="space-y-1">
                            <StepLabel num={2} text="Unggah Foto Wanita" />
                            <DragDropUpload onFileSelect={handleWomanUpload} className={`h-44 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center transition-all bg-[#0f1115] border-zinc-800 hover:bg-[#15181f]`}>
                                {womanFile ? (
                                    <div className="relative w-full h-full">
                                        <img src={`data:${womanFile.type};base64,${womanFile.base64}`} className="h-full w-full object-contain p-2" />
                                        <button onClick={(e) => {e.stopPropagation(); setWomanFile(null); setWomanFaceSignature("");}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg z-10"><X size={12}/></button>
                                        
                                        {isAnalyzingWoman ? (
                                            <div className="absolute inset-0 bg-emerald-500/20 flex flex-col items-center justify-center backdrop-blur-[2px]">
                                                <div className="w-full h-[2px] bg-emerald-400 absolute top-0 animate-[scan_2s_infinite] shadow-[0_0_15px_#10b981]"></div>
                                                <Scan size={24} className="text-emerald-400 animate-pulse mb-1" />
                                                <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest">Smart Face Detection...</span>
                                            </div>
                                        ) : womanFaceSignature && (
                                            <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-emerald-600/90 px-2 py-0.5 rounded-full text-white animate-in zoom-in-95">
                                                <CheckCircle2 size={10} />
                                                <span className="text-[8px] font-black uppercase tracking-tighter">Face ID Verified</span>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="text-center opacity-40 flex flex-col items-center"><Heart size={24} className="mb-2"/><span className="text-[9px] font-bold uppercase">Pilih Foto Wanita</span></div>
                                )}
                            </DragDropUpload>
                        </div>
                    </div>

                    {/* Alert Box */}
                    <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 flex items-center gap-3">
                        <Info size={16} className="text-emerald-500 shrink-0" />
                        <p className="text-[10px] font-bold text-emerald-500">AI akan secara otomatis mendeteksi dan mengunci fitur wajah model untuk kemiripan maksimal.</p>
                    </div>

                    {/* 3: Tipe & Kamera */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <StepLabel num={3} text="Tipe Acara" />
                            <select value={eventType} onChange={e => setEventType(e.target.value)} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}>
                                <option value="Lamaran">Lamaran</option>
                                <option value="Pre-Wedding">Pre-Wedding</option>
                                <option value="Akad">Akad</option>
                                <option value="Resepsi">Resepsi</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 block mb-2 ml-1">PENGATURAN KAMERA</label>
                            <select value={cameraSetting} onChange={e => setCameraSetting(e.target.value)} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`}>
                                <option value="Medium Shot">Medium Shot</option>
                                <option value="Full Shot">Full Shot</option>
                                <option value="Close Up">Close Up</option>
                                <option value="Cinematic Wide">Cinematic Wide</option>
                            </select>
                        </div>
                    </div>

                    {/* 4: Pilih Gaya */}
                    <div className="space-y-3">
                        <StepLabel num={4} text="Pilih Gaya" />
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {PRESET_STYLES.map(s => (
                                <OptionBtn 
                                    key={s.label} 
                                    label={s.label} 
                                    icon={s.icon}
                                    isSelected={styleMode === 'preset' && style === s.value} 
                                    onClick={() => { setStyleMode('preset'); setStyle(s.value); }} 
                                />
                            ))}
                            <OptionBtn label="KUSTOM" icon={<PenTool size={14}/>} isSelected={styleMode === 'custom'} onClick={() => setStyleMode('custom')} />
                            <OptionBtn label="UPLOAD REF" icon={<ImageIconLucide size={14}/>} isSelected={styleMode === 'upload'} onClick={() => setStyleMode('upload')} />
                        </div>
                        {styleMode === 'custom' && (
                            <textarea 
                                value={customStyleText} 
                                onChange={e => setCustomStyleText(e.target.value)}
                                placeholder="Jelaskan gaya pakaian atau suasana secara detail..."
                                className={`w-full p-3 rounded-xl text-[10px] h-20 border outline-none resize-none transition-all ${inputClass} animate-in slide-in-from-top-2`}
                            />
                        )}
                        {styleMode === 'upload' && (
                            <div className="animate-in slide-in-from-top-2">
                                <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setStyleRefFile)} className={`h-28 border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center bg-black/20`}>
                                    {styleRefFile ? (
                                        <div className="relative h-full w-full p-2">
                                            <img src={`data:${styleRefFile.type};base64,${styleRefFile.base64}`} className="h-full w-full object-contain" />
                                            <button onClick={() => setStyleRefFile(null)} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg"><X size={12}/></button>
                                        </div>
                                    ) : <div className="text-center opacity-40"><UploadCloud size={20} className="mx-auto"/><span className="text-[8px] font-bold uppercase">Foto Gaya</span></div>}
                                </DragDropUpload>
                            </div>
                        )}
                    </div>

                    {/* 5: Pilih Lokasi */}
                    <div className="space-y-3">
                        <StepLabel num={5} text="Pilih Lokasi" />
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {PRESET_LOCATIONS.map(l => (
                                <OptionBtn 
                                    key={l.label} 
                                    label={l.label} 
                                    icon={l.icon}
                                    isSelected={locationMode === 'preset' && location === l.value} 
                                    onClick={() => { setLocationMode('preset'); setLocation(l.value); }} 
                                />
                            ))}
                            <OptionBtn label="KUSTOM" icon={<PenTool size={14}/>} isSelected={locationMode === 'custom'} onClick={() => setLocationMode('custom')} />
                            <OptionBtn label="UPLOAD REF" icon={<ImageIconLucide size={14}/>} isSelected={locationMode === 'upload'} onClick={() => setLocationMode('upload')} />
                        </div>
                        {locationMode === 'custom' && (
                            <textarea 
                                value={customLocationText} 
                                onChange={e => setCustomLocationText(e.target.value)}
                                placeholder="Sebutkan tempat impian Anda (misal: Maldiv, Swiss, Cappadocia)..."
                                className={`w-full p-3 rounded-xl text-[10px] h-20 border outline-none resize-none transition-all ${inputClass} animate-in slide-in-from-top-2`}
                            />
                        )}
                        {locationMode === 'upload' && (
                            <div className="animate-in slide-in-from-top-2">
                                <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setLocationRefFile)} className={`h-28 border-2 border-dashed border-zinc-800 rounded-2xl flex flex-col items-center justify-center bg-black/20`}>
                                    {locationRefFile ? (
                                        <div className="relative h-full w-full p-2">
                                            <img src={`data:${locationRefFile.type};base64,${locationRefFile.base64}`} className="h-full w-full object-contain" />
                                            <button onClick={() => setLocationRefFile(null)} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg"><X size={12}/></button>
                                        </div>
                                    ) : <div className="text-center opacity-40"><UploadCloud size={20} className="mx-auto"/><span className="text-[8px] font-bold uppercase">Foto Lokasi</span></div>}
                                </DragDropUpload>
                            </div>
                        )}
                    </div>

                    {/* 6 & 7: Watermark & Rasio */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <StepLabel num={6} text="Watermark (Opsional)" />
                            <input 
                                value={watermark} 
                                onChange={e => setWatermark(e.target.value)} 
                                placeholder="Contoh: Our Love Story" 
                                className={`w-full p-3 rounded-xl text-xs font-bold border outline-none transition-all ${inputClass}`} 
                            />
                        </div>
                        <div className="space-y-2">
                            <StepLabel num={7} text="Pilih Rasio" />
                            <div className="grid grid-cols-3 gap-2">
                                {['1:1', '16:9', '9:16'].map(r => (
                                    <button 
                                        key={r} 
                                        onClick={() => setRatio(r)} 
                                        className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all active:scale-95
                                            ${ratio === r 
                                                ? 'bg-[#1e222d] border-emerald-500 text-white shadow-lg shadow-emerald-500/20' 
                                                : 'bg-transparent border-zinc-800 text-zinc-500 hover:text-gray-300'}`}
                                    >
                                        {r === '1:1' ? <Square size={14} /> : r === '16:9' ? <RectangleHorizontal size={14} /> : <RectangleVertical size={14} />}
                                        <span className="text-[8px] font-black mt-1 uppercase">{r}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* 8: Slider Jumlah Hasil */}
                    <div className="space-y-2 pt-2 border-t border-zinc-800">
                        <StepLabel num={8} text="Jumlah Hasil" />
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="" />
                    </div>

                    {/* Action Button */}
                    <div className="pt-2">
                        <button 
                            onClick={handleGenerate} 
                            disabled={loading || !manFile || !womanFile || isAnalyzingMan || isAnalyzingWoman} 
                            className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} 
                        > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Wand2 size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Buat Foto Mempelai</span> 
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-600/10 hover:bg-red-600/20 text-red-600 rounded-xl text-[10px] font-bold border border-red-600/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT SIDE: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-5 px-8 border-b border-zinc-800 flex items-center justify-between`}>
                        <div className="flex items-center gap-4">
                            <Heart size={18} className="text-emerald-500" />
                            <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Studio Pengantin</h3>
                            <div className={`flex p-1 rounded-xl border border-zinc-800 items-center gap-1 bg-black ml-2`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40 text-white" />
                                {[1, 2, 3].map(n => (
                                    <button 
                                        key={n} 
                                        onClick={() => setGridCols(n)} 
                                        className={`w-7 h-7 flex items-center justify-center rounded-lg text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} 
                                    > {n} </button>
                                ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( 
                            <button onClick={handleDownloadAll} className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl text-[10px] font-black uppercase shadow-xl animate-in fade-in zoom-in-95">
                                <Archive size={14}/> DOWNLOAD SEMUA
                            </button> 
                        )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={ratio === 'original' ? '1:1' : ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="wedding-ai" 
                            emptyIcon={<Heart size={48} />} 
                            onEdit={setEditingIndex} 
                            targetCount={count}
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
