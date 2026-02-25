import React, { useState, useEffect, useRef } from 'react';
import { 
  Wand2, Sparkles, Eraser, Download, Upload, X, 
  RotateCcw, Image as ImageIcon, Loader2, Zap, 
  Brush, Scan, CheckCircle2, LayoutGrid, Archive, MessageSquare, Plus, Trash2, XCircle,
  MoveHorizontal, ChevronLeft, ChevronRight, Undo2
} from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT, cropImageBase64 } from '../utils';
import { PreviewWithSave, DragDropUpload } from '../components/UI';

export const EditFotoAiTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, activeSubMenu }: any) => {
    // --- STATE ---
    const [activeTab, setActiveTab] = useState<'magic' | 'fix'>(savedState?.activeTab || 'magic');
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [prompt, setPrompt] = useState(savedState?.prompt || "");
    const [fixInstruction, setFixInstruction] = useState(savedState?.fixInstruction || "");
    const [brushSize, setBrushSize] = useState(savedState?.brushSize || 30);
    const [fixOptions, setFixOptions] = useState(savedState?.fixOptions || { hd: true, face: true });
    
    // Result State
    const [results, setResults] = useState<string[]>(savedState?.results || []);
    const [loading, setLoading] = useState(savedState?.loading || false);
    
    // Slider State
    const [sliderPos, setSliderPos] = useState(50);
    const [isResizing, setIsResizing] = useState(false);

    // Canvas Refs
    const imageCanvasRef = useRef<HTMLCanvasElement>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [imgDimensions, setImgDimensions] = useState({ w: 0, h: 0 });

    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (activeSubMenu === 'magic' || activeSubMenu === 'fix') {
            setActiveTab(activeSubMenu);
        }
    }, [activeSubMenu]);

    useEffect(() => {
        onSaveState && onSaveState({ activeTab, file, prompt, fixInstruction, brushSize, fixOptions, results, loading });
    }, [activeTab, file, prompt, fixInstruction, brushSize, fixOptions, results, loading]);

    const drawImageOnCanvas = () => {
        if (!file || !imageCanvasRef.current || !containerRef.current || results.length > 0) return;

        const img = new Image();
        img.onload = () => {
            const containerW = (containerRef.current?.clientWidth || 800) - 32; 
            const containerH = (containerRef.current?.clientHeight || 600) - 32;
            const scale = Math.min(containerW / img.width, containerH / img.height);
            const newW = img.width * scale;
            const newH = img.height * scale;

            setImgDimensions({ w: newW, h: newH });

            const canvas = imageCanvasRef.current!;
            canvas.width = newW;
            canvas.height = newH;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, newW, newH);
                ctx.drawImage(img, 0, 0, newW, newH);
            }

            if (activeTab === 'magic' && maskCanvasRef.current) {
                const mCanvas = maskCanvasRef.current!;
                mCanvas.width = newW;
                mCanvas.height = newH;
                const mCtx = mCanvas.getContext('2d');
                if (mCtx) {
                    mCtx.clearRect(0, 0, newW, newH);
                    mCtx.lineCap = 'round';
                    mCtx.lineJoin = 'round';
                    mCtx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
                }
            }
        };
        img.src = `data:${file.type};base64,${file.base64}`;
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            drawImageOnCanvas();
        }, 50);
        return () => clearTimeout(timer);
    }, [file, activeTab, results.length === 0]);

    useEffect(() => {
        const handleResize = () => {
            if (file && results.length === 0) {
                drawImageOnCanvas();
            }
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [file, results.length]);

    const getCoordinates = (e: any) => {
        const canvas = maskCanvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
    };

    const startDrawing = (e: any) => {
        if (activeTab !== 'magic' || loading || !maskCanvasRef.current || results.length > 0) return;
        setIsDrawing(true);
        const { x, y } = getCoordinates(e);
        const ctx = maskCanvasRef.current.getContext('2d');
        if (ctx) {
            ctx.lineWidth = brushSize;
            ctx.beginPath();
            ctx.moveTo(x, y);
        }
    };

    const draw = (e: any) => {
        if (!isDrawing || activeTab !== 'magic' || loading || !maskCanvasRef.current) return;
        if (e.cancelable) e.preventDefault();
        const { x, y } = getCoordinates(e);
        const ctx = maskCanvasRef.current.getContext('2d');
        if (ctx) {
            ctx.lineTo(x, y);
            ctx.stroke();
        }
    };

    const stopDrawing = () => {
        if (!isDrawing) return;
        setIsDrawing(false);
        const ctx = maskCanvasRef.current?.getContext('2d');
        ctx?.closePath();
    };

    const clearMask = () => {
        const canvas = maskCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const handleSliderMove = (e: any) => {
        if (!isResizing || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        let pos = ((clientX - rect.left) / rect.width) * 100;
        pos = Math.max(0, Math.min(100, pos));
        setSliderPos(pos);
    };

    const handleFileSelect = async (f: any) => {
        const data = f.base64 ? f : await fileToBase64(f);
        setFile(data);
        setResults([]);
        setSliderPos(50);
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Unggah foto terlebih dahulu!", true);
        
        setLoading(true);
        setResults([]);
        abortControllerRef.current = new AbortController();

        try {
            const resizedOriginal = await cropImageBase64(file.base64, file.type, 'original');
            let contents = [];
            
            if (activeTab === 'magic') {
                if (!prompt) throw new Error("Masukkan instruksi edit!");
                
                let maskBase64 = null;
                if (maskCanvasRef.current && imgDimensions.w && imgDimensions.h) {
                    const tempCanvas = document.createElement('canvas');
                    tempCanvas.width = imgDimensions.w;
                    tempCanvas.height = imgDimensions.h;
                    const ctx = tempCanvas.getContext('2d');
                    if (ctx) {
                        ctx.fillStyle = '#000000';
                        ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                        ctx.drawImage(maskCanvasRef.current, 0, 0);
                        const imageData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                        const data = imageData.data;
                        for (let i = 0; i < data.length; i += 4) {
                            if (data[i+3] > 10) {
                                data[i] = 255; data[i+1] = 255; data[i+2] = 255; data[i+3] = 255;
                            }
                        }
                        ctx.putImageData(imageData, 0, 0);
                        maskBase64 = tempCanvas.toDataURL('image/png').split(',')[1];
                    }
                }

                const magicPrompt = `Edit the image based on the provided mask and instruction. 
                Instruction: ${prompt}. Change ONLY the masked area.
                \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}`;

                const parts: any[] = [
                    { text: magicPrompt },
                    { inlineData: { mimeType: file.type, data: resizedOriginal } }
                ];
                if (maskBase64) parts.push({ inlineData: { mimeType: 'image/png', data: maskBase64 } });

                contents = [{ parts }];
            } else {
                const positiveLogic = "High-quality professional DSLR photography. Extremely sharp details, natural lighting, realistic skin textures, deep dynamic range, ultra-HD resolution, cinematic bokeh. Perfect preserved facial features.";
                const denoiseInstruction = "Apply minimal denoising (0.3) to preserve 100% original likeness and identity.";
                const promptText = `TASK: Restore and enhance this photo to professional DSLR standards. 
                ${positiveLogic}. ${denoiseInstruction}. 
                ${fixInstruction ? `Additional Instruction: ${fixInstruction}` : ''}.
                Result must be a single ultra-HD photograph. \n\nNegative Prompt: blur, noise, distorted face, cartoon, illustration, low quality, oversmoothed.`;
                
                contents = [{ 
                    parts: [
                        { text: promptText },
                        { inlineData: { mimeType: file.type, data: resizedOriginal } }
                    ] 
                }];
            }

            const res = await fetchGemini("gemini-2.5-flash-image", { contents }, 3, abortControllerRef.current.signal);
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            
            if (imgData) {
                setResults([imgData]);
                setSliderPos(50);
                triggerMobileFullscreen();
                showToast(activeTab === 'magic' ? "Magic Edit Selesai!" : "Foto Berhasil Diperbaiki!", false);
            } else {
                throw new Error("Gagal memproses gambar.");
            }

        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
        } finally {
            setLoading(false);
            abortControllerRef.current = null;
        }
    };

    const handleCancel = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setLoading(false);
    };

    const handleDownload = () => {
        if (!results.length) return;
        const link = document.createElement('a'); 
        link.href = `data:image/png;base64,${results[0]}`; 
        link.download = `edit_ai_${Date.now()}.png`; 
        link.click();
    };

    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: CONTROLS - Card container removed */}
            <div className="lg:col-span-4 space-y-6">
                {/* TABS */}
                <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                    <button 
                        onClick={() => setActiveTab('magic')}
                        className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${activeTab === 'magic' ? `bg-${themeColor}-600 text-white shadow-lg` : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-300'}`}
                    >
                        <Wand2 size={16}/> Magic Edit
                    </button>
                    <button 
                        onClick={() => setActiveTab('fix')}
                        className={`flex-1 py-3 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-2 ${activeTab === 'fix' ? `bg-${themeColor}-600 text-white shadow-lg` : 'text-gray-500 hover:text-gray-900 dark:hover:text-gray-300'}`}
                    >
                        <Sparkles size={16}/> Fix Foto
                    </button>
                </div>

                {/* CONTROLS */}
                <div className="space-y-4">
                    {activeTab === 'magic' ? (
                        <>
                            <div className="space-y-2">
                                <div className="flex justify-between text-[10px] font-bold opacity-60">
                                    <span className="flex items-center gap-1"><Brush size={10}/> Ukuran Kuas</span>
                                    <span>{brushSize}px</span>
                                </div>
                                <input 
                                    type="range" min="5" max="100" value={brushSize} 
                                    onChange={(e) => setBrushSize(parseInt(e.target.value))}
                                    className={`w-full h-1.5 rounded-full appearance-none cursor-pointer ${isDarkMode ? 'bg-zinc-800' : 'bg-gray-200'} accent-${themeColor}-500`}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Instruksi Perubahan</label>
                                <textarea 
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    placeholder="Contoh: Ganti baju jadi jas, hilangkan objek ini..."
                                    className={`w-full p-4 rounded-2xl text-[10px] h-24 resize-none border outline-none transition-all ${inputClass}`}
                                />
                            </div>
                        </>
                    ) : (
                        <div className="space-y-3">
                            <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Opsi Perbaikan</label>
                            <button 
                                onClick={() => setFixOptions(p => ({...p, hd: !p.hd}))}
                                className={`w-full p-3 rounded-xl border flex items-center justify-between transition-all ${fixOptions.hd ? `bg-${themeColor}-900/30 border-${themeColor}-500` : isDarkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-gray-200'}`}
                            >
                                <span className={`text-[10px] font-bold ${fixOptions.hd ? `text-${themeColor}-500` : 'text-gray-500'}`}>Tingkatkan Detail (HD)</span>
                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${fixOptions.hd ? `bg-${themeColor}-500 border-${themeColor}-500` : 'border-gray-500'}`}>{fixOptions.hd && <CheckCircle2 size={10} className="text-white"/>}</div>
                            </button>
                            <button 
                                onClick={() => setFixOptions(p => ({...p, face: !p.face}))}
                                className={`w-full p-3 rounded-xl border flex items-center justify-between transition-all ${fixOptions.face ? `bg-${themeColor}-900/30 border-${themeColor}-500` : isDarkMode ? 'bg-zinc-800 border-zinc-700' : 'bg-white border-gray-200'}`}
                            >
                                <span className={`text-[10px] font-bold ${fixOptions.face ? `text-${themeColor}-500` : 'text-gray-500'}`}>Perjelas Wajah</span>
                                <div className={`w-4 h-4 rounded-full border flex items-center justify-center ${fixOptions.face ? `bg-${themeColor}-500 border-${themeColor}-500` : 'border-gray-500'}`}>{fixOptions.face && <CheckCircle2 size={10} className="text-white"/>}</div>
                            </button>
                        </div>
                    )}

                    <div className="pt-2">
                        <button 
                            onClick={handleGenerate} 
                            disabled={loading || !file} 
                            className={`w-full py-4 bg-${themeColor}-600 hover:bg-${themeColor}-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 mt-4`}
                        >
                            {loading ? <Loader2 size={20} className="animate-spin"/> : activeTab === 'magic' ? <Wand2 size={20}/> : <Zap size={20}/>}
                            <span className="text-sm tracking-widest uppercase">{loading ? 'Memproses...' : activeTab === 'magic' ? 'Magic Edit' : 'Perbaiki Foto'}</span>
                        </button>

                        {results.length > 0 && !loading && (
                            <div className="grid grid-cols-2 gap-2 mt-3">
                                <button onClick={() => setResults([])} className={`py-2.5 rounded-xl border flex items-center justify-center gap-2 text-[10px] font-bold transition-all ${isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-300' : 'bg-gray-100 border-gray-200'}`}>
                                    <Undo2 size={14}/> Edit Lagi
                                </button>
                                <button onClick={handleDownload} className="py-2.5 bg-zinc-800 text-white rounded-xl flex items-center justify-center gap-2 text-[10px] font-bold hover:bg-zinc-700">
                                    <Download size={14}/> Simpan
                                </button>
                            </div>
                        )}

                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-3 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2">
                                <XCircle size={14}/> Batalkan
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* MAIN AREA */}
            <div className="lg:col-span-8 flex flex-col h-full">
                <div 
                    ref={containerRef}
                    className={`flex-1 rounded-[3rem] border ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-100'} relative overflow-hidden shadow-2xl bg-black/20 flex flex-col items-center justify-center p-4 lg:p-8 touch-none`}
                    onMouseMove={handleSliderMove}
                    onTouchMove={handleSliderMove}
                    onMouseUp={() => setIsResizing(false)}
                    onTouchEnd={() => setIsResizing(false)}
                >
                    {!file ? (
                        <DragDropUpload onFileSelect={handleFileSelect} className="w-full h-full flex flex-col items-center justify-center">
                            <div className="flex flex-col items-center gap-4 text-gray-400 opacity-60 animate-in fade-in zoom-in">
                                <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                    <ImageIcon size={40} className="text-emerald-500"/>
                                </div>
                                <p className="text-xs font-bold uppercase tracking-widest">Klik atau Seret Foto Anda Di Sini</p>
                            </div>
                        </DragDropUpload>
                    ) : (
                        <div className="relative group shadow-2xl rounded-2xl overflow-hidden bg-[#0a0a0c]" style={{ width: imgDimensions.w, height: imgDimensions.h }}>
                            {results.length > 0 ? (
                                <div className="relative w-full h-full select-none overflow-hidden">
                                    <img src={`data:${file.type};base64,${file.base64}`} className="absolute inset-0 w-full h-full object-contain pointer-events-none" alt="Before" />
                                    <img src={`data:image/png;base64,${results[0]}`} className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }} alt="After" />
                                    <div className="absolute top-0 bottom-0 z-30 cursor-col-resize group/handle" style={{ left: `${sliderPos}%` }} onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }} onTouchStart={() => setIsResizing(true)}>
                                        <div className="absolute top-0 bottom-0 left-[-1px] w-[2px] bg-white shadow-[0_0_10px_rgba(0,0,0,0.5)]"></div>
                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white rounded-full shadow-2xl flex items-center justify-center transition-transform group-hover/handle:scale-110 active:scale-95">
                                            <MoveHorizontal size={20} className="text-black"/>
                                        </div>
                                    </div>
                                    <div className="absolute top-4 left-4 z-40 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">Before</div>
                                    <div className="absolute top-4 right-4 z-40 bg-emerald-600/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">After</div>
                                </div>
                            ) : (
                                <div className="relative w-full h-full">
                                    <canvas ref={imageCanvasRef} className="absolute inset-0 z-10 pointer-events-none" />
                                    {activeTab === 'magic' && (
                                        <canvas 
                                            ref={maskCanvasRef} 
                                            className="absolute inset-0 z-20 cursor-crosshair rounded-2xl"
                                            onMouseDown={startDrawing}
                                            onMouseMove={draw}
                                            onMouseUp={stopDrawing}
                                            onMouseLeave={stopDrawing}
                                            onTouchStart={startDrawing}
                                            onTouchMove={draw}
                                            onTouchEnd={stopDrawing}
                                        />
                                    )}
                                    <button onClick={() => {setFile(null); setResults([]);}} className="absolute top-3 right-3 z-40 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform pointer-events-auto" title="Ganti Foto"><Trash2 size={16}/></button>
                                    {activeTab === 'magic' && (
                                        <button onClick={clearMask} className="absolute top-3 right-14 z-40 p-2 bg-zinc-800 text-white rounded-xl shadow-lg hover:scale-110 transition-transform pointer-events-auto" title="Reset Mask"><RotateCcw size={16}/></button>
                                    )}
                                </div>
                            )}
                            {loading && (
                                <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-6 animate-in fade-in duration-300">
                                    <div className="relative w-20 h-20"><div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div><div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div><div className="absolute inset-0 flex items-center justify-center"><Zap size={32} className="text-emerald-500 animate-pulse" /></div></div>
                                    <div className="text-center space-y-2"><p className="text-white text-xs font-bold uppercase tracking-[0.2em] animate-pulse">AI Sedang Bekerja...</p><p className="text-white/40 text-[9px] uppercase tracking-widest">Memperbaiki Detail & Cahaya</p></div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
