import React, { useState, useEffect, useRef } from 'react';
// Added missing Trash2 import
import { Bot, Crown, Palette, LayoutGrid, Archive, Camera, Loader2, Sparkles, X, XCircle, ChevronDown, Type, Image as ImageIconLucide, Ghost, UploadCloud, Shapes, Trash2, Zap } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal, AiScannerOverlay } from '../components/UI';

const MASCOT_TYPES = ["Robot", "Hewan", "Manusia", "Monster", "Alien", "Benda Mati", "Makanan", "Tanaman", "Makhluk Mitos", "Abstrak"];
const MASCOT_STYLES = ["3D Pixar Style", "Flat Design", "Anime/Manga", "Kartun Retro", "Sketsa Tangan", "Low Poly 3D", "Gradient Vector", "Line Art", "Voxel Art", "Realistic CGI"];
const PERSONALITIES = ["Ramah & Lucu", "Pemberani", "Pintar & Geeky", "Keren & Edgy", "Lucu & Konyol", "Profesional", "Santai", "Energik", "Misterius", "Pemarah"];
const POSES = ["Percaya Diri", "Melambai", "Aksi/Lari", "Berpikir", "Melompat", "Menunjuk", "Santai", "Terbang", "Pegang Papan", "Jempol"];

export const MascotGenTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [formData, setFormData] = useState({
        name: savedState?.formData?.name || '',
        description: savedState?.formData?.description || '',
        type: savedState?.formData?.type || MASCOT_TYPES[0],
        style: savedState?.formData?.style || MASCOT_STYLES[0],
        personality: savedState?.formData?.personality || PERSONALITIES[0],
        pose: savedState?.formData?.pose || POSES[0],
        bgMode: savedState?.formData?.bgMode || 'solid',
    });

    const [refFile, setRefFile] = useState<any>(savedState?.refFile || null);
    const [bgFile, setBgFile] = useState<any>(savedState?.bgFile || null);
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    useEffect(() => {
        onSaveState && onSaveState({ formData, refFile, bgFile, ratio, count, gridCols, loading, results });
    }, [formData, refFile, bgFile, ratio, count, gridCols, loading, results]);

    const handleInputChange = (e: any) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleAutoGenerateInfo = async () => {
        setIsAnalyzing(true);
        try {
            const prompt = `Suggest a unique and professional mascot character concept. 
            ${refFile ? "Analyze the uploaded reference shape and suggest a character that fits that silhouette." : "Brainstorm a completely new creative mascot."}
            Provide:
            1. name (Nama Maskot)
            2. description (Deskripsi singkat & unik dalam Bahasa Indonesia)
            3. type (MUST BE one of: ${MASCOT_TYPES.join(", ")})
            4. style (MUST BE one of: ${MASCOT_STYLES.join(", ")})
            5. personality (MUST BE one of: ${PERSONALITIES.join(", ")})
            6. pose (MUST BE one of: ${POSES.join(", ")})
            
            Return in strict JSON format: {"name": "...", "description": "...", "type": "...", "style": "...", "personality": "...", "pose": "..."}`;

            const parts: any[] = [{ text: prompt }];
            if (refFile) {
                parts.push({ inlineData: { mimeType: refFile.type, data: refFile.base64 } });
            }

            const res = await fetchGemini("gemini-3-flash-preview", {
                contents: [{ parts }],
                generationConfig: { responseMimeType: "application/json" }
            });

            const textResponse = res?.text;
            if (textResponse) {
                const parsed = JSON.parse(textResponse.replace(/```json|```/g, '').trim());
                setFormData(prev => ({
                    ...prev,
                    name: parsed.name || prev.name,
                    description: parsed.description || prev.description,
                    type: MASCOT_TYPES.includes(parsed.type) ? parsed.type : prev.type,
                    style: MASCOT_STYLES.includes(parsed.style) ? parsed.style : prev.style,
                    personality: PERSONALITIES.includes(parsed.personality) ? parsed.personality : prev.personality,
                    pose: POSES.includes(parsed.pose) ? parsed.pose : prev.pose,
                }));
                showToast("AI telah merancang maskot untuk Anda!", false);
            }
        } catch (e: any) {
            showToast("Gagal merekomendasikan maskot.", true);
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleGenerate = async () => {
        if (!formData.name || !formData.description) return showToast("Isi Nama dan Deskripsi maskot!", true);
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            let prompt = `Create a high-quality professional mascot character named "${formData.name}". Type: ${formData.type}. Style: ${formData.style}. Personality: ${formData.personality}. Pose: ${formData.pose}. Description: ${formData.description}.`;
            
            if (refFile) {
                prompt += ` CRITICAL: Use the physical form, shape, and structure of the mascot shown in the provided reference image. Maintain its distinct silhouette and characteristics while applying the requested style and identity.`;
            }

            if (formData.bgMode === 'solid') prompt += ` Background: Clean Solid White.`;
            else if (formData.bgMode === 'gradient') prompt += ` Background: Soft Gradient.`;
            else if (formData.bgMode === 'custom' && bgFile) prompt += ` Background: Inspired by the background reference image.`;
            
            prompt += `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, logo, text, low resolution.`;
            
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: prompt }];
                
                if (refFile) {
                    parts.push({ inlineData: { mimeType: refFile.type, data: refFile.base64 } });
                }
                
                if (formData.bgMode === 'custom' && bgFile) {
                    parts.push({ inlineData: { mimeType: bgFile.type, data: bgFile.base64 } });
                }

                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });
            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { onSaveState({ loading: false, results: imgs }); triggerMobileFullscreen(); }
            else throw new Error("Gagal generate maskot.");
        } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); onSaveState({ loading: false }); }
        finally { abortControllerRef.current = null; }
    };

    const handleEditConfirm = async (instruction: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: [ { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, { text: `Edit this mascot: ${instruction}. Keep identity. High quality.` } ] }] });
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) { const updated = [...results]; updated[editingIndex] = imgData; onSaveState({ results: updated }); setEditingIndex(null); showToast("Berhasil diedit!", false); }
        } catch (e: any) { showToast(e.message, true); }
        finally { setIsEditingProcessing(false); }
    };

    const handleDownloadAll = async () => {
        if (!results.length) return;
        for (let i = 0; i < results.length; i++) {
            const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `maskot_${Date.now()}_${i + 1}.png`; link.click();
            await new Promise(resolve => setTimeout(resolve, 300));
        }
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? "bg-black border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500";
    
    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT SIDE: CONTROLS */}
            <div className="lg:col-span-5 space-y-6">
                {/* 1. Referensi Bentuk */}
                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2"> <Shapes size={12} className="text-emerald-500" /> 1. Referensi Bentuk (Opsional) </label>
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setRefFile)} className={`h-64 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {refFile ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={refFile} onSave={showToast}>
                                    <img src={`data:${refFile.type};base64,${refFile.base64}`} className="h-full w-full object-contain p-2" />
                                    <button onClick={(e) => {e.stopPropagation(); setRefFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-20"><Trash2 size={14}/></button>
                                    {isAnalyzing && <AiScannerOverlay />}
                                </PreviewWithSave>
                            </div>
                        ) : (
                            <div className="text-center opacity-40 flex flex-col items-center gap-1">
                                <ImageIconLucide size={24} />
                                <p className="text-[9px] font-bold uppercase tracking-tight">Upload Referensi Siluet/Bentuk</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2"> <Type size={12} className="text-emerald-500" /> 2. Identitas Maskot </label>
                        <button 
                            onClick={handleAutoGenerateInfo} 
                            disabled={isAnalyzing} 
                            className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-full text-[9px] font-bold uppercase hover:bg-emerald-500 hover:text-white transition-all disabled:opacity-30"
                        >
                            {isAnalyzing ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />} Auto
                        </button>
                    </div>
                    <div className="space-y-3">
                        <input type="text" name="name" value={formData.name} onChange={handleInputChange} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`} placeholder="Nama Maskot..." />
                        <textarea name="description" value={formData.description} onChange={handleInputChange} className={`w-full p-3 rounded-xl text-xs h-24 border outline-none resize-none ${inputClass}`} placeholder="Deskripsi karakter..." />
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2"> <Palette size={12} className="text-emerald-500" /> 3. Karakteristik </label>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"> <span className="text-[8px] font-bold opacity-40 uppercase ml-1">Tipe</span> <select name="type" value={formData.type} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}> {MASCOT_TYPES.map(opt => <option key={opt} value={opt}>{opt}</option>)} </select> </div>
                        <div className="space-y-1"> <span className="text-[8px] font-bold opacity-40 uppercase ml-1">Gaya</span> <select name="style" value={formData.style} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}> {MASCOT_STYLES.map(opt => <option key={opt} value={opt}>{opt}</option>)} </select> </div>
                        <div className="space-y-1"> <span className="text-[8px] font-bold opacity-40 uppercase ml-1">Sifat</span> <select name="personality" value={formData.personality} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}> {PERSONALITIES.map(opt => <option key={opt} value={opt}>{opt}</option>)} </select> </div>
                        <div className="space-y-1"> <span className="text-[8px] font-bold opacity-40 uppercase ml-1">Pose</span> <select name="pose" value={formData.pose} onChange={handleInputChange} className={`w-full p-2.5 rounded-xl text-[10px] font-bold border outline-none ${inputClass}`}> {POSES.map(opt => <option key={opt} value={opt}>{opt}</option>)} </select> </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2"> <ImageIconLucide size={12} className="text-emerald-500" /> 4. Latar Belakang </label>
                    <select name="bgMode" value={formData.bgMode} onChange={handleInputChange} className={`w-full p-3 rounded-xl text-xs font-bold border outline-none ${inputClass}`} >
                        <option value="solid">Warna Solid</option>
                        <option value="gradient">Gradient</option>
                        <option value="custom">Upload Referensi</option>
                    </select>
                    {formData.bgMode === 'custom' && ( <div className="animate-in fade-in slide-in-from-top-2"> <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setBgFile)} className={`h-24 border-2 border-dashed rounded-2xl flex flex-center bg-[#0f1115] border-zinc-800`}> {bgFile ? ( <div className="relative h-full w-full group"> <img src={`data:${bgFile.type};base64,${bgFile.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={() => setBgFile(null)} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-lg"><X size={10}/></button> </div> ) : <div className="text-center opacity-40 flex flex-col items-center gap-1"><UploadCloud size={20}/><span className="text-[8px] font-bold uppercase">Background</span></div>} </DragDropUpload> </div> )}
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['1:1', '3:4', '16:9']} />
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah" />
                    <button onClick={handleGenerate} disabled={loading} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-lg flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50`}> {loading ? <Loader2 className="animate-spin" size={18}/> : <Crown size={18} className="text-yellow-400" />} <span className="text-sm tracking-wide uppercase">Buat Maskot</span> </button>
                    {loading && <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"><XCircle size={14}/> Batalkan</button>}
                </div>
            </div>

            {/* RESULTS PANEL */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[500px]">
                <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b border-zinc-800 flex items-center justify-between px-6`}>
                        <div className="flex items-center gap-4">
                            <Bot size={18} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 bg-black`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button> ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase transition-all shadow-lg active:scale-95"><Archive size={14}/> DOWNLOAD ALL </button> )}
                    </div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar flex items-center justify-center">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="maskot-ai" emptyIcon={<Ghost size={32}/>} onEdit={setEditingIndex} targetCount={count} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={handleEditConfirm} isProcessing={isEditingProcessing} />
        </div>
    );
};
