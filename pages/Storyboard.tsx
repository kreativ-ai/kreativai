
import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Check, Trash2, Upload, Copy, RefreshCw, Download, 
  Film, Scroll, Volume2, Play, Pause, Wand2, Users, User, FileText, 
  Video, Eye, XCircle, Pencil, Loader2, Archive, ChevronLeft, ChevronRight, Save, Mic, ZoomIn, ZoomOut, LayoutGrid, Info, MessageSquare, Quote, Hash,
  Scan, VolumeX, MessageSquarePlus, Plus, X, ImageIcon, ScrollText, Languages, FastForward
} from 'lucide-react';
import { 
  fileToBase64, cropImageBase64, pcmToWav, blobToBase64, fetchGemini, 
  iconMap, STORYBOARD_CONCEPTS, STORYBOARD_MODEL_CONCEPTS, VOICES, VOICE_STYLES, triggerMobileFullscreen 
} from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, PreviewWithSave, EditSceneModal, AudioVisualizer, GenerationLoader, getAspectRatioClass, AiScannerOverlay, AutoResizeTextArea, CustomDropdown } from '../components/UI';

export const StoryboardVideoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, onNavigate }: any) => {
    const loading = savedState?.loading || false;
    
    // Inputs
    const [productFile, setProductFile] = useState<any>(savedState?.productFile || null);
    const [extraProductFiles, setExtraProductFiles] = useState<any[]>(savedState?.extraProductFiles || [null]);
    const [productName, setProductName] = useState(savedState?.productName || "");
    const [productDesc, setProductDesc] = useState(savedState?.productDesc || "");
    const [problemDesc, setProblemDesc] = useState(savedState?.problemDesc || "");
    const [additionalInstruction, setAdditionalInstruction] = useState(savedState?.additionalInstruction || "");
    
    const [isModelMode, setIsModelMode] = useState(savedState?.isModelMode || false);
    const [modelFile, setModelFile] = useState<any>(savedState?.modelFile || null);
    
    const concepts = isModelMode ? STORYBOARD_MODEL_CONCEPTS : STORYBOARD_CONCEPTS;
    const [selectedConcept, setSelectedConcept] = useState<any>(savedState?.selectedConcept || concepts[0].items[0]);
    
    const [aspectRatio, setAspectRatio] = useState(savedState?.aspectRatio || "9:16");
    const [frameCount, setFrameCount] = useState(savedState?.frameCount || 5);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    // UI Language for Camera Movement
    const [cameraLang, setCameraLang] = useState<'id' | 'en'>(savedState?.cameraLang || 'id');
    
    // AI Recommendations
    const [recommendedIds, setRecommendedIds] = useState<string[]>(savedState?.recommendedIds || []);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    // Visual Storyboard Results
    const [visualStoryboard, setVisualStoryboard] = useState<any[]>(savedState?.visualStoryboard || []); 
    const [editableScript, setEditableScript] = useState(savedState?.editableScript || "");
    
    // Audio Voiceover State
    const [voiceGender, setVoiceGender] = useState(savedState?.voiceGender || 'female');
    const [voiceStyle, setVoiceStyle] = useState(savedState?.voiceStyle || 'friendly');
    const [audioData, setAudioData] = useState<string | null>(savedState?.audioData || null);
    const [isAudioGenerating, setIsAudioGenerating] = useState(false);
    const [isAudioPlaying, setIsAudioPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(savedState?.isMuted || false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [playbackRate, setPlaybackRate] = useState(savedState?.playbackRate || 1.0);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Modals
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);
    const [previewScene, setPreviewScene] = useState<number | null>(null); 
    const [zoomLevel, setZoomLevel] = useState(1);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => { 
        onSaveState && onSaveState({ 
            productFile, extraProductFiles, productName, productDesc, problemDesc, additionalInstruction, isModelMode, modelFile, 
            selectedConcept, aspectRatio, frameCount, visualStoryboard, editableScript,
            voiceGender, voiceStyle, audioData, gridCols, loading, recommendedIds, isMuted, cameraLang, playbackRate
        }); 
    }, [productFile, extraProductFiles, productName, productDesc, problemDesc, additionalInstruction, isModelMode, modelFile, selectedConcept, aspectRatio, frameCount, visualStoryboard, editableScript, voiceGender, voiceStyle, audioData, gridCols, loading, recommendedIds, isMuted, cameraLang, playbackRate, onSaveState]);

    useEffect(() => {
        if (productFile && recommendedIds.length === 0 && !isAnalyzing && visualStoryboard.length === 0) {
            handleAnalyzeProduct();
        }
    }, [productFile]);

    const generateSingleImage = async (prompt: string, includeProductRef: boolean = true) => {
        const imgParts: any[] = [{ text: prompt }];
        if (includeProductRef && productFile) {
            const cropped = await cropImageBase64(productFile.base64, productFile.type, aspectRatio);
            imgParts.push({ inlineData: { mimeType: productFile.type, data: cropped } });
        }
        extraProductFiles.forEach(file => {
            if (file) imgParts.push({ inlineData: { mimeType: file.type, data: file.base64 } });
        });
        if (isModelMode && modelFile) {
            const croppedModel = await cropImageBase64(modelFile.base64, modelFile.type, aspectRatio);
            imgParts.push({ inlineData: { mimeType: modelFile.type, data: croppedModel } });
        }
        const imgRes = await fetchGemini("gemini-2.5-flash-image", { 
            contents: [{ parts: imgParts }], 
            generationConfig: { imageConfig: { aspectRatio: aspectRatio } }
        }, 1, abortControllerRef.current?.signal);
        return imgRes?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
            onSaveState({ loading: false });
            showToast("Proses dibatalkan.", false);
        }
    };

    const handleRegenerateScene = async (index: number) => {
        const scene = visualStoryboard[index];
        if (!scene) return;
        const updated = [...visualStoryboard];
        updated[index].isLoading = true;
        setVisualStoryboard(updated);
        try {
            let cleanStyleLabel = selectedConcept.label.replace("Panduan Gaya", "").trim();
            let imagePrompt = `Variation Cinematic Frame. ${scene.prompt}. Style: ${cleanStyleLabel}. 8k photorealistic. No text in image. User Request: ${additionalInstruction}`;
            const imgData = await generateSingleImage(imagePrompt, scene.include_product);
            if (imgData) {
                updated[index].image = imgData;
                showToast(`Scene ${index + 1} diperbarui!`, false);
            }
        } catch (e: any) {
            showToast("Gagal buat ulang: " + e.message, true);
        } finally {
            updated[index].isLoading = false;
            setVisualStoryboard([...updated]);
        }
    };

    const handleGenerateAudio = async () => {
        const fullScript = editableScript || visualStoryboard.map((s: any) => s.audio).join(". ");
        if (!fullScript) return showToast("Tidak ada naskah.", true);
        setIsAudioGenerating(true);
        setAudioData(null);
        const targetDuration = visualStoryboard.length * 4;
        try {
            const genderVoices = VOICES.filter(v => v.gender === voiceGender);
            const selectedVoiceName = genderVoices[0]?.id || "Aoede"; 
            const styleObj = VOICE_STYLES.find(s => s.id === voiceStyle);
            const styleInstruction = styleObj ? styleObj.instruction : "";

            const prompt = `MANDATORY TIMING: Total duration MUST be EXACTLY ${targetDuration} seconds.
             Content: ${fullScript}
             Style: ${styleInstruction}
             Pacing: Adjust speed to hit exactly ${targetDuration} seconds. Respond with ONLY audio.`;

            const res = await fetchGemini("gemini-2.5-flash-preview-tts", {
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    responseModalities: ["AUDIO"],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedVoiceName } } }
                }
            });
            const base64Audio = res?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
                const wavBlob = pcmToWav(base64Audio);
                const wavBase64 = await blobToBase64(wavBlob);
                setAudioData(wavBase64);
            }
        } catch (e: any) {
            showToast(e.message, true);
        } finally {
            setIsAudioGenerating(false);
        }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const prompt = `Edit this video frame: ${instruction}. Keep context consistent. High quality. No text unless requested.`;
            const parts: any[] = [{ text: prompt }, { inlineData: { mimeType: 'image/png', data: visualStoryboard[editingIndex].image } }];
            const imgRes = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }] });
            const imgData = imgRes?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) {
                const updated = [...visualStoryboard];
                updated[editingIndex].image = imgData;
                setVisualStoryboard(updated);
                showToast("Edit berhasil!", false);
                setEditingIndex(null);
            }
        } catch(e:any) {
            showToast(e.message, true);
        } finally {
            setIsEditingProcessing(false);
        }
    };

    const handleAnalyzeProduct = async () => {
        if (!productFile) return;
        setIsAnalyzing(true);
        try {
            const prompt = `Analisa gambar produk ini dan berikan output JSON:
            1. nama_produk: tebakan nama brand/produk.
            2. fitur_utama: deskripsi fitur dan manfaat (singkat).
            3. masalah_konsumen: identifikasi masalah utama atau pain point konsumen yang diselesaikan oleh produk ini (singkat).
            4. rekomendasi_ids: pilih 3 ID konsep paling cocok dari kategori 'Product Only' dan 3 ID konsep dari kategori 'Product + Model' dari daftar ID standar.
            Format JSON: { "nama_produk": "", "fitur_utama": "", "masalah_konsumen": "", "rekomendasi_ids": [] }`;
            
            const res = await fetchGemini("gemini-3-flash-preview", { 
                contents: [{ parts: [{ inlineData: { mimeType: productFile.type, data: productFile.base64 } }, { text: prompt }]}],
                generationConfig: { responseMimeType: "application/json" }
            });

            const textResponse = res?.text;
            if (textResponse) {
                const parsed = JSON.parse(textResponse.replace(/```json|```/g, '').trim());
                if (parsed.nama_produk) setProductName(parsed.nama_produk);
                if (parsed.fitur_utama) setProductDesc(parsed.fitur_utama);
                if (parsed.masalah_konsumen) setProblemDesc(parsed.masalah_konsumen);
                if (parsed.rekomendasi_ids) setRecommendedIds(parsed.rekomendasi_ids);
                showToast("AI telah merekomendasikan konsep terbaik!", false);
            }
        } catch(e: any) { console.error(e); } finally { setIsAnalyzing(false); }
    };

    const handleGenerate = async () => {
        if (!productFile) return showToast("Upload foto produk wajib", true);
        if (!productName) return showToast("Isi nama produk", true);
        onSaveState({ loading: true, visualStoryboard: [] });
        setVisualStoryboard([]);
        setAudioData(null); 
        abortControllerRef.current = new AbortController();
        try {
            const prompt = `Buatlah Rencana Video Storyboard detail untuk produk: "${productName}".
            Deskripsi: ${productDesc}
            Masalah: ${problemDesc}
            Konsep: ${selectedConcept.label}
            JUMLAH SCENE: HARUS TEPAT ${frameCount} SCENE.

            Format JSON Array berisi TEPAT ${frameCount} objek scene:
            - scene_number (integer)
            - visual_prompt (deskripsi visual frame AWAL. Bahasa Inggris)
            - include_product (boolean)
            - camera_movement_id (Deskripsi pergerakan kamera (Pan/Tilt/Zoom) DAN pergerakan objek/produk/model di dalam frame secara teknis. Detail (10-15 kata) dalam Bahasa Indonesia)
            - camera_movement_en (Technical camera movement (Pan/Tilt/Zoom) AND object/model movement description in detail (10-15 words) in English)
            - text_overlay (teks singkat bahasa Indonesia)
            - audio_script (naskah voiceover bahasa Indonesia durasi 4 detik)`;
            
            const parts: any[] = [{ text: prompt }, { inlineData: { mimeType: productFile.type, data: productFile.base64 } }];
            extraProductFiles.forEach(file => { if (file) parts.push({ inlineData: { mimeType: file.type, data: file.base64 } }); });
            
            const textRes = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } }, 3, abortControllerRef.current.signal);
            const jsonStr = textRes?.text;
            if (!jsonStr) throw new Error("Gagal membuat naskah.");
            let scenes = JSON.parse(jsonStr.replace(/```json|```/g, '').trim());
            
            if (Array.isArray(scenes) && scenes.length !== frameCount) {
                scenes = scenes.slice(0, frameCount);
            }

            const initialStoryboard = scenes.map((s: any) => ({ 
                scene: s.scene_number, 
                image: null, 
                isLoading: true, 
                prompt: s.visual_prompt, 
                include_product: s.include_product, 
                text: s.text_overlay, 
                camera_id: s.camera_movement_id,
                camera_en: s.camera_movement_en, 
                audio: s.audio_script 
            }));
            
            setVisualStoryboard(initialStoryboard);
            const fullInitialScript = initialStoryboard.map((s: any, i: number) => `[Scene ${i+1}] ${s.audio}`).join('\n\n');
            setEditableScript(fullInitialScript);
            onSaveState({ visualStoryboard: initialStoryboard, loading: true, editableScript: fullInitialScript });

            const updatedStoryboard = [...initialStoryboard];
            for (let i = 0; i < updatedStoryboard.length; i++) {
                if (abortControllerRef.current?.signal.aborted) break;
                const scene = updatedStoryboard[i];
                let cleanStyleLabel = selectedConcept.label.replace("Panduan Gaya", "").trim();
                let imagePrompt = `Cinematic Still Frame. ${scene.prompt}. Style: ${cleanStyleLabel}. 8k, photorealistic. No text labels in image.`;
                try {
                    const imgData = await generateSingleImage(imagePrompt, scene.include_product);
                    if (imgData) { 
                        updatedStoryboard[i].image = imgData; 
                        updatedStoryboard[i].isLoading = false; 
                        setVisualStoryboard([...updatedStoryboard]); 
                    }
                } catch (imgErr) { 
                    updatedStoryboard[i].isLoading = false; 
                    setVisualStoryboard([...updatedStoryboard]); 
                }
                await new Promise(r => setTimeout(r, 600));
            }
            onSaveState({ loading: false, visualStoryboard: updatedStoryboard });
            triggerMobileFullscreen();
        } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); onSaveState({ loading: false }); } finally { abortControllerRef.current = null; }
    };

    const handleDownload = (base64: string, index: number) => {
        const a = document.createElement('a'); a.href = `data:image/png;base64,${base64}`; a.download = `scene_${index + 1}.png`; a.click();
    };

    const handleTransferToHashtags = () => {
        if (visualStoryboard.length === 0) { showToast("Belum ada data storyboard.", true); return; }
        const fullContext = `Produk: ${productName}\nNaskah Video:\n${visualStoryboard.map((s, i) => `Scene ${i+1}: ${s.audio}`).join("\n")}`;
        onSaveState({ ...savedState, transferData: fullContext, transferTs: Date.now() }); onNavigate('hashtags');
    };

    const handlePlayAudio = () => { 
        if (audioRef.current) { 
            if (isAudioPlaying) { audioRef.current.pause(); setIsAudioPlaying(false); } 
            else { 
                audioRef.current.playbackRate = playbackRate;
                audioRef.current.play(); 
                setIsAudioPlaying(true); 
            } 
        } 
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const time = parseFloat(e.target.value);
        if (audioRef.current) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const togglePlaybackRate = () => {
        const rates = [1.0, 1.2, 1.5, 2.0];
        const nextIdx = (rates.indexOf(playbackRate) + 1) % rates.length;
        const nextRate = rates[nextIdx];
        setPlaybackRate(nextRate);
        if (audioRef.current) audioRef.current.playbackRate = nextRate;
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    const handleExtraFileSelect = async (index: number, f: any) => {
        const data = f.base64 ? f : await fileToBase64(f);
        const newExtras = [...extraProductFiles]; newExtras[index] = data; setExtraProductFiles(newExtras);
    };

    const handleCopyCamera = (scene: any) => {
        const text = cameraLang === 'id' ? scene.camera_id : scene.camera_en;
        navigator.clipboard.writeText(text).then(() => showToast("Gerakan kamera disalin!", false));
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800 text-gray-100" : "bg-white border-gray-100 text-gray-900";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
            <div className="lg:col-span-4 space-y-5 flex flex-col h-fit">
                {/* Image Assets */}
                <div className="space-y-4">
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider opacity-70">Foto Produk (Utama)</label>
                        <DragDropUpload onFileSelect={(f: any) => f.base64 ? setProductFile(f) : fileToBase64(f).then(setProductFile)} className={`h-40 border-2 border-dashed rounded-xl flex items-center justify-center transition-all ${isDarkMode?'border-zinc-700 bg-black/20':'border-gray-200 bg-gray-50'} hover:border-emerald-500/50`}>
                            {productFile ? ( <div className="relative w-full h-full group"> <PreviewWithSave file={productFile} onSave={showToast}> <img src={`data:${productFile.type};base64,${productFile.base64}`} className="h-full w-full object-contain p-2"/> {isAnalyzing && <AiScannerOverlay />} <button onClick={(e) => {e.stopPropagation(); setProductFile(null); setRecommendedIds([]);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-md z-30"><Trash2 size={12}/></button> </PreviewWithSave> </div> ) : ( <div className="flex flex-col items-center justify-center gap-2 opacity-60"> <Upload size={24} /> <span className="text-xs font-bold uppercase tracking-widest">Pilih Foto Utama</span> </div> )}
                        </DragDropUpload>
                    </div>
                    <div className="space-y-2">
                        <div className="flex items-center justify-between px-1"> <label className="text-[10px] font-bold uppercase tracking-widest opacity-40">Detail Tambahan (Max 5 Total)</label> {extraProductFiles.length < 4 && ( <button onClick={() => setExtraProductFiles([...extraProductFiles, null])} className="p-1 rounded-lg bg-emerald-600/10 text-emerald-600"><Plus size={14}/></button> )} </div>
                        <div className="flex flex-wrap gap-2"> {extraProductFiles.map((file, idx) => ( <div key={idx} className="relative w-16 h-16 group"> <DragDropUpload onFileSelect={(f: any) => handleExtraFileSelect(idx, f)} className={`w-full h-full border-2 border-dashed rounded-xl flex items-center justify-center transition-all ${isDarkMode?'border-zinc-700 bg-black/20':'border-gray-200 bg-gray-50'} hover:border-emerald-500/50`}> {file ? ( <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-cover" /> ) : ( <div className="opacity-30"><ImageIcon size={14} /></div> )} </DragDropUpload> {file && ( <button onClick={() => setExtraProductFiles(extraProductFiles.filter((_, i) => i !== idx))} className="absolute -top-1 -right-1 p-0.5 bg-red-500 text-white rounded-md opacity-0 group-hover:opacity-100 transition-opacity z-10"><X size={10}/></button> )} </div> ))} </div>
                    </div>
                </div>

                {/* Separated Info Panels */}
                <div className={`p-4 rounded-xl border ${containerClass} space-y-4`}>
                    <div className="flex items-end gap-2">
                        <div className="flex-1"> 
                            <label className="text-[10px] font-bold uppercase tracking-wider opacity-70 block mb-1">Nama Produk</label> 
                            <input value={productName} onChange={e => setProductName(e.target.value)} placeholder="Nama brand..." className={`w-full p-3 rounded-xl text-xs border outline-none ${inputClass}`} /> 
                        </div>
                    </div>
                    <div> 
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-70 block mb-1">Deskripsi Produk</label> 
                        <AutoResizeTextArea value={productDesc} onChange={(e: any) => setProductDesc(e.target.value)} placeholder="Apa keunggulan produk ini?..." className={`w-full p-4 rounded-2xl text-xs min-h-[64px] resize-none border outline-none ${inputClass}`} /> 
                    </div>
                    <div> 
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-70 block mb-1">Masalah Konsumen</label> 
                        <AutoResizeTextArea value={problemDesc} onChange={(e: any) => setProblemDesc(e.target.value)} placeholder="Masalah apa yang diselesaikan?..." className={`w-full p-4 rounded-2xl text-xs min-h-[64px] resize-none border outline-none ${inputClass}`} /> 
                    </div>
                </div>

                {/* Model Toggle */}
                <button onClick={() => setIsModelMode(!isModelMode)} className={`w-full p-2.5 rounded-xl border flex items-center justify-between transition-all ${isModelMode ? 'bg-emerald-600/15 border-emerald-600 text-emerald-600' : `bg-transparent ${isDarkMode ? 'border-zinc-700 text-gray-500' : 'border-gray-200 text-gray-600'}`}`}>
                    <div className="flex items-center gap-2 pl-1"> <span className="text-sm font-bold">Gunakan Model Manusia</span> <Users size={16}/> </div>
                    <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${isModelMode ? 'bg-emerald-600 border-emerald-600' : 'border-gray-400'}`}> {isModelMode && <Check size={12} className="text-white"/>} </div>
                </button>
                {isModelMode && ( <div className={`p-4 rounded-xl border border-dashed animate-in fade-in ${isDarkMode ? 'border-zinc-700 bg-black/20' : 'border-gray-300 bg-gray-50'}`}> <DragDropUpload onFileSelect={(f: any) => f.base64 ? setModelFile(f) : fileToBase64(f).then(setModelFile)} className={`h-32 border-2 border-dashed rounded-2xl flex flex-col items-center justify-center overflow-hidden`}> {modelFile ? ( <PreviewWithSave file={modelFile} onSave={showToast}> <img src={`data:${modelFile.type};base64,${modelFile.base64}`} className="h-full object-contain p-2 mx-auto"/> <button onClick={(e) => {e.stopPropagation(); setModelFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg"><Trash2 size={12}/></button> </PreviewWithSave> ) : ( <div className="flex flex-col items-center justify-center gap-1 opacity-40"> <User size={24} /> <p className="text-[10px] font-bold uppercase tracking-widest">Model Ref</p> </div> )} </DragDropUpload> </div> )}

                <div className="space-y-3">
                    <label className="text-xs font-bold uppercase tracking-wider opacity-70 block">Pilih Konsep Video</label>
                    <div className="grid grid-cols-2 gap-2"> {concepts.flatMap(c => c.items).map((item: any) => { const isSelected = selectedConcept.id === item.id; const isRecommended = recommendedIds.includes(item.id); let btnClass = `relative p-2.5 rounded-lg border flex items-center justify-center gap-2 text-center transition-all active:scale-95 `; if (isSelected) btnClass += 'bg-emerald-600 text-white border-emerald-600 shadow-lg'; else if (isRecommended) btnClass += 'border-emerald-600/50 border-2 bg-emerald-600/10 text-emerald-600'; else btnClass += isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-300' : 'bg-white border-gray-200 text-gray-600'; return ( <button key={item.id} onClick={() => setSelectedConcept(item)} className={btnClass}> <div className="text-[10px] font-bold leading-tight">{item.label}</div> {isRecommended && !isSelected && <div className="absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse shadow-[0_0_8px_#10b981]"></div>} </button> ); })} </div>
                </div>

                <div className="space-y-4 pt-2 border-t border-zinc-800">
                    <RatioSelector ratio={aspectRatio} onChange={setAspectRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['9:16', '16:9', '1:1']} />
                    <CountSlider count={frameCount} onChange={setFrameCount} isDarkMode={isDarkMode} themeColor="emerald" min={3} max={10} label="Jumlah Scene" />
                    <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95`}> <span className="text-sm tracking-wide uppercase">{loading ? 'Memproses...' : 'Buat Storyboard'}</span> <Wand2 size={18}/> </button>
                    {loading && <button onClick={handleCancel} className="w-full py-3 bg-red-600/10 text-red-600 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">Batalkan <XCircle size={14}/></button>}
                </div>
            </div>

            <div className={`lg:col-span-8 flex flex-col gap-6 pb-20`}>
                <div className={`rounded-[2.5rem] border flex flex-col ${containerClass} min-h-[500px]`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'} flex items-center justify-between px-6`}>
                        <div className="flex items-center gap-4"> 
                            <Film size={16} className="text-emerald-600"/> 
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}> 
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`}> {n} </button> ))} 
                                <LayoutGrid size={12} className="mx-1 opacity-40" /> 
                            </div> 
                        </div>
                        <div className="flex gap-2"> 
                            <button onClick={() => { if(visualStoryboard.length > 0) { const text = visualStoryboard.map((s,i) => `Scene ${i+1}: ${cameraLang === 'id' ? s.camera_id : s.camera_en}`).join('\n\n'); const blob = new Blob([text], {type:'text/plain'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'camera_movements.txt'; a.click(); }}} className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-[10px] font-bold ${isDarkMode ? 'border-zinc-700 bg-zinc-800 text-gray-200 hover:bg-zinc-700' : 'border-gray-200 text-gray-600'}`}>Unduh Gerakan Kamera <FileText size={12}/></button> 
                            <button onClick={() => { visualStoryboard.forEach((s, i) => { if(s.image) handleDownload(s.image, i); }) }} className={`flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 shadow-lg`}>Unduh Semua Gambar <Archive size={12}/></button> 
                        </div>
                    </div>

                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-black/5"> 
                        {visualStoryboard.length === 0 ? ( 
                            <div className="flex flex-col items-center justify-center space-y-6 py-20 opacity-25"> <Film size={48} className="text-emerald-600" /> <p className="text-base font-bold uppercase tracking-widest">Storyboard Visual</p> </div> 
                        ) : (
                            <div className={`grid gap-4 ${gridCols === 1 ? 'grid-cols-1' : gridCols === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}`}>
                                {visualStoryboard.map((scene: any, idx: number) => (
                                    <div key={idx} className={`relative group rounded-[1.5rem] overflow-hidden border flex flex-col ${isDarkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-gray-200'} transition-all hover:shadow-xl`}>
                                        <div className="absolute top-2 left-2 z-10 flex gap-1">
                                            <span className="bg-black/60 text-white text-[10px] font-bold px-2 py-1 rounded">Scene {scene.scene}</span>
                                        </div>
                                        <div className={`relative w-full ${getAspectRatioClass(aspectRatio)} bg-black/20 flex items-center justify-center overflow-hidden`}>
                                            {scene.isLoading ? (
                                                <GenerationLoader ratio={aspectRatio} />
                                            ) : scene.image ? (
                                                <img src={`data:image/png;base64,${scene.image}`} className="w-full h-full object-contain transition-transform duration-700"/>
                                            ) : null}

                                            {/* Action Buttons: Visible only on Hover at bottom of frame */}
                                            {!scene.isLoading && scene.image && (
                                                <div className="absolute inset-x-0 bottom-0 py-4 flex items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all transform translate-y-4 group-hover:translate-y-0 z-10 bg-gradient-to-t from-black/80 to-transparent">
                                                    <button onClick={() => setPreviewScene(idx)} className="p-2.5 bg-black/70 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all active:scale-90" title="Preview"><Eye size={16}/></button>
                                                    <button onClick={() => handleDownload(scene.image, idx)} className="p-2.5 bg-black/70 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all active:scale-90" title="Download"><Download size={16}/></button>
                                                    <button onClick={() => setEditingIndex(idx)} className="p-2.5 bg-black/70 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all active:scale-90" title="Edit AI"><Pencil size={16}/></button>
                                                    <button onClick={() => handleRegenerateScene(idx)} className="p-2.5 bg-black/70 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all active:scale-90" title="Ulang"><RefreshCw size={16}/></button>
                                                </div>
                                            )}
                                        </div>
                                        
                                        <div className="p-4 bg-black/40 backdrop-blur-sm border-t border-white/10 text-white flex flex-col gap-2">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-1.5">
                                                    <Video size={12} className="text-emerald-500" />
                                                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500">Camera Movement</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <div className="flex p-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                                                        <button onClick={() => setCameraLang('id')} className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${cameraLang === 'id' ? 'bg-emerald-600 text-white' : 'text-zinc-50'}`}>ID</button>
                                                        <button onClick={() => setCameraLang('en')} className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase transition-all ${cameraLang === 'en' ? 'bg-emerald-600 text-white' : 'text-zinc-50'}`}>EN</button>
                                                    </div>
                                                    <button onClick={() => handleCopyCamera(scene)} className="p-1.5 bg-zinc-900 hover:bg-emerald-600 border border-zinc-800 rounded-md transition-all text-white/60 hover:text-white" title="Copy Text">
                                                        <Copy size={10} />
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-[10px] leading-relaxed opacity-90 italic">
                                                {cameraLang === 'id' ? scene.camera_id : scene.camera_en}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )} 
                    </div>
                </div>

                {/* SCRIPT SECTION (Now above Player) */}
                <div className="flex flex-col gap-4">
                    <div className={`rounded-xl border ${containerClass} overflow-hidden shadow-sm`}>
                        <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-100 bg-gray-50/50'} flex items-center justify-between px-6`}> 
                            <h3 className="text-sm font-bold uppercase tracking-wider">Naskah Video</h3> 
                            <span className="text-[10px] opacity-60 bg-emerald-600/10 text-emerald-600 px-2 py-1 rounded font-bold uppercase">4 Detik / Scene</span> 
                        </div>
                        <div className="p-6"> 
                            <AutoResizeTextArea value={editableScript} onChange={(e: any) => setEditableScript(e.target.value)} placeholder="Naskah voiceover..." className={`w-full font-mono text-xs leading-relaxed outline-none resize-none bg-transparent min-h-[120px] ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`} /> 
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex p-1 rounded-lg border bg-zinc-900 border-zinc-800"> 
                            {['male', 'female'].map(g => ( 
                                <button key={g} onClick={() => setVoiceGender(g)} className={`flex-1 py-1.5 rounded-md text-[10px] font-bold capitalize transition-all ${voiceGender === g ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-300'}`}>
                                    {g === 'male' ? 'Pria' : 'Wanita'}
                                </button> 
                            ))} 
                        </div>
                        <button onClick={handleGenerateAudio} disabled={isAudioGenerating || visualStoryboard.length === 0} className={`w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 uppercase tracking-wider text-xs`}> 
                            <span>{isAudioGenerating ? 'Memproses...' : 'Buat Voiceover'}</span> 
                            {isAudioGenerating ? <Loader2 size={16} className="animate-spin" /> : <Mic size={16}/>} 
                        </button>
                    </div>
                </div>

                {/* AUDIO PLAYER SECTION (Now below Script) */}
                <div className={`rounded-xl border bg-[#0a0a0c] border-zinc-800 overflow-hidden shadow-2xl flex flex-col`}>
                    {/* Top half: Waveform Visualizer */}
                    <div className="relative h-40 flex items-center justify-center overflow-hidden bg-black/30">
                        <div className="absolute inset-0 opacity-100 pointer-events-none">
                            <AudioVisualizer isPlaying={isAudioPlaying} isGenerating={isAudioGenerating} audioRef={audioRef} />
                        </div>
                    </div>

                    {/* Middle part: Seek Bar */}
                    <div className="px-6 py-2">
                        {audioData && (
                            <input 
                                type="range" 
                                min="0" 
                                max={duration || 0} 
                                step="0.01" 
                                value={currentTime} 
                                onChange={handleSeek}
                                className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-500 hover:h-1.5 transition-all"
                            />
                        )}
                    </div>

                    {/* Bottom row: Controls */}
                    <div className="p-6 flex items-center justify-between bg-black/40">
                        <div className="flex items-center gap-4">
                            {/* Play/Pause Button */}
                            <button 
                                onClick={handlePlayAudio} 
                                disabled={!audioData || isAudioGenerating}
                                className={`w-12 h-12 rounded-full flex items-center justify-center bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 active:scale-95 transition-all disabled:opacity-30`}
                            >
                                {isAudioPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-1"/>}
                            </button>

                            {/* Status and Time info */}
                            <div className="flex flex-col">
                                <span className={`text-[10px] font-black uppercase tracking-widest ${audioData ? 'text-emerald-500' : 'text-zinc-600'}`}>
                                    {isAudioGenerating ? 'SEDANG MEMPROSES' : audioData ? (isAudioPlaying ? 'SEDANG DIPUTAR' : 'SIAP DIPUTAR') : 'MENUNGGU NASKAH'}
                                </span>
                                <span className="text-[10px] font-mono text-zinc-400">
                                    {formatTime(currentTime)} / {formatTime(duration)}
                                </span>
                            </div>
                        </div>

                        {/* Right side controls: Speed, Volume, Download */}
                        <div className="flex items-center gap-6">
                            <div className="flex flex-col items-end gap-1">
                                <span className="text-[8px] font-black uppercase tracking-tighter opacity-40 flex items-center gap-1">
                                    <FastForward size={8}/> KECEPATAN HASIL
                                </span>
                                <button 
                                    onClick={togglePlaybackRate}
                                    className="px-3 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-emerald-500 text-[10px] font-black"
                                >
                                    {playbackRate.toFixed(1)}x
                                </button>
                            </div>

                            <button onClick={() => setIsMuted(!isMuted)} className={`text-zinc-400 hover:text-emerald-500 transition-colors`}>
                                {isMuted ? <VolumeX size={18}/> : <Volume2 size={18}/>}
                            </button>

                            <a 
                                href={audioData ? `data:audio/wav;base64,${audioData}` : '#'} 
                                download="voiceover_kreativai.wav" 
                                className={`p-2.5 rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white hover:border-emerald-500/40 transition-all ${!audioData && 'opacity-20 pointer-events-none'}`}
                            >
                                <Download size={20}/>
                            </a>
                        </div>
                    </div>

                    {/* Hidden Audio Element */}
                    {audioData && (
                        <audio 
                            ref={audioRef} 
                            src={`data:audio/wav;base64,${audioData}`} 
                            onEnded={() => setIsAudioPlaying(false)} 
                            onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
                            className="hidden" 
                        />
                    )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <button onClick={handleTransferToHashtags} disabled={visualStoryboard.length === 0} className="py-4 bg-zinc-800 border border-zinc-700 hover:bg-emerald-600 hover:border-emerald-600 text-white rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-xl"> 
                        <MessageSquarePlus size={18} /> <span>Buat Caption & Hashtag</span> 
                    </button>
                    <button onClick={() => onNavigate('create-video')} disabled={visualStoryboard.length === 0} className="py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-xl"> 
                        <Video size={18} /> <span>Buat Video AI</span> 
                    </button>
                </div>
            </div>
            
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? visualStoryboard[editingIndex]?.image : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
            
            {previewScene !== null && visualStoryboard[previewScene] && (
                <div className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center animate-in fade-in" onClick={() => setPreviewScene(null)}>
                    <div className="relative inline-flex items-center justify-center max-w-[95vw] max-h-[95vh]" onClick={e => e.stopPropagation()}>
                        <img src={`data:image/png;base64,${visualStoryboard[previewScene].image}`} className="max-w-full max-h-full object-contain shadow-2xl rounded-lg select-none bg-black" style={{ transform: `scale(${zoomLevel})` }} />
                        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
                            <div className="flex justify-between items-start pointer-events-auto">
                                <span className="bg-black/60 backdrop-blur text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/10 shadow-lg">Scene {previewScene + 1}</span>
                                <div className="flex gap-2">
                                    <button onClick={() => setZoomLevel(prev => Math.min(prev + 0.5, 3))} className="p-2 bg-black/60 backdrop-blur rounded-full text-white hover:bg-white hover:text-black transition-colors border border-white/10 shadow-lg"><ZoomIn size={18}/></button>
                                    <button onClick={() => setZoomLevel(prev => Math.max(prev - 0.5, 1))} className="p-2 bg-black/60 backdrop-blur rounded-full text-white hover:bg-white hover:text-black transition-colors border border-white/10 shadow-lg"><ZoomOut size={18}/></button>
                                    <button onClick={() => setPreviewScene(null)} className="p-2 bg-black/60 backdrop-blur rounded-full text-white hover:bg-white hover:text-black transition-colors border border-white/10 shadow-lg"><X size={20}/></button>
                                </div>
                            </div>
                            <div className="absolute top-1/2 left-4 right-4 -translate-y-1/2 flex justify-between w-auto pointer-events-none">
                                <button onClick={(e) => {e.stopPropagation(); setPreviewScene((previewScene - 1 + visualStoryboard.length) % visualStoryboard.length); setZoomLevel(1);}} className="pointer-events-auto p-3 bg-black/60 hover:bg-white text-white hover:text-black rounded-full backdrop-blur border border-white/10 transition-all shadow-lg hover:scale-110 active:scale-95 group"><ChevronLeft size={24} className="group-hover:-translate-x-0.5 transition-transform"/></button>
                                <button onClick={(e) => {e.stopPropagation(); setPreviewScene((previewScene + 1) % visualStoryboard.length); setZoomLevel(1);}} className="pointer-events-auto p-3 bg-black/60 hover:bg-white text-white hover:text-black rounded-full backdrop-blur border border-white/10 transition-all shadow-lg hover:scale-110 active:scale-95 group"><ChevronRight size={24} className="group-hover:translate-x-0.5 transition-transform"/></button>
                            </div>
                            <div className="pointer-events-auto flex justify-center">
                                <div className="bg-black/70 backdrop-blur-md p-4 rounded-xl border border-white/10 text-white max-w-md w-full shadow-xl">
                                    <div className="text-[10px] font-bold text-emerald-400 mb-1 flex items-center gap-2 tracking-wider uppercase">Gerakan Kamera <Video size={12}/></div>
                                    <p className="text-xs leading-relaxed opacity-90 line-clamp-3">{cameraLang === 'id' ? visualStoryboard[previewScene].camera_id : visualStoryboard[previewScene].camera_en}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};