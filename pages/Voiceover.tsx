
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Pause, Play, Download, Loader2, Volume2, Mic, XCircle, Wand2, 
  Clock, Info, Check, User, Users, VolumeX, Layers, Sparkles,
  Undo2, Redo2, RefreshCw, Gauge
} from 'lucide-react';
import { 
  fetchGemini, pcmToWav, blobToBase64, VOICES, VOICE_STYLES, 
  VOICE_CATEGORIES, VOICE_AGES, iconMap, triggerMobileFullscreen 
} from '../utils';
import { AudioVisualizer } from '../components/UI';

export const VoiceoverTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, allStates }: any) => {
    // --- BASIC STATES ---
    const [text, setText] = useState(savedState?.text || "");
    const [voiceGender, setVoiceGender] = useState(savedState?.voiceGender || 'female');
    const [selectedCategoryId, setSelectedCategoryId] = useState(savedState?.selectedCategoryId || 'netral');
    const [selectedStyleId, setSelectedStyleId] = useState(savedState?.selectedStyleId || 'natural_conv');
    
    // --- HISTORY STATE (Undo/Redo) ---
    const [history, setHistory] = useState<string[]>(savedState?.history || [savedState?.text || ""]);
    const [historyIndex, setHistoryIndex] = useState(savedState?.historyIndex || 0);
    const historyTimeoutRef = useRef<any>(null);

    const [playbackSpeed, setPlaybackSpeed] = useState(savedState?.playbackSpeed || 1.0); 
    
    const [ageSimulation, setAgeSimulation] = useState<'Child' | 'Teen' | 'Young' | 'Adult' | 'Mature'>(savedState?.ageSimulation || 'Adult');

    // --- AUDIO & PROCESS STATES ---
    const [rawPcm, setRawPcm] = useState<string | null>(savedState?.rawPcm || null);
    const [audioData, setAudioData] = useState<string | null>(savedState?.audioData || null);
    const [isAudioPlaying, setIsAudioPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [isMuted, setIsMuted] = useState(false);
    const [isUpdatingScript, setIsUpdatingScript] = useState(false);
    const [lastImportedTs, setLastImportedTs] = useState(savedState?.lastImportedTs || 0);
    
    // Fix: Gunakan state lokal untuk loading agar UI reaktif seketika
    const [isLoading, setIsLoading] = useState(savedState?.loading || false);
    
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    // Import Data logic
    useEffect(() => {
        let imported = false;
        let highestTs = lastImportedTs;
        for (const pageId in allStates) {
            const state = allStates[pageId];
            if (state?.transferData && state.transferTs > lastImportedTs) {
                if (state.transferTs > highestTs) highestTs = state.transferTs;
                setText(state.transferData);
                imported = true;
            }
        }
        if (imported) { 
            setLastImportedTs(highestTs); 
            showToast("Naskah diimpor!", false); 
        }
    }, [allStates]);

    // Sync state ke parent
    useEffect(() => { 
        onSaveState && onSaveState({ 
            text, voiceGender, selectedCategoryId, selectedStyleId, 
            playbackSpeed, ageSimulation,
            rawPcm, audioData, loading: isLoading, lastImportedTs, history, historyIndex
        }); 
    }, [text, voiceGender, selectedCategoryId, selectedStyleId, playbackSpeed, ageSimulation, rawPcm, audioData, isLoading, lastImportedTs, history, historyIndex, onSaveState]);

    const updateTextWithHistory = (newText: string, immediate = false) => {
        setText(newText);
        if (historyTimeoutRef.current) clearTimeout(historyTimeoutRef.current);
        const applyHistory = () => {
            if (newText === history[historyIndex]) return;
            const newHistory = history.slice(0, historyIndex + 1);
            newHistory.push(newText);
            if (newHistory.length > 50) newHistory.shift();
            setHistory(newHistory);
            setHistoryIndex(newHistory.length - 1);
        };
        if (immediate) applyHistory();
        else historyTimeoutRef.current = setTimeout(applyHistory, 800);
    };

    const handleUndo = () => {
        if (historyIndex > 0) {
            const newIndex = historyIndex - 1;
            setHistoryIndex(newIndex);
            setText(history[newIndex]);
        }
    };

    const handleRedo = () => {
        if (historyIndex < history.length - 1) {
            const newIndex = historyIndex + 1;
            setHistoryIndex(newIndex);
            setText(history[newIndex]);
        }
    };

    const handleUpdateScriptByStyle = async () => {
        if (!text.trim()) return showToast("Naskah kosong!", true);
        setIsUpdatingScript(true);
        try {
            const categoryObj = VOICE_CATEGORIES.find(c => c.id === selectedCategoryId);
            const styleObj = VOICE_STYLES.find(s => s.id === selectedStyleId);
            const prompt = `Tugas: Sempurnakan naskah berikut agar cocok dengan gaya '${styleObj?.label}' and kategori '${categoryObj?.label}'. Naskah: "${text}". Jawab HANYA naskah barunya.`;
            const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts: [{ text: prompt }] }] });
            const newText = res?.text?.trim() || text;
            if (newText) {
                updateTextWithHistory(newText, true);
                showToast("Naskah disesuaikan!", false);
            }
        } catch (e: any) {
            showToast("Gagal update naskah.", true);
        } finally {
            setIsUpdatingScript(false);
        }
    };

    const activeStyles = useMemo(() => {
        return VOICE_STYLES.filter(s => s.categoryId === selectedCategoryId);
    }, [selectedCategoryId]);

    useEffect(() => {
        if (!activeStyles.some(s => s.id === selectedStyleId)) {
            setSelectedStyleId(activeStyles[0]?.id || '');
        }
    }, [selectedCategoryId, activeStyles, selectedStyleId]);

    const handleGenerate = async () => {
        if (!text.trim()) return showToast("Masukkan naskah terlebih dahulu!", true);
        setIsLoading(true);
        setAudioData(null); // Reset audio lama agar spectrum bersih
        abortControllerRef.current = new AbortController();

        try {
             const styleObj = VOICE_STYLES.find(s => s.id === selectedStyleId);
             const styleInstruction = styleObj ? styleObj.instruction : "";

             const ageObj = VOICE_AGES.find(a => a.id === ageSimulation);
             const ageInstruction = ageObj ? ageObj.instruction : "";

             let baseVoice = "Zephyr";

             if (ageSimulation === 'Child') {
                 baseVoice = "Puck"; // Puck is the most youthful voice
             } else if (ageSimulation === 'Teen') {
                 baseVoice = voiceGender === 'male' ? "Puck" : "Zephyr";
             } else if (ageSimulation === 'Young') {
                 baseVoice = voiceGender === 'male' ? "Zephyr" : "Kore";
             } else if (ageSimulation === 'Adult') {
                 baseVoice = voiceGender === 'male' ? "Fenrir" : "Kore";
             } else if (ageSimulation === 'Mature') {
                 baseVoice = voiceGender === 'male' ? "Charon" : "Kore";
             }

             const systemInstruction = `You are a professional voice-over artist specializing in character acting. 
             Current Persona: ${ageInstruction}
             Speaking Style: ${styleInstruction}
             
             Your goal is to perfectly embody the age and style requested. 
             - If the age is 'Child', use a high-pitched, innocent, and energetic tone.
             - If the age is 'Mature', use a lower-pitched, slower, and slightly raspy tone.
             - Adjust your pitch, speed, and resonance to match the ${ageSimulation} persona exactly.`;

             const fullPrompt = `SYSTEM INSTRUCTION: ${systemInstruction}\n\nTASK: Read the following text in the specified persona and style: "${text}"`;

             const res = await fetchGemini("gemini-2.5-flash-preview-tts", {
                contents: [{ parts: [{ text: fullPrompt }] }],
                generationConfig: { 
                    responseModalities: ["AUDIO"], 
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: baseVoice } } } 
                }
            }, 3, abortControllerRef.current?.signal);

            const base64Audio = res?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (base64Audio) {
                setRawPcm(base64Audio);
                const wavBlob = pcmToWav(base64Audio, 1.0);
                const wavBase64 = await blobToBase64(wavBlob);
                setAudioData(wavBase64);
                showToast("Voiceover berhasil dibuat!", false);
                triggerMobileFullscreen();
            } else throw new Error("Model tidak mengirimkan data suara.");
        } catch(e: any) { 
            if (e.name !== 'AbortError' && e.message !== 'Aborted') showToast(e.message, true); 
        } finally { 
            setIsLoading(false); // Pastikan loading dimatikan di akhir
            abortControllerRef.current = null; 
        }
    };

    const handlePlayAudio = () => { 
        if (audioRef.current) { 
            if (isAudioPlaying) { audioRef.current.pause(); setIsAudioPlaying(false); } 
            else { 
                audioRef.current.playbackRate = playbackSpeed;
                audioRef.current.play(); 
                setIsAudioPlaying(true); 
            } 
        } 
    };

    const handleDownload = async () => { 
        if (!rawPcm) return; 
        const processedWav = pcmToWav(rawPcm, playbackSpeed); 
        const url = URL.createObjectURL(processedWav); 
        const link = document.createElement('a'); 
        link.href = url; link.download = `voiceover_${Date.now()}.wav`; link.click(); 
        URL.revokeObjectURL(url); 
    };

    const subContainerClass = isDarkMode ? "bg-black/40 border-zinc-800" : "bg-gray-50 border-gray-200";
    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-[#0a0a0c] border-zinc-800 text-gray-200 focus:border-emerald-500` : `bg-white border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start h-full pb-10">
            {/* LEFT COLUMN: SETTINGS */}
            <div className="lg:col-span-4 space-y-5 animate-in fade-in slide-in-from-left-4 duration-700 h-fit lg:h-full lg:overflow-y-auto lg:custom-scrollbar pr-1 pb-10">
                <div className="space-y-3">
                    <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 flex items-center gap-2 px-1">
                        <Layers size={12}/> PILIH GAYA & AKSEN
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        {VOICE_CATEGORIES.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setSelectedCategoryId(cat.id)}
                                className={`relative py-3 px-3 rounded-xl transition-all flex flex-row items-center gap-3 border shadow-sm text-left active:scale-95
                                    ${selectedCategoryId === cat.id ? 'bg-emerald-600 border-emerald-500 text-white' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400' : 'bg-white border-gray-200 text-gray-600'}`}
                            >
                                {iconMap[cat.icon] ? React.createElement(iconMap[cat.icon], { size: 16 }) : <Mic size={16} />}
                                <span className="text-[9px] font-black uppercase tracking-tighter flex-1 line-clamp-1">{cat.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className={`p-4 rounded-2xl border ${subContainerClass}`}>
                    <div className="grid grid-cols-2 gap-2">
                        {activeStyles.map(style => (
                            <button
                                key={style.id}
                                onClick={() => setSelectedStyleId(style.id)}
                                className={`flex flex-col p-3 rounded-xl border text-left transition-all active:scale-[0.98]
                                    ${selectedStyleId === style.id ? 'bg-emerald-600 border-emerald-500 text-white' : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-white border-gray-200 text-gray-600'}`}
                            >
                                <span className="text-[9px] font-black uppercase tracking-tighter mb-0.5">{style.label}</span>
                                <span className="text-[8px] opacity-60 leading-tight line-clamp-1">{style.desc}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className={`p-4 rounded-2xl border flex flex-col gap-5 ${subContainerClass}`}>
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 flex items-center gap-2">
                            <User size={12}/> KARAKTER
                        </label>
                        <div className={`p-1 rounded-xl border flex gap-1 ${isDarkMode ? 'bg-[#0a0a0c] border-zinc-800' : 'bg-white border-gray-200'}`}>
                            {['male', 'female'].map(g => (
                                <button
                                    key={g}
                                    onClick={() => setVoiceGender(g)}
                                    className={`flex-1 py-2 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all ${voiceGender === g ? 'bg-emerald-600 text-white shadow-lg' : isDarkMode ? 'text-zinc-500 hover:text-zinc-300' : 'text-gray-500 hover:bg-gray-50'}`}
                                >
                                    {g === 'male' ? 'PRIA' : 'WANITA'}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-3">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] opacity-40 flex items-center gap-2">
                          <Users size={12}/> SIMULASI UMUR
                        </label>
                        <div className={`p-1 rounded-xl border flex flex-wrap gap-1 ${isDarkMode ? 'bg-[#0a0a0c] border-zinc-800' : 'bg-white border-gray-200'}`}>
                            {[
                                { id: 'Child', label: 'ANAK' },
                                { id: 'Teen', label: 'REMAJA' },
                                { id: 'Young', label: 'MUDA' },
                                { id: 'Adult', label: 'DEWASA' },
                                { id: 'Mature', label: 'SENIOR' }
                            ].map(a => (
                                <button
                                    key={a.id}
                                    onClick={() => setAgeSimulation(a.id as any)}
                                    className={`flex-1 py-1.5 px-2 min-w-[70px] rounded-lg text-[8px] font-black uppercase transition-all ${ageSimulation === a.id ? 'bg-emerald-600 text-white shadow-md' : 'text-zinc-500 hover:text-zinc-300'}`}
                                >
                                    {a.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT COLUMN: TEXT AREA & PLAYER */}
            <div className="lg:col-span-8 space-y-6 h-fit lg:h-full lg:overflow-y-auto lg:custom-scrollbar pb-20">
                <div className={`p-6 md:p-8 rounded-[2.5rem] border ${containerClass} space-y-4 shadow-2xl relative overflow-hidden`}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-emerald-500">
                            <Mic size={18} />
                            <h3 className="text-xs font-black uppercase tracking-[0.2em]">NASKAH VIDEO</h3>
                            <button 
                                onClick={handleUpdateScriptByStyle}
                                disabled={isUpdatingScript || !text.trim()}
                                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ml-2
                                    ${isUpdatingScript ? 'bg-zinc-800 text-emerald-500 animate-pulse' : 'bg-emerald-600/20 hover:bg-emerald-600 text-emerald-500 hover:text-white border border-emerald-500/30 active:scale-95'}`}
                            >
                                {isUpdatingScript ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                                {isUpdatingScript ? 'MENYESUAIKAN...' : 'Update Gaya Naskah'}
                            </button>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <button onClick={handleUndo} disabled={historyIndex === 0} className={`p-2 rounded-lg transition-all ${historyIndex > 0 ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-zinc-600 opacity-20'}`} title="Undo"><Undo2 size={16} /></button>
                            <button onClick={handleRedo} disabled={historyIndex >= history.length - 1} className={`p-2 rounded-lg transition-all ${historyIndex < history.length - 1 ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-zinc-600 opacity-20'}`} title="Redo"><Redo2 size={16} /></button>
                        </div>
                    </div>
                    <textarea 
                        value={text} 
                        onChange={e => updateTextWithHistory(e.target.value)} 
                        placeholder="Tulis naskah video Anda di sini..." 
                        className={`w-full h-80 p-6 rounded-3xl resize-none outline-none border transition-all text-base leading-relaxed ${inputClass}`} 
                    />
                    <button 
                        onClick={handleGenerate} 
                        disabled={isLoading} 
                        className="w-full py-5 bg-emerald-600 text-white rounded-[2rem] font-bold uppercase tracking-[0.2em] shadow-xl flex items-center justify-center gap-4 active:scale-95 disabled:opacity-50" 
                    > 
                        {isLoading ? <Loader2 className="animate-spin" size={24}/> : <Mic size={22}/>} 
                        <span className="text-sm">{isLoading ? 'MEMPROSES...' : 'BUAT VOICEOVER'}</span> 
                    </button>
                </div>

                <div className={`p-8 rounded-[2.5rem] border shadow-2xl min-h-[380px] flex flex-col relative overflow-hidden ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-white border-gray-200'}`}>
                    <div className="flex-1 flex flex-col justify-center relative z-10">
                        {audioData || isLoading ? ( 
                            <div className="flex flex-col gap-8 w-full"> 
                                {/* 1. Visualizer centered vertically and horizontally above slider */}
                                <div className="h-44 w-full relative flex items-center justify-center bg-black/40 rounded-3xl overflow-hidden border border-zinc-800">
                                    <AudioVisualizer isPlaying={isAudioPlaying} isGenerating={isLoading} audioRef={audioRef} /> 
                                </div>

                                <audio ref={audioRef} src={`data:audio/wav;base64,${audioData}`} onEnded={() => setIsAudioPlaying(false)} onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)} onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)} className="hidden" /> 
                                
                                {/* 2. Slider and Controls below animation */}
                                <div className="space-y-6">
                                    <div className="space-y-2">
                                        <input type="range" min="0" max={duration || 0} step="0.01" value={currentTime} onChange={(e) => { if(audioRef.current) { audioRef.current.currentTime = parseFloat(e.target.value); } }} className="w-full h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-500" /> 
                                        <div className="flex justify-between px-1">
                                            <span className="text-[10px] font-mono opacity-40">{(currentTime || 0).toFixed(1)}s</span>
                                            <span className="text-[10px] font-mono opacity-40">{(duration || 0).toFixed(1)}s</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between w-full"> 
                                        <div className="flex items-center gap-4"> 
                                            <button onClick={handlePlayAudio} disabled={isLoading} className="w-14 h-14 rounded-full flex items-center justify-center bg-emerald-500 text-white hover:scale-110 transition-transform shadow-lg disabled:opacity-50" > 
                                                {isAudioPlaying ? <Pause size={24} fill="currentColor"/> : <Play size={24} fill="currentColor" className="ml-1"/>} 
                                            </button> 
                                            <div className="flex flex-col"> 
                                                <span className="text-[9px] font-black uppercase tracking-widest text-emerald-500">{isLoading ? 'MEMPROSES...' : isAudioPlaying ? 'DIPUTAR' : 'SIAP DIPUTAR'}</span> 
                                                <span className="text-xs font-mono opacity-60">Playback {(audioRef.current?.playbackRate || playbackSpeed).toFixed(1)}x</span> 
                                            </div> 
                                        </div> 
                                        <div className="flex items-center gap-4">
                                            <div className="hidden md:flex items-center gap-3 px-4 py-2 bg-zinc-800/50 rounded-2xl border border-zinc-800">
                                                <Gauge size={14} className="text-zinc-500"/>
                                                <input 
                                                    type="range" min="0.5" max="2.0" step="0.1" 
                                                    value={playbackSpeed} 
                                                    onChange={(e) => {
                                                        const val = parseFloat(e.target.value);
                                                        setPlaybackSpeed(val);
                                                        if(audioRef.current) audioRef.current.playbackRate = val;
                                                    }} 
                                                    className="w-20 h-1 appearance-none bg-zinc-700 rounded-full accent-emerald-500"
                                                />
                                                <span className="text-[10px] font-bold text-emerald-500 w-8">{playbackSpeed.toFixed(1)}x</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => setIsMuted(!isMuted)} className="p-3 rounded-2xl bg-zinc-800 text-zinc-400 hover:text-white transition-colors">{isMuted ? <VolumeX size={20}/> : <Volume2 size={20}/>}</button>
                                                <button onClick={handleDownload} disabled={isLoading || !audioData} className="p-4 bg-emerald-600/10 border border-emerald-500/20 text-emerald-500 rounded-2xl hover:bg-emerald-600 hover:text-white transition-all disabled:opacity-30"> 
                                                    <Download size={22}/> 
                                                </button> 
                                            </div>
                                        </div>
                                    </div> 
                                </div>
                            </div> 
                        ) : ( 
                            <div className="flex flex-col items-center justify-center py-20 opacity-30 animate-in fade-in">
                                <Mic size={48} strokeWidth={1} />
                                <span className="text-[11px] font-black uppercase tracking-[0.1em] mt-4">Player Voiceover akan muncul disini</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
