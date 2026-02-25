import React, { useState, useEffect, useRef } from 'react';
import { Maximize2, ZoomOut, ZoomIn, Sparkles, RefreshCw, Undo, Redo, Download, Trash2, ImageIcon as ImageIconLucide, Loader2, Info, XCircle } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, RatioSelector } from '../components/UI';
import { SelectionBox } from '../components/SelectionBox';

export const PerluasFotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // State Initialization
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [description, setDescription] = useState(savedState?.description || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "16:9");
    
    const [history, setHistory] = useState<{base64: string, mimeType: string}[]>(savedState?.history || []);
    const [historyIndex, setHistoryIndex] = useState<number>(savedState?.historyIndex || 0);
    
    const loading = savedState?.loading || false;
    
    const [zoom, setZoom] = useState(savedState?.zoom || 1);
    const [box, setBox] = useState(savedState?.box || { x: 0, y: 0, w: 200, h: 200 });
    const [isDragging, setIsDragging] = useState(false);
    const [activeHandle, setActiveHandle] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (file && history.length === 0) {
            const initialItem = { base64: file.base64, mimeType: file.type };
            setHistory([initialItem]);
            setHistoryIndex(0);
            onSaveState && onSaveState({ 
                file, description, ratio, 
                history: [initialItem], 
                historyIndex: 0, 
                box, zoom, loading 
            });
        }
    }, [file]);

    const currentItem = history.length > 0 ? history[historyIndex] : (file ? { base64: file.base64, mimeType: file.type } : null);

    useEffect(() => {
        if (containerRef.current) {
            const container = containerRef.current;
            const rParts = ratio.split(':');
            const R = parseInt(rParts[0]) / parseInt(rParts[1]);
            
            let w = container.clientWidth * 0.7;
            let h = w / R;
            
            if (h > container.clientHeight * 0.8) {
                h = container.clientHeight * 0.8;
                w = h * R;
            }

            setBox({ x: (container.clientWidth - w) / 2, y: (container.clientHeight - h) / 2, w, h });
        }
    }, [ratio, !!file]);

    useEffect(() => { 
        onSaveState && onSaveState({ file, description, ratio, history, historyIndex, box, zoom, loading }); 
    }, [file, description, ratio, history, historyIndex, box, zoom, loading]);

    const handleGenerate = async () => {
        if (!currentItem) return showToast("Upload foto terlebih dahulu!", true);
        if (!containerRef.current) return;
        
        onSaveState({ loading: true });
        abortControllerRef.current = new AbortController();

        try {
            const container = containerRef.current;
            const img = new Image();
            
            await new Promise((resolve, reject) => { 
                img.onload = resolve; 
                img.onerror = reject; 
                img.src = `data:${currentItem.mimeType};base64,${currentItem.base64}`; 
            });
            
            const outputWidth = 1024;
            const rParts = ratio.split(':');
            const targetRatio = parseInt(rParts[0]) / parseInt(rParts[1]);
            const outputHeight = outputWidth / targetRatio;
            
            const canvas = document.createElement('canvas');
            canvas.width = outputWidth;
            canvas.height = outputHeight;
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) throw new Error("Canvas context failed");

            // Hitung transformasi box ke koordinat canvas
            const s = Math.min(container.clientWidth / img.width, container.clientHeight / img.height);
            const dw = img.width * s;
            const dh = img.height * s;
            const zw = dw * zoom;
            const zh = dh * zoom;
            const zx = (container.clientWidth - zw) / 2;
            const zy = (container.clientHeight - zh) / 2;

            const K = outputWidth / box.w;
            const drawX = (zx - box.x) * K;
            const drawY = (zy - box.y) * K;
            const drawW = zw * K;
            const drawH = zh * K;

            // --- TEKNIK CONTEXTUAL PADDING (Anti-Area Kosong) ---
            // 1. Isi seluruh kanvas dengan foto asli yang diregangkan secara kasar (sebagai petunjuk konten bagi AI)
            ctx.drawImage(img, 0, 0, outputWidth, outputHeight);
            
            // 2. Tambahkan lapisan buram (blur) tipis pada background tersebut agar AI tahu itu harus diganti
            ctx.save();
            ctx.filter = 'blur(10px) brightness(0.8)';
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillRect(0, 0, outputWidth, outputHeight);
            ctx.restore();
            
            // 3. Gambar foto asli yang TAJAM di posisi yang tepat di atasnya
            ctx.drawImage(img, drawX, drawY, drawW, drawH);
            
            const compositionBase64 = canvas.toDataURL('image/jpeg', 0.95).split(',')[1];

            // 4. Prompt Engineering yang sangat agresif untuk pengisian gambar real
            const prompt = `ABSOLUTE OUTPAINTING RECONSTRUCTION:
            The image provided has a sharp center photo and low-quality blurred edges.
            Your MANDATORY task is to extend the scene to fill 100% of the ${ratio} frame.
            
            REQUIREMENTS:
            1. RE-IMAGINE and RE-DRAW the blurred parts into high-detail, SHARP, realistic environments.
            2. NO BLUR: The final result must be sharp everywhere, from edges to center.
            3. NO SOLID COLORS: Every pixel must represent realistic photographic content (ground, sky, walls, background objects).
            4. SEAMLESS CONTINUATION: The lighting, depth of field (bokeh), and perspective must flow perfectly from the original sharp center.
            5. CONTEXT: ${description || "Continue the environment realistically with sharp photographic details"}.
            
            Output MUST be a single, professional 8k photograph with NO artifacts.`;

            const res = await fetchGemini("gemini-2.5-flash-image", { 
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/jpeg', data: compositionBase64 } }, 
                    { text: prompt }
                ] }],
                generationConfig: { 
                    imageConfig: { aspectRatio: ratio }
                }
            }, 3, abortControllerRef.current?.signal);
            
            const part = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
            const newImageBase64 = part?.inlineData?.data;
            const newMimeType = part?.inlineData?.mimeType || 'image/png';

            if (newImageBase64) {
                const newItem = { base64: newImageBase64, mimeType: newMimeType };
                const newHistory = history.slice(0, historyIndex + 1);
                newHistory.push(newItem);
                
                setHistory(newHistory);
                setHistoryIndex(newHistory.length - 1);
                setZoom(1); 
                
                onSaveState({ 
                    history: newHistory, 
                    historyIndex: newHistory.length - 1, 
                    loading: false,
                    zoom: 1 
                });
                
                triggerMobileFullscreen();
                showToast("Berhasil diperluas secara penuh dan tajam!", false);
            } else {
                throw new Error("AI gagal memproses pengisian area. Coba deskripsi yang lebih detail.");
            }
        } catch (e: any) {
            if (e.name !== 'AbortError') {
                showToast(e.message, true);
                onSaveState({ loading: false });
            }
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

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT SIDE: OPTIONS PANEL - Container removed to maximize space */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. UNGGAH FOTO UTAMA</label>
                    <DragDropUpload onFileSelect={(f: any) => { setFile(null); setHistory([]); setHistoryIndex(0); fileToBase64(f).then((res) => { setFile(res); setHistory([{base64: res.base64, mimeType: res.type}]); }); }} className={`h-40 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {file ? (
                            <div className="relative w-full h-full group">
                                <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" />
                                <button onClick={(e) => {e.stopPropagation(); setFile(null); setHistory([]);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-10"><Trash2 size={16}/></button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3 text-gray-500 opacity-40">
                                <ImageIconLucide size={32} />
                                <p className="text-[10px] font-bold uppercase tracking-widest text-center">KLIK ATAU SERET FOTO ANDA</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. DESKRIPSI LATAR (PENTING)</label>
                    <textarea 
                        value={description} 
                        onChange={e => setDescription(e.target.value)} 
                        placeholder="Sebutkan benda atau pemandangan di sekitar subjek (misal: Lantai semen, pepohonan, mobil parkir...)" 
                        className={`w-full p-4 rounded-2xl text-xs h-24 border outline-none resize-none bg-transparent transition-all ${isDarkMode ? 'border-zinc-700 text-white focus:border-emerald-500' : 'border-gray-200 text-gray-800 focus:border-emerald-500'}`} 
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">3. TARGET RASIO</label>
                    <RatioSelector ratio={ratio} onChange={(r: string) => { setRatio(r); }} isDarkMode={isDarkMode} themeColor="emerald" />
                </div>

                <div className="space-y-2 pt-2 border-t border-dashed border-zinc-700/50">
                    <div className="flex justify-between items-center">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">ZOOM OUT: {Math.round(zoom * 100)}%</label>
                    </div>
                    <div className="flex items-center gap-3">
                        <button onClick={() => setZoom(Math.max(0.2, zoom - 0.1))} className="text-gray-500 hover:text-emerald-500 transition-colors"><ZoomOut size={16}/></button>
                        <input type="range" min="0.2" max="1.5" step="0.05" value={zoom} onChange={e => setZoom(parseFloat(e.target.value))} className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-zinc-700 accent-emerald-600" />
                        <button onClick={() => setZoom(Math.min(1.5, zoom + 0.1))} className="text-gray-500 hover:text-emerald-500 transition-colors"><ZoomIn size={16}/></button>
                    </div>
                </div>

                <div className="pt-2">
                    <button 
                        onClick={handleGenerate} 
                        disabled={loading || !currentItem} 
                        className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`}
                    > 
                        {loading ? <Loader2 size={24} className="animate-spin" /> : <Maximize2 size={18} />} 
                        <span className="text-sm tracking-wide uppercase">AI PERLUAS FOTO</span> 
                    </button>
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                            <XCircle size={14}/> BATALKAN PROSES
                        </button>
                    )}
                </div>
            </div>

            {/* RIGHT SIDE: LIVE EDITOR AREA */}
            <div className="lg:col-span-8 flex flex-col min-h-[500px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl relative`}>
                    <div className="p-4 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/20 z-10">
                        <div className="flex items-center gap-3"><Sparkles size={16} className="text-emerald-500" /><h3 className="text-xs font-bold uppercase tracking-widest">Live Editor</h3></div>
                        {history.length > 0 && !loading && ( 
                            <div className="flex gap-2"> 
                                <button onClick={() => {if(file) {setHistory([{base64: file.base64, mimeType: file.type}]); setHistoryIndex(0); setZoom(1);}}} className="p-2 bg-zinc-800 hover:bg-red-900/50 text-white rounded-xl transition-colors" title="Reset ke Foto Asli"><RefreshCw size={14}/></button> 
                                <div className="flex bg-zinc-800 rounded-xl p-1 gap-1"> 
                                    <button onClick={() => historyIndex > 0 && setHistoryIndex(h => h - 1)} disabled={historyIndex <= 0} className="p-1.5 px-3 rounded-lg hover:bg-zinc-700 text-white disabled:opacity-30 transition-all"><Undo size={14}/></button> 
                                    <span className="text-[10px] font-mono flex items-center px-2 text-zinc-400">{historyIndex + 1} / {history.length}</span> 
                                    <button onClick={() => historyIndex < history.length - 1 && setHistoryIndex(h => h + 1)} disabled={historyIndex >= history.length - 1} className="p-1.5 px-3 rounded-lg hover:bg-zinc-700 text-white disabled:opacity-30 transition-all"><Redo size={14}/></button> 
                                </div> 
                                <button onClick={() => { const a = document.createElement('a'); a.href = `data:${currentItem?.mimeType || 'image/png'};base64,${currentItem?.base64}`; a.download = `expanded_photo_${Date.now()}.png`; a.click(); }} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest shadow-lg transition-all active:scale-95"><Download size={14}/> Download</button> 
                            </div> 
                        )}
                    </div>
                    <div ref={containerRef} className="flex-1 w-full h-full bg-[#0a0a0c] relative flex items-center justify-center overflow-hidden p-0 z-0 touch-none">
                        {currentItem ? ( 
                            <> 
                                <div className="relative transition-transform duration-500 ease-out z-10 flex items-center justify-center" style={{ transform: `scale(${zoom})`, width: '100%', height: '100%' }}> 
                                    <img src={`data:${currentItem.mimeType};base64,${currentItem.base64}`} className="max-w-full max-h-full object-contain pointer-events-none select-none drop-shadow-[0_0_30px_rgba(0,0,0,0.5)]" /> 
                                </div> 
                                <SelectionBox ratio={ratio} containerRef={containerRef} box={box} setBox={setBox} isDragging={isDragging} setIsDragging={setIsDragging} activeHandle={activeHandle} setActiveHandle={setActiveHandle} /> 
                            </> 
                        ) : ( 
                            <div className="text-center opacity-10 flex flex-col items-center gap-4"> 
                                <Maximize2 size={80} strokeWidth={1} /> 
                                <p className="text-sm font-bold uppercase tracking-[0.3em]">Editor Pratinjau</p> 
                            </div> 
                        )}
                        {loading && (
                            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[4px] animate-in fade-in duration-300"> 
                                <div className="relative w-20 h-20 mb-6">
                                    <div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div>
                                    <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <Sparkles size={32} className="text-emerald-500 animate-pulse" />
                                    </div>
                                </div>
                                <p className="text-white text-xs font-bold uppercase tracking-[0.2em] animate-pulse">Sedang Memproses Perluasan...</p> 
                                <p className="text-white/40 text-[9px] mt-4 uppercase tracking-widest font-medium">Model: Gemini 2.5 Flash Image</p> 
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
