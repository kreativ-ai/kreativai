import React, { useState, useEffect, useRef } from 'react';
import { 
  Eraser, Loader2, Trash2, Image as ImageIconLucide, 
  RotateCcw, Type as TypeIcon, XCircle, Download, Archive, 
  Brush, Sparkles, Check, ZoomIn, ZoomOut, Move, Maximize
} from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64 } from '../utils';
import { DragDropUpload, PreviewWithSave } from '../components/UI';

export const HapusBackgroundTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [result, setResult] = useState<string | null>(savedState?.result || null);
    const [additionalInstruction, setAdditionalInstruction] = useState(savedState?.additionalInstruction || "");
    const [cleanText, setCleanText] = useState(savedState?.cleanText || false);
    const [isEraserMode, setIsEraserMode] = useState(false);
    const [brushSize, setBrushSize] = useState(25);
    const [imageRatio, setImageRatio] = useState<number | null>(null);
    
    // Zoom & Pan State
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const panStart = useRef({ x: 0, y: 0 });

    const loading = savedState?.loading || false;
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [history, setHistory] = useState<string[]>([]);
    const abortControllerRef = useRef<AbortController | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        onSaveState && onSaveState({ file, result, additionalInstruction, cleanText, loading });
    }, [file, result, additionalInstruction, cleanText, loading]);

    useEffect(() => {
        if (result && history.length === 0 && canvasRef.current) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.onload = () => { 
                canvas.width = img.width; 
                canvas.height = img.height; 
                ctx?.drawImage(img, 0, 0); 
                setHistory([canvas.toDataURL()]); 
                setImageRatio(img.width / img.height);
            };
            img.src = `data:image/png;base64,${result}`;
        } else if (file && !imageRatio) {
            const img = new Image();
            img.onload = () => setImageRatio(img.width / img.height);
            img.src = `data:${file.type};base64,${file.base64}`;
        }
    }, [result, file]);

    const makeTransparent = (imageSrc: string): Promise<string> => {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = "Anonymous";
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width; canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                if (!ctx) return reject("Gagal mendapatkan context canvas");
                ctx.drawImage(img, 0, 0);
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i], g = data[i + 1], b = data[i + 2];
                    const maxRB = Math.max(r, b);
                    if (g > maxRB) { 
                        const excessGreen = g - maxRB; 
                        if (excessGreen > 20) {
                            data[i + 3] = 0; 
                        } else {
                            data[i + 3] = Math.max(0, 255 - (excessGreen * 12)); 
                        }
                    }
                }
                ctx.putImageData(imageData, 0, 0);
                resolve(canvas.toDataURL('image/png'));
            };
            img.onerror = () => reject("Gagal memuat gambar untuk proses transparansi");
            img.src = imageSrc;
        });
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Pilih foto dulu!", true);
        onSaveState({ loading: true, result: null });
        setHistory([]);
        setResult(null);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
        abortControllerRef.current = new AbortController();
        
        try {
            let prompt = `Remove the entire background. Replace it with solid pure Green (#00FF00) background. 
            Subject should be the main foreground object.`;
            
            if (cleanText) {
                prompt += `\nIMPORTANT: Identify and remove all text, labels, watermarks, or writing from the image entirely.`;
            } else {
                prompt += `\nIMPORTANT: Preserve all original text, labels, brand markings, and logos on the subject perfectly. Only remove the background.`;
            }
            
            prompt += `\nKeep the main subject sharp, high quality, and clean. Maintain original proportions.`;
            if (additionalInstruction) prompt += ` Additional Requirement: ${additionalInstruction}.`;
            
            const res = await fetchGemini("gemini-2.5-flash-image", { 
                contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: file.type, data: file.base64 } }] }] 
            }, 3, abortControllerRef.current.signal);
            
            const part = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
            const base64Green = part?.inlineData?.data;
            const mimeType = part?.inlineData?.mimeType || 'image/png';

            if (base64Green) {
                const transparentUrl = await makeTransparent(`data:${mimeType};base64,${base64Green}`);
                const cleanBase64 = transparentUrl.split(',')[1];
                setResult(cleanBase64); 
                setHistory([transparentUrl]);
                
                if (canvasRef.current) {
                    const canvas = canvasRef.current;
                    const ctx = canvas.getContext('2d');
                    const img = new Image();
                    img.onload = () => {
                        canvas.width = img.width;
                        canvas.height = img.height;
                        ctx?.drawImage(img, 0, 0);
                    };
                    img.src = transparentUrl;
                }

                onSaveState({ result: cleanBase64, loading: false });
                showToast("Background berhasil dihapus!", false);
                triggerMobileFullscreen();
            } else {
                throw new Error("Gagal memproses gambar (Respon kosong).");
            }
        } catch (e: any) { 
            if (e.name !== 'AbortError') showToast(e.message, true); 
            onSaveState({ loading: false }); 
        } finally {
            abortControllerRef.current = null;
        }
    };

    const getCoordinates = (e: any) => {
        const canvas = canvasRef.current; if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect(); 
        
        // Menghitung koordinat berdasarkan posisi mouse relatif terhadap ukuran visual canvas yang sudah di-zoom
        const clientX = e.touches ? e.touches[0].clientX : e.clientX; 
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        
        // Mapping pixel layar ke pixel asli canvas
        const x = (clientX - rect.left) * (canvas.width / rect.width);
        const y = (clientY - rect.top) * (canvas.height / rect.height);
        
        return { x, y };
    };

    const startAction = (e: any) => {
        if (isEraserMode) {
            setIsDrawing(true); 
            const { x, y } = getCoordinates(e);
            const ctx = canvasRef.current?.getContext('2d');
            if (ctx) { 
                ctx.beginPath(); 
                ctx.moveTo(x, y); 
                ctx.globalCompositeOperation = 'destination-out'; 
                ctx.lineCap = 'round'; 
                ctx.lineJoin = 'round'; 
                ctx.lineWidth = brushSize; 
            }
        } else {
            setIsPanning(true);
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            panStart.current = { x: clientX - offset.x, y: clientY - offset.y };
        }
    };

    const moveAction = (e: any) => { 
        if (isDrawing && isEraserMode) {
            if (e.cancelable) e.preventDefault(); 
            const { x, y } = getCoordinates(e); 
            const ctx = canvasRef.current?.getContext('2d'); 
            if (ctx) { ctx.lineTo(x, y); ctx.stroke(); } 
        } else if (isPanning) {
            if (e.cancelable) e.preventDefault();
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            setOffset({
                x: clientX - panStart.current.x,
                y: clientY - panStart.current.y
            });
        }
    };

    const stopAction = () => { 
        if (isDrawing) { 
            setIsDrawing(false); 
            if (canvasRef.current) setHistory(prev => [...prev, canvasRef.current!.toDataURL()]); 
        }
        setIsPanning(false);
    };

    const resetView = () => {
        setZoom(1);
        setOffset({ x: 0, y: 0 });
    };

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
    const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
    const displaySrc = history.length > 0 ? history[history.length - 1] : (result ? `data:image/png;base64,${result}` : null);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto</label>
                    <DragDropUpload onFileSelect={(f: any) => {setFile(null); setResult(null); setHistory([]); fileToBase64(f).then(setFile);}} className={`h-64 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {file ? ( <div className="relative w-full h-full group"> <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={(e) => {e.stopPropagation(); setFile(null); setResult(null); setHistory([]);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-700 transition-all z-10"><Trash2 size={16}/></button> </div> ) : ( <div className="flex flex-col items-center gap-3 text-gray-500 opacity-40"> <ImageIconLucide size={48} /> <p className="text-[10px] font-bold uppercase tracking-widest">Pilih Foto Utama</p> </div> )}
                    </DragDropUpload>
                </div>
                <div className="space-y-4 border-t border-zinc-800 pt-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Instruksi Tambahan (Opsional)</label>
                        <textarea value={additionalInstruction} onChange={e => setAdditionalInstruction(e.target.value)} placeholder="Misal: Pertahankan bayangan halus, rapikan tepi rambut..." className={`w-full p-4 rounded-2xl text-[10px] h-20 border outline-none resize-none transition-all ${inputClass}`} />
                    </div>
                    
                    <div className="space-y-3">
                        <div 
                            className="flex items-center gap-3 p-3 rounded-xl border border-zinc-800 bg-black/20 cursor-pointer group transition-all hover:bg-black/30" 
                            onClick={() => setCleanText(!cleanText)}
                        >
                            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${cleanText ? 'bg-emerald-600 border-emerald-600' : 'border-zinc-600 group-hover:border-emerald-500'}`}>
                                {cleanText && <Check size={14} className="text-white" />}
                            </div>
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${cleanText ? 'text-emerald-500' : 'text-gray-400'}`}>Hapus Tulisan di Background</span>
                        </div>

                        <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Eraser size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Hapus Background AI</span> 
                        </button>
                    </div>

                    {loading && ( <button onClick={() => abortControllerRef.current?.abort()} className="w-full py-2 bg-red-600/10 text-red-600 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all"><XCircle size={14}/> Batalkan Proses</button> )}
                </div>
            </div>

            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl relative`}>
                    <div className="p-4 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/20">
                        <div className="flex items-center gap-4"> 
                            <Sparkles size={16} className="text-emerald-500" /> 
                            <h3 className="text-xs font-bold uppercase tracking-widest">Hasil AI Hapus Background</h3> 
                        </div>
                        {result && !loading && ( 
                            <div className="flex gap-2"> 
                                <div className="flex bg-zinc-800 rounded-xl p-1 gap-1 border border-zinc-700">
                                    <button onClick={() => setZoom(prev => Math.min(prev + 0.5, 5))} className="p-1.5 hover:bg-emerald-600 text-white rounded-lg transition-colors" title="Zoom In"><ZoomIn size={16}/></button>
                                    <button onClick={() => setZoom(prev => Math.max(prev - 0.5, 0.5))} className="p-1.5 hover:bg-emerald-600 text-white rounded-lg transition-colors" title="Zoom Out"><ZoomOut size={16}/></button>
                                    <button onClick={resetView} className="p-1.5 hover:bg-emerald-600 text-white rounded-lg transition-colors" title="Reset View"><Maximize size={16}/></button>
                                </div>
                                <button onClick={() => setIsEraserMode(!isEraserMode)} className={`p-2 rounded-xl border transition-all ${isEraserMode ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-zinc-800 text-gray-400 border-zinc-700'}`} title={isEraserMode ? "Mode Pan" : "Mode Penghapus"}> 
                                    <Brush size={16}/> 
                                </button> 
                                <button onClick={() => { const a = document.createElement('a'); a.href = displaySrc!; a.download = `hapus_bg_${Date.now()}.png`; a.click(); }} className="flex items-center gap-2 px-6 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"> 
                                    <Download size={14}/> SIMPAN 
                                </button> 
                            </div> 
                        )}
                    </div>
                    <div 
                        ref={containerRef} 
                        className={`flex-1 flex items-center justify-center bg-[url('https://www.transparenttextures.com/patterns/stardust.png')] bg-zinc-200/20 dark:bg-zinc-800/20 overflow-hidden relative cursor-grab active:cursor-grabbing`}
                        onMouseDown={startAction}
                        onMouseMove={moveAction}
                        onMouseUp={stopAction}
                        onMouseLeave={stopAction}
                        onTouchStart={startAction}
                        onTouchMove={moveAction}
                        onTouchEnd={stopAction}
                    >
                        {loading ? ( 
                            <div className="flex flex-col items-center justify-center space-y-6"> 
                                <div className="relative w-24 h-24"> 
                                    <div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div> 
                                    <div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div> 
                                    <div className="absolute inset-0 flex items-center justify-center text-emerald-500"> <Loader2 size={32} className="animate-spin"/> </div> 
                                </div> 
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-500 animate-pulse">AI Sedang Membersihkan...</p> 
                            </div> 
                        ) : result ? ( 
                            <div 
                                className="relative flex items-center justify-center transition-transform duration-75 ease-out select-none" 
                                style={{ 
                                    aspectRatio: imageRatio || 'auto',
                                    transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
                                    maxHeight: '90%',
                                    maxWidth: '90%'
                                }}
                            > 
                                <canvas 
                                    ref={canvasRef} 
                                    className={`max-w-full max-h-full object-contain ${isEraserMode ? 'block cursor-crosshair' : 'hidden'}`} 
                                /> 
                                {!isEraserMode && displaySrc && ( 
                                    <img src={displaySrc} className="max-w-full max-h-full object-contain animate-in fade-in zoom-in-95 duration-500 pointer-events-none" alt="Hasil" /> 
                                )} 
                                {isEraserMode && ( 
                                    <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 bg-black/80 backdrop-blur px-4 py-2 rounded-full border border-white/10 flex items-center gap-4 animate-in slide-in-from-bottom-4 z-50"> 
                                        <div className="flex items-center gap-2"> 
                                            <span className="text-[8px] font-bold text-white uppercase opacity-40">Brush</span> 
                                            <input type="range" min="5" max="100" value={brushSize} onChange={e => setBrushSize(parseInt(e.target.value))} className="w-24 h-1 appearance-none bg-zinc-700 rounded-full accent-emerald-500" /> 
                                        </div> 
                                        <button onClick={() => { if(history.length > 1) { setHistory(prev => prev.slice(0, -1)); } }} className="text-white opacity-60 hover:opacity-100 transition-opacity"><RotateCcw size={14}/></button> 
                                    </div> 
                                )} 
                            </div> 
                        ) : ( 
                            <div className="h-full flex flex-col items-center justify-center opacity-20 space-y-4"> 
                                <Eraser size={80} strokeWidth={1} className="text-white" /> 
                                <div className="text-center text-white"> 
                                    <p className="text-sm font-bold uppercase tracking-[0.3em]">Editor Transparansi</p> 
                                    <p className="text-[10px] mt-2 uppercase tracking-tighter max-w-xs">AI akan menghapus background secara presisi dan membersihkan watermark secara otomatis.</p> 
                                </div> 
                            </div> 
                        )}
                        
                        {/* Overlay Mode Indicator */}
                        {result && !loading && (
                            <div className="absolute bottom-6 left-6 px-4 py-2 bg-black/60 backdrop-blur-md rounded-xl border border-white/10 text-[9px] font-black text-white uppercase tracking-widest pointer-events-none z-40">
                                {isEraserMode ? (
                                    <div className="flex items-center gap-2"><Brush size={12} className="text-emerald-400"/> Mode Penghapus</div>
                                ) : (
                                    <div className="flex items-center gap-2"><Move size={12} className="text-blue-400"/> Mode Geser & Zoom</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
