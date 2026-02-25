import React, { useState, useEffect } from 'react';
import { 
  Scroll, Loader2, Copy, Trash2, ImageIcon, 
  Sparkles, Video, Camera, Wand2, X, Archive, 
  Plus, CheckCircle2, LayoutGrid, MessageSquare, Clock, User, MessageSquarePlus, Mic
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { fileToBase64, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, AutoResizeTextArea, CountSlider } from '../components/UI';

export const StoryScriptTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, allStates, onNavigate }: any) => {
    // --- STATE ---
    const [imageFile, setImageFile] = useState<any>(savedState?.imageFile || null);
    const [topic, setTopic] = useState(savedState?.topic || "");
    const [variationCount, setVariationCount] = useState(savedState?.variationCount || 1);
    const [videoDuration, setVideoDuration] = useState(savedState?.videoDuration || 6);
    const [sceneCount, setSceneCount] = useState(savedState?.sceneCount || 1);
    const [voiceGender, setVoiceGender] = useState(savedState?.voiceGender || 'Wanita');
    const [results, setResults] = useState<any[]>(savedState?.results || []);
    const [loading, setLoading] = useState(false);

    const [lastImportedTs, setLastImportedTs] = useState(savedState?.lastImportedTs || 0);

    // Sync State
    useEffect(() => {
        onSaveState && onSaveState({ imageFile, topic, variationCount, videoDuration, sceneCount, voiceGender, results, lastImportedTs });
    }, [imageFile, topic, variationCount, videoDuration, sceneCount, voiceGender, results, lastImportedTs]);

    // Import Data logic
    useEffect(() => {
        let imported = false;
        let highestTs = lastImportedTs;
        for (const pageId in allStates) {
            const state = allStates[pageId];
            const transfer = state?.directImageTransfer;
            if (transfer?.timestamp && transfer.timestamp > lastImportedTs) {
                if (transfer.timestamp > highestTs) highestTs = transfer.timestamp;
                setImageFile({ base64: transfer.data, type: 'image/png' });
                imported = true;
            }
            if (state?.transferData && state.transferTs > lastImportedTs) {
                if (state.transferTs > highestTs) highestTs = state.transferTs;
                setTopic(state.transferData);
                imported = true;
            }
        }
        if (imported) { 
            setLastImportedTs(highestTs); 
            showToast("Data cerita diimpor!", false); 
        }
    }, [allStates]);

    const handleGenerate = async () => {
        if (!topic.trim() && !imageFile) {
            return showToast("Masukkan topik cerita atau upload gambar!", true);
        }

        setLoading(true);
        setResults([]);
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const prompt = `Buatlah ${variationCount} variasi naskah video pendek (TikTok/Reels) berdasarkan ${imageFile ? 'gambar yang diunggah dan ' : ''}topik: "${topic}".
            
            DURASI VIDEO TARGET: ${videoDuration} detik.
            JUMLAH SCENE TARGET: ${sceneCount} scene.
            STYLE VOICEOVER: Suara ${voiceGender}.
            
            ATURAN BRAND IDENTITY:
            - JIKA di foto produk terdapat gambar logo/icon dan tulisan merek/brand, deskripsi naskah HARUS mempertahankan keaslian identitas tersebut.
            - JANGAN merubah, memodifikasi, atau menghilangkan tulisan merek maupun bentuk logo/icon brand tersebut dalam skrip.
            
            ATURAN DURASI & SCENE:
            - AI harus membagi narasi ke dalam ${sceneCount} scene.
            - Total waktu baca narasi harus sesuai dengan ${videoDuration} detik.
            - Gunakan asumsi kecepatan bicara rata-rata 2-3 kata per detik.
            - Narasi harus disesuaikan dengan karakter suara ${voiceGender}.
            
            Format Output JSON:
            {
              "variations": [
                {
                  "total_estimated_duration": ${videoDuration},
                  "voice_style": "${voiceGender}",
                  "scenes": [
                    {
                      "scene_duration": "durasi dalam detik",
                      "camera_movement": "Deskripsi pergerakan kamera",
                      "narration": "Teks narasi/voiceover dalam Bahasa Indonesia"
                    }
                  ]
                }
              ]
            }
            
            Pastikan setiap variasi memiliki alur yang padat dan menarik sesuai durasi dan jumlah scene yang diminta.
            Gunakan gaya bahasa yang menarik dan trendi.`;

            const contents: any[] = [];
            const parts: any[] = [{ text: prompt }];
            
            if (imageFile) {
                parts.push({
                    inlineData: {
                        mimeType: imageFile.type,
                        data: imageFile.base64
                    }
                });
            }
            
            contents.push({ parts });

            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: contents,
                config: { responseMimeType: "application/json" }
            });

            const text = response.text;
            if (text) {
                const parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
                if (parsed.variations) {
                    setResults(parsed.variations);
                    showToast("Skrip berhasil dibuat!", false);
                    triggerMobileFullscreen();
                }
            }
        } catch (e: any) {
            showToast("Gagal membuat skrip: " + e.message, true);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = (variation: any, index: number) => {
        const text = `Variasi ${index + 1} (Suara ${variation.voice_style || voiceGender}, Durasi: ${variation.total_estimated_duration || videoDuration}s)\n\n` + 
        variation.scenes.map((s: any, i: number) => 
            `Scene ${i+1} (${s.scene_duration}s):\nKamera: ${s.camera_movement}\nNarasi: ${s.narration}`
        ).join('\n\n');
        
        navigator.clipboard.writeText(text);
        showToast(`Variasi ${index + 1} disalin!`, false);
    };

    const handleTransferToHashtags = () => {
        if (results.length === 0) return showToast("Belum ada skrip.", true);
        const fullContext = results.map((r, i) => `Variasi ${i+1}:\n${r.scenes.map((s:any)=>s.narration).join(' ')}`).join('\n\n');
        onSaveState({ ...savedState, transferData: fullContext, transferTs: Date.now() });
        onNavigate('hashtags');
    };

    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: INPUT */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-4">
                    {/* Upload Gambar */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Visual Referensi (Opsional)</label>
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setImageFile)} className={`border-2 border-dashed rounded-[2rem] relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'} ${imageFile ? 'h-auto min-h-[100px]' : 'h-40'}`}>
                            {imageFile ? (
                                <div className="relative w-full h-full group flex items-center justify-center">
                                    <img src={`data:${imageFile.type};base64,${imageFile.base64}`} className="max-w-full rounded-2xl object-contain p-2" />
                                    <button onClick={(e) => {e.stopPropagation(); setImageFile(null);}} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform"><X size={14}/></button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-gray-400 opacity-60">
                                    <Camera size={24} />
                                    <p className="text-[10px] font-bold uppercase">Upload Foto Konsep</p>
                                </div>
                            )}
                        </DragDropUpload>
                    </div>

                    {/* Topik Cerita */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Topik Cerita</label>
                        <AutoResizeTextArea 
                            value={topic} 
                            onChange={(e: any) => setTopic(e.target.value)} 
                            placeholder="Jelaskan alur atau ide cerita Anda..." 
                            className={`w-full p-4 rounded-2xl text-xs border outline-none resize-none transition-all leading-relaxed ${inputClass}`} 
                        />
                    </div>

                    {/* Slider Container */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Durasi Video */}
                        <div className="pt-2">
                            <CountSlider 
                                count={videoDuration} 
                                onChange={setVideoDuration} 
                                min={5} 
                                max={30} 
                                label="Durasi Video (Detik)" 
                                isDarkMode={isDarkMode} 
                                themeColor="emerald" 
                            />
                        </div>

                        {/* Jumlah Scene */}
                        <div className="pt-2">
                            <CountSlider 
                                count={sceneCount} 
                                onChange={setSceneCount} 
                                min={1} 
                                max={10} 
                                label="Jumlah Scene" 
                                isDarkMode={isDarkMode} 
                                themeColor="emerald" 
                            />
                        </div>
                    </div>

                    {/* Voiceover Toggle */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Voiceover</label>
                        <div className="flex p-1 rounded-xl border bg-black/20 border-zinc-800 gap-1">
                            {['Pria', 'Wanita'].map(g => (
                                <button
                                    key={g}
                                    onClick={() => setVoiceGender(g)}
                                    className={`flex-1 py-2 text-[10px] font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${voiceGender === g ? 'bg-emerald-600 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                                >
                                    <User size={12} />
                                    {g}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Variasi */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Jumlah Variasi</label>
                        <div className="flex gap-2">
                            {[1, 2, 3].map(v => (
                                <button 
                                    key={v} 
                                    onClick={() => setVariationCount(v)} 
                                    className={`flex-1 py-3 rounded-xl border text-xs font-bold transition-all ${variationCount === v ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-900/20' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                                >
                                    {v} Variasi
                                </button>
                            ))}
                        </div>
                    </div>

                    <button 
                        onClick={handleGenerate} 
                        disabled={loading} 
                        className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 mt-4`}
                    >
                        {loading ? <Loader2 size={20} className="animate-spin" /> : <Scroll size={20}/>}
                        <span className="text-sm tracking-wide uppercase">{loading ? 'Memproses Skrip...' : 'Buat Story Skrip'}</span>
                    </button>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px] gap-6">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl bg-black/5`}>
                     <div className={`p-6 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between bg-black/10`}>
                        <div className="flex items-center gap-4">
                            <Scroll size={18} className="text-emerald-500"/>
                            <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Story Skrip</h3>
                        </div>
                        {results.length > 0 && !loading && (
                            <div className="text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                                {results.length} VARIASI SIAP
                            </div>
                        )}
                     </div>

                     <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-black/20">
                        {!loading && results.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center opacity-20 space-y-4">
                                <MessageSquare size={64} strokeWidth={1} />
                                <p className="text-xs font-bold uppercase tracking-widest text-center">Belum ada skrip</p>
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
                                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-emerald-500 animate-pulse text-center">AI Sedang Merancang Alur Cerita...</p>
                            </div>
                        )}

                        <div className="space-y-8 pb-10">
                            {results.map((variation, idx) => (
                                <div key={idx} className={`p-6 rounded-[2.5rem] border ${isDarkMode ? 'bg-zinc-900/50 border-zinc-800' : 'bg-white border-gray-100'} shadow-sm group animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col`}>
                                    <div className="flex items-center justify-between mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-xs font-black text-emerald-500">
                                                {idx + 1}
                                            </div>
                                            <div className="flex flex-col">
                                                <h4 className="text-[10px] font-black uppercase tracking-widest text-emerald-500">
                                                    Variasi {idx + 1}, Suara {variation.voice_style || voiceGender}
                                                </h4>
                                                <div className="flex items-center gap-1 opacity-40">
                                                    <Clock size={8} />
                                                    <span className="text-[8px] font-bold uppercase tracking-tighter">Est. {variation.total_estimated_duration || videoDuration}s</span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button 
                                                onClick={() => {
                                                    const fullNarration = variation.scenes.map((s: any) => s.narration).join(' ');
                                                    onSaveState({ ...savedState, transferData: fullNarration, transferTs: Date.now() });
                                                    onNavigate('voiceover');
                                                }}
                                                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm text-[10px] font-bold uppercase tracking-wider"
                                                title="Buat Voiceover"
                                            >
                                                <Mic size={14} />
                                                <span>Buat Voiceover</span>
                                            </button>
                                            <button 
                                                onClick={() => handleCopy(variation, idx)} 
                                                className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all shadow-sm border border-emerald-500/20" 
                                                title="Salin Skrip"
                                            >
                                                <Copy size={14} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-6">
                                        {variation.scenes.map((scene: any, sIdx: number) => (
                                            <div key={sIdx} className="space-y-2 pl-4 border-l-2 border-emerald-500/20">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <Video size={10} className="text-emerald-500" />
                                                        <p className="text-[9px] font-black uppercase tracking-tighter text-emerald-500/60">Scene {sIdx + 1}</p>
                                                    </div>
                                                    <span className="text-[8px] font-bold opacity-30 uppercase tracking-tighter">{scene.scene_duration}s</span>
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Kamera:</p>
                                                    <p className={`text-xs leading-relaxed ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>{scene.camera_movement}</p>
                                                </div>
                                                <div className="space-y-1 pt-1">
                                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">Narasi:</p>
                                                    <p className={`text-xs leading-relaxed font-medium italic ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>"{scene.narration}"</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                     </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <button onClick={handleTransferToHashtags} disabled={results.length === 0 || loading} className="py-4 bg-zinc-800 border border-zinc-700 hover:bg-emerald-600 hover:border-emerald-600 text-white rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-xl"> 
                        <MessageSquarePlus size={18} /> <span>Buat Caption & Hashtag</span> 
                    </button>
                    <button onClick={() => onNavigate('create-video')} disabled={results.length === 0 || loading} className="py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 uppercase tracking-widest text-xs shadow-xl"> 
                        <Video size={18} /> <span>Buat Video AI</span> 
                    </button>
                </div>
            </div>
        </div>
    );
};
