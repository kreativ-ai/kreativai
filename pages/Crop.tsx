import React, { useState, useEffect, useRef } from 'react';
import { Trash2, ImageIcon as ImageIconLucide, Loader2, Crop, Undo, Download } from 'lucide-react';
import { fileToBase64, cropImageBase64 } from '../utils';
import { DragDropUpload, RatioSelector } from '../components/UI';
import { SelectionBox } from '../components/SelectionBox';

export const CropTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [result, setResult] = useState<string | null>(savedState?.result || null);
    const [loading, setLoading] = useState(false);
    
    // Selection Box State
    const [box, setBox] = useState(savedState?.box || { x: 0, y: 0, w: 200, h: 200 });
    const [isDragging, setIsDragging] = useState(false);
    const [activeHandle, setActiveHandle] = useState<string | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const imageContainerRef = useRef<HTMLDivElement>(null);
    const [imageRect, setImageRect] = useState({ x: 0, y: 0, w: 0, h: 0 });

    useEffect(() => {
        if (file && containerRef.current) {
            const container = containerRef.current;
            const rParts = ratio.split(':');
            const R = parseInt(rParts[0]) / parseInt(rParts[1]);
            
            const img = new Image();
            img.onload = () => {
                const s = Math.min(container.clientWidth / img.width, container.clientHeight / img.height);
                const iw = img.width * s;
                const ih = img.height * s;
                const ix = (container.clientWidth - iw) / 2;
                const iy = (container.clientHeight - ih) / 2;
                setImageRect({ x: ix, y: iy, w: iw, h: ih });
                let w = iw * 0.8;
                let h = w / R;
                if (h > ih * 0.8) { h = ih * 0.8; w = h * R; }
                setBox({ x: (iw - w) / 2, y: (ih - h) / 2, w, h });
            };
            img.src = `data:${file.type};base64,${file.base64}`;
        }
    }, [file, ratio]);

    useEffect(() => { onSaveState && onSaveState({ file, ratio, result, box }); }, [file, ratio, result, box]);

    const handleCrop = async () => {
        if (!file || !containerRef.current) return;
        setLoading(true);
        try {
            const img = new Image();
            img.onload = async () => {
                const s = Math.min(imageRect.w / img.width, imageRect.h / img.height);
                const iw = img.width * s;
                const ih = img.height * s;
                const normX = box.x / iw;
                const normY = box.y / ih;
                const normW = box.w / iw;
                const normH = box.h / ih;
                const croppedBase64 = await cropImageBase64(file.base64, file.type, ratio, { x: normX, y: normY, w: normW, h: normH });
                setResult(croppedBase64);
                showToast("Berhasil di-crop!", false);
                setLoading(false);
            };
            img.src = `data:${file.type};base64,${file.base64}`;
        } catch (e: any) { showToast("Gagal crop: " + e.message, true); setLoading(false); }
    };

    const cardBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT: OPTIONS - Card container removed */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Unggah Foto</label>
                    <DragDropUpload onFileSelect={(f: any) => { setFile(null); setResult(null); fileToBase64(f).then(setFile); }} className={`h-40 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-gray-50/50'}`}>
                        {file ? ( <div className="relative w-full h-full group"><img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /><button onClick={(e) => {e.stopPropagation(); setFile(null); setResult(null);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-10"><Trash2 size={16}/></button></div> ) : ( <div className="flex flex-col items-center gap-3 text-gray-500 opacity-40"><ImageIconLucide size={32} /><p className="text-[10px] font-bold uppercase tracking-widest">Klik atau Drag</p></div> )}
                    </DragDropUpload>
                </div>
                <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">2. Pilih Rasio</label>
                    <RatioSelector ratio={ratio} onChange={(r: string) => { setRatio(r); setResult(null); }} isDarkMode={isDarkMode} themeColor="emerald" />
                </div>
                <div className="pt-2">
                    <button onClick={handleCrop} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-3xl font-bold shadow-2xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > {loading ? <Loader2 size={24} className="animate-spin" /> : <Crop size={18} />} <span className="text-sm tracking-wide uppercase">Terapkan Crop</span> </button>
                </div>
            </div>

            {/* RIGHT: PREVIEW */}
            <div className="lg:col-span-8 flex flex-col min-h-[500px]">
                <div className={`flex-1 rounded-[2.5rem] border ${cardBg} flex flex-col overflow-hidden shadow-2xl relative`}>
                    <div className="p-4 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/20">
                        <div className="flex items-center gap-4">
                            <Crop size={16} className="text-emerald-500" /><h3 className="text-sm font-bold">{result ? 'Hasil Crop Akhir' : 'Area Pemotongan'}</h3></div>
                        {result && ( <div className="flex gap-2"><button onClick={() => setResult(null)} className="flex items-center gap-2 px-4 py-2 bg-zinc-800 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all"><Undo size={14}/> Edit Ulang</button><button onClick={() => { const a = document.createElement('a'); a.href = `data:image/png;base64,${result}`; a.download = `cropped.png`; a.click(); }} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all shadow-lg"><Download size={14}/> Download</button></div> )}
                    </div>
                    <div className="flex-1 flex items-center justify-center bg-black/5 overflow-hidden p-0 relative">
                        {result ? ( <div className="w-full h-full p-8 md:p-12 flex items-center justify-center"><img src={`data:image/png;base64,${result}`} className="max-w-full max-h-full object-contain shadow-2xl rounded-2xl animate-in fade-in zoom-in-95 duration-700" alt="Cropped" /></div> ) : file ? (
                            <div ref={containerRef} className="w-full h-full relative flex items-center justify-center touch-none">
                                <div ref={imageContainerRef} className="relative transition-all duration-300" style={{ width: imageRect.w, height: imageRect.h }}>
                                    <img src={`data:${file.type};base64,${file.base64}`} className="w-full h-full object-contain pointer-events-none select-none" />
                                    <SelectionBox ratio={ratio} containerRef={imageContainerRef} box={box} setBox={setBox} isDragging={isDragging} setIsDragging={setIsDragging} activeHandle={activeHandle} setActiveHandle={setActiveHandle} />
                                </div>
                            </div>
                        ) : ( <div className="text-center opacity-20"><Crop size={64} className="mx-auto mb-4" /><p className="text-sm font-bold uppercase tracking-widest">Pilih foto untuk cropping</p></div> )}
                    </div>
                </div>
            </div>
        </div>
    );
};
