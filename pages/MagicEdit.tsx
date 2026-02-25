import React, { useState, useEffect, useRef } from 'react';
import { Wand2, RotateCcw, Image as ImageIcon, Loader2, Brush, Trash2, XCircle, MoveHorizontal, Download, Undo2 } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT, cropImageBase64 } from '../utils';
import { DragDropUpload, PreviewWithSave } from '../components/UI';

export const MagicEditTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, activeSubMenu }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [prompt, setPrompt] = useState(savedState?.prompt || "");
    const [brushSize, setBrushSize] = useState(savedState?.brushSize || 30);
    const [results, setResults] = useState<string[]>(savedState?.results || []);
    const [loading, setLoading] = useState(savedState?.loading || false);
    const [sliderPos, setSliderPos] = useState(savedState?.sliderPos || 50);
    const [isResizing, setIsResizing] = useState(false);
    const [isDrawing, setIsDrawing] = useState(false);
    const [imgDimensions, setImgDimensions] = useState(savedState?.imgDimensions || { w: 0, h: 0 });

    const imageCanvasRef = useRef<HTMLCanvasElement>(null);
    const maskCanvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ file, prompt, brushSize, results, loading, sliderPos, imgDimensions });
    }, [file, prompt, brushSize, results, loading, sliderPos, imgDimensions]);

    useEffect(() => {
        if (!file || !containerRef.current) return;
        
        const calculateAndDraw = () => {
            const img = new Image();
            img.onload = () => {
                const containerW = (containerRef.current?.clientWidth || 800) - 32; 
                const containerH = (containerRef.current?.clientHeight || 600) - 32;
                const scale = Math.min(containerW / img.width, containerH / img.height);
                const newW = img.width * scale;
                const newH = img.height * scale;
                
                setImgDimensions({ w: newW, h: newH });

                if (results.length === 0 && imageCanvasRef.current && maskCanvasRef.current) {
                    const canvas = imageCanvasRef.current;
                    canvas.width = newW; canvas.height = newH;
                    const ctx = canvas.getContext('2d');
                    ctx?.clearRect(0, 0, newW, newH);
                    ctx?.drawImage(img, 0, 0, newW, newH);

                    const mCanvas = maskCanvasRef.current;
                    mCanvas.width = newW; mCanvas.height = newH;
                    const mCtx = mCanvas.getContext('2d');
                    if (mCtx) {
                        mCtx.clearRect(0, 0, newW, newH);
                        mCtx.lineCap = 'round'; mCtx.lineJoin = 'round';
                        mCtx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
                    }
                }
            };
            img.src = `data:${file.type};base64,${file.base64}`;
        };

        const timer = setTimeout(calculateAndDraw, 100);
        return () => clearTimeout(timer);
    }, [file, results.length === 0, activeSubMenu]);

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
        if (loading || !maskCanvasRef.current || results.length > 0) return;
        setIsDrawing(true);
        const { x, y } = getCoordinates(e);
        const ctx = maskCanvasRef.current.getContext('2d');
        if (ctx) { ctx.lineWidth = brushSize; ctx.beginPath(); ctx.moveTo(x, y); }
    };

    const draw = (e: any) => {
        if (!isDrawing || loading || !maskCanvasRef.current) return;
        if (e.cancelable) e.preventDefault();
        const { x, y } = getCoordinates(e);
        const ctx = maskCanvasRef.current.getContext('2d');
        ctx?.lineTo(x, y); ctx?.stroke();
    };

    const clearMask = () => {
        const canvas = maskCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    
    const stopDrawing = () => {
        if (!isDrawing) return;
        setIsDrawing(false);
        const ctx = maskCanvasRef.current?.getContext('2d');
        ctx?.closePath();
    };

    const handleSliderMove = (e: any) => {
        if (!isResizing || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        setSliderPos(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    };

    const handleGenerate = async () => {
        if (!file || !prompt) return showToast("Pilih foto dan isi instruksi!", true);
        setLoading(true); setResults([]);
        abortControllerRef.current = new AbortController();
        try {
            let maskBase64 = null;
            if (maskCanvasRef.current) {
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = imgDimensions.w; tempCanvas.height = imgDimensions.h;
                const ctx = tempCanvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                    ctx.drawImage(maskCanvasRef.current, 0, 0);
                    const imageData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                    for (let i = 0; i < imageData.data.length; i += 4) {
                        if (imageData.data[i+3] > 10) { imageData.data[i]=255; imageData.data[i+1]=255; imageData.data[i+2]=255; imageData.data[i+3]=255; }
                    }
                    ctx.putImageData(imageData, 0, 0);
                    maskBase64 = tempCanvas.toDataURL('image/jpeg', 0.8).split(',')[1];
                }
            }
            const resized = await cropImageBase64(file.base64, file.type, 'original');
            const parts: any[] = [{ text: `Edit masked area: ${prompt}\n\nNegative: ${GLOBAL_NEGATIVE_PROMPT}` }, { inlineData: { mimeType: 'image/jpeg', data: resized } }];
            if (maskBase64) parts.push({ inlineData: { mimeType: 'image/jpeg', data: maskBase64 } });
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }] }, 1, abortControllerRef.current.signal);
            const img = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (img) { 
                setResults([img]); setSliderPos(50); triggerMobileFullscreen(); 
                showToast("Magic Edit Berhasil!", false); 
            }
        } catch (e: any) { if (e.message !== 'Request cancelled') showToast(e.message, true); } finally { setLoading(false); abortControllerRef.current = null; }
    };

    const containerBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: CONTROLS - Card container removed */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold opacity-60"><span>UKURAN KUAS</span><span>{brushSize}px</span></div>
                        <input type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(parseInt(e.target.value))} className="w-full h-1.5 rounded-full appearance-none cursor-pointer accent-emerald-500 bg-zinc-800" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">INSTRUKSI PERUBAHAN</label>
                        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Contoh: Ganti baju jadi jas..." className={`w-full p-4 rounded-2xl text-[10px] h-32 border outline-none resize-none transition-all ${isDarkMode ? 'bg-black border-zinc-700 text-white' : 'bg-gray-50 border-gray-200'}`} />
                    </div>
                    <button onClick={handleGenerate} disabled={loading || !file} className="w-full py-4 bg-emerald-600 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50">
                        {loading ? <Loader2 size={20} className="animate-spin" /> : <Wand2 size={18} />}
                        <span className="text-xs tracking-widest uppercase">{loading ? 'Memproses...' : 'Magic Edit'}</span>
                    </button>
                    {results.length > 0 && !loading && (
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => setResults([])} className="py-2.5 rounded-xl border border-zinc-700 text-xs font-bold bg-zinc-800 text-gray-300 flex items-center justify-center gap-2"><Undo2 size={14}/> Reset</button>
                            <button onClick={() => { const a = document.createElement('a'); a.href = `data:image/png;base64,${results[0]}`; a.download = `magic_edit_${Date.now()}.png`; a.click(); }} className="py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"><Download size={14}/> Simpan</button>
                        </div>
                    )}
                    {loading && <button onClick={() => abortControllerRef.current?.abort()} className="w-full py-2.5 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 active:scale-95"><XCircle size={14}/> Batalkan</button>}
                </div>
            </div>

            {/* RIGHT: MAIN VIEW */}
            <div className="lg:col-span-8 flex flex-col h-full">
                <div ref={containerRef} className={`flex-1 rounded-[3rem] border ${containerBg} relative overflow-hidden shadow-2xl bg-black/20 flex items-center justify-center p-4 lg:p-8 touch-none`} onMouseMove={handleSliderMove} onTouchMove={handleSliderMove} onMouseUp={() => setIsResizing(false)} onTouchEnd={() => setIsResizing(false)}>
                    {!file ? (
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className="w-full h-full flex flex-col items-center justify-center gap-4 opacity-60">
                            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center"><ImageIcon size={40} className="text-emerald-500" /></div>
                            <p className="text-xs font-bold uppercase tracking-widest">Klik atau Seret Foto kesini</p>
                        </DragDropUpload>
                    ) : (
                        <div className="relative group shadow-2xl rounded-2xl overflow-hidden bg-black" style={{ width: imgDimensions.w || '100%', height: imgDimensions.h || '400px' }}>
                            {results.length > 0 ? (
                                <div className="relative w-full h-full select-none overflow-hidden">
                                    <img src={`data:${file.type};base64,${file.base64}`} className="absolute inset-0 w-full h-full object-contain" alt="Before" />
                                    <img src={`data:image/png;base64,${results[0]}`} className="absolute inset-0 w-full h-full object-contain" style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }} alt="After" />
                                    <div className="absolute top-0 bottom-0 z-30 cursor-col-resize" style={{ left: `${sliderPos}%` }} onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }} onTouchStart={() => setIsResizing(true)}>
                                        <div className="absolute top-0 bottom-0 left-[-1px] w-[2px] bg-white"></div>
                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white rounded-full shadow-2xl flex items-center justify-center"><MoveHorizontal size={20} className="text-black"/></div>
                                    </div>
                                    <div className="absolute top-4 left-4 z-40 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">Before</div>
                                    <div className="absolute top-4 right-4 z-40 bg-emerald-600/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">After</div>
                                </div>
                            ) : (
                                <div className="relative w-full h-full">
                                    <canvas ref={imageCanvasRef} className="absolute inset-0 z-10 pointer-events-none" />
                                    <canvas 
                                        ref={maskCanvasRef} 
                                        className="absolute inset-0 z-20 cursor-crosshair rounded-2xl" 
                                        onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing} 
                                        onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing} 
                                    />
                                    <div className="absolute top-3 right-3 z-40 flex gap-2">
                                        <button onClick={e => {e.stopPropagation(); clearMask();}} className="p-2 bg-zinc-800 text-white rounded-xl shadow-lg hover:scale-110 transition-transform"><RotateCcw size={16}/></button>
                                        <button onClick={e => {e.stopPropagation(); setFile(null);}} className="p-2 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform"><Trash2 size={16}/></button>
                                    </div>
                                </div>
                            )}
                            {loading && <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-6"><div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /><p className="text-white text-xs font-bold uppercase tracking-widest animate-pulse">AI Sedang Menggambar...</p></div>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
