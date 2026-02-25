
import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Image as ImageIcon, Loader2, Zap, X, Trash2, XCircle, MoveHorizontal, Download, Undo2, CheckCircle2, Palette, Wand2 } from 'lucide-react';
import { fileToBase64, fetchGemini, triggerMobileFullscreen, cropImageBase64 } from '../utils';
import { DragDropUpload } from '../components/UI';

export const FixFotoTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [fixOptions, setFixOptions] = useState(savedState?.fixOptions || { hd: true, face: true, damage: false, color: false });
    const results = savedState?.results || [];
    const [loading, setLoading] = useState(savedState?.loading || false);
    const [sliderPos, setSliderPos] = useState(savedState?.sliderPos || 50);
    const [isResizing, setIsResizing] = useState(false);
    const [imgDimensions, setImgDimensions] = useState(savedState?.imgDimensions || { w: 0, h: 0 });

    const containerRef = useRef<HTMLDivElement>(null);
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ file, fixOptions, results, loading, sliderPos, imgDimensions });
    }, [file, fixOptions, results, loading, sliderPos, imgDimensions]);

    useEffect(() => {
        if (!file || !containerRef.current) return;
        
        const calculateDims = () => {
            const img = new Image();
            img.onload = () => {
                const containerW = (containerRef.current?.clientWidth || 800) - 32; 
                const containerH = (containerRef.current?.clientHeight || 600) - 32;
                const scale = Math.min(containerW / img.width, containerH / img.height);
                const newW = img.width * scale;
                const newH = img.height * scale;
                setImgDimensions({ w: newW, h: newH });
            };
            img.src = `data:${file.type};base64,${file.base64}`;
        };
        
        const timer = setTimeout(calculateDims, 100);
        return () => clearTimeout(timer);
    }, [file, results.length === 0]);

    const handleSliderMove = (e: any) => {
        if (!isResizing || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        setSliderPos(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Pilih foto terlebih dahulu!", true);
        
        setLoading(true); 
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        
        try {
            const resized = await cropImageBase64(file.base64, file.type, 'original');
            let taskDescription = "Restoration and Enhancement";
            let instructions = [];
            
            if (fixOptions.damage) {
                taskDescription = "Photo Restoration and Damage Repair";
                instructions.push("Aggressively repair all physical damage: remove scratches, cracks, tears, creases, white spots, and dust.");
                instructions.push("Inpaint missing areas seamlessly to match the surrounding content.");
            }
            if (fixOptions.color) {
                instructions.push("Colorization: If the image is black and white, colorize it with realistic, natural, and vibrant colors. If colored, fix fading and white balance.");
            }
            if (fixOptions.hd) {
                instructions.push("Super-Resolution: Upscale the image, sharpen details, enhance texture clarity, remove blur, and reduce noise.");
            }
            if (fixOptions.face) {
                instructions.push("Face Restoration: Reconstruct and sharpen facial features (eyes, nose, mouth) to be high-fidelity and photorealistic. Fix distorted faces.");
            }

            const prompt = `TASK: ${taskDescription}.\n\nINPUT: The attached image is the source.\n\nINSTRUCTIONS:\n${instructions.join('\n')}\n\nOUTPUT REQUIREMENT:\n- Generate a NEW image that applies these fixes.\n- Maintain the original composition and identity of the subjects.\n- The result must be a high-quality, 8k, professional photograph.\n- Do not simply output the original image. You must IMPROVE it.\n\nNegative: noise, blur, damage, scratches, cracks, low resolution, distorted, cartoon, painting.`;
            
            const parts = [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data: resized } }];
            const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }] }, 1, abortControllerRef.current.signal);
            const img = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;

            if (img) { 
                onSaveState({ results: [img], loading: false });
                setSliderPos(50); 
                triggerMobileFullscreen(); 
                showToast("Foto Berhasil Diperbaiki!", false); 
            } else {
                const textResponse = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.text)?.text;
                if (textResponse) {
                    showToast("AI gagal membuat gambar (merespon dengan teks). Coba lagi.", true);
                } else {
                    throw new Error("Gagal memproses gambar.");
                }
            }
        } catch (e: any) { 
            if (e.message !== 'Request cancelled') showToast(e.message, true); 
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
        showToast("Proses dibatalkan", false);
    };

    const containerBg = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    const OptionButton = ({ label, active, onClick, icon }: any) => (
        <button 
            onClick={onClick}
            className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all h-24 relative overflow-hidden group
                ${active 
                    ? `bg-${themeColor}-900/30 border-${themeColor}-500 text-${themeColor}-500` 
                    : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
        >
            <div className={`p-2 rounded-full ${active ? `bg-${themeColor}-500 text-white` : 'bg-zinc-200 dark:bg-zinc-700'}`}>
                {icon}
            </div>
            <span className="text-[10px] font-bold text-center leading-tight uppercase tracking-tighter">{label}</span>
            {active && <div className={`absolute top-2 right-2 w-2 h-2 rounded-full bg-${themeColor}-500 shadow-[0_0_5px_currentColor]`}></div>}
        </button>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* SIDEBAR */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-4">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Pilih Mode Perbaikan</label>
                    <div className="grid grid-cols-2 gap-3">
                        <OptionButton label="Restorasi Foto Rusak" active={fixOptions.damage} onClick={() => setFixOptions(p => ({...p, damage: !p.damage}))} icon={<Wand2 size={16}/>} />
                        <OptionButton label="Restorasi Warna" active={fixOptions.color} onClick={() => setFixOptions(p => ({...p, color: !p.color}))} icon={<Palette size={16}/>} />
                        <OptionButton label="Peningkatan Kualitas" active={fixOptions.hd} onClick={() => setFixOptions(p => ({...p, hd: !p.hd}))} icon={<Zap size={16}/>} />
                        <OptionButton label="Restorasi Wajah" active={fixOptions.face} onClick={() => setFixOptions(p => ({...p, face: !p.face}))} icon={<Sparkles size={16}/>} />
                    </div>
                    <button onClick={handleGenerate} disabled={loading || !file} className="w-full py-4 bg-emerald-600 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 mt-4">
                        {loading ? <Loader2 size={20} className="animate-spin" /> : <Zap size={18} />}
                        <span className="text-sm tracking-widest uppercase">{loading ? 'Memproses...' : 'Mulai Perbaiki'}</span>
                    </button>
                    {results.length > 0 && !loading && (
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => onSaveState({ results: [] })} className="py-2.5 rounded-xl border border-zinc-700 text-xs font-bold bg-zinc-800 text-gray-300 flex items-center justify-center gap-2"><Undo2 size={14}/> Ulang</button>
                            <button onClick={() => { const a = document.createElement('a'); a.href = `data:image/png;base64,${results[0]}`; a.download = `restoration_${Date.now()}.png`; a.click(); }} className="py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-lg"><Download size={14}/> Simpan</button>
                        </div>
                    )}
                    {loading && (
                        <button onClick={handleCancel} className="w-full mt-3 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2">
                            <XCircle size={14}/> Batalkan
                        </button>
                    )}
                </div>
            </div>

            {/* PREVIEW AREA */}
            <div className="lg:col-span-8 flex flex-col h-full">
                <div ref={containerRef} className={`flex-1 rounded-[3rem] border ${containerBg} relative overflow-hidden shadow-2xl bg-black/20 flex items-center justify-center p-4 lg:p-8 touch-none`} onMouseMove={handleSliderMove} onTouchMove={handleSliderMove} onMouseUp={() => setIsResizing(false)} onTouchEnd={() => setIsResizing(false)}>
                    {!file ? (
                        <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className="w-full h-full flex flex-col items-center justify-center gap-4 opacity-60">
                            <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center animate-in zoom-in duration-500">
                                <ImageIcon size={40} className="text-emerald-500" />
                            </div>
                            <p className="text-xs font-bold uppercase tracking-widest">Klik atau seret foto lama ke sini</p>
                        </DragDropUpload>
                    ) : (
                        <div className="relative group shadow-2xl rounded-2xl overflow-hidden bg-[#0a0a0c]" style={{ width: imgDimensions.w || '100%', height: imgDimensions.h || '400px' }}>
                            {results.length > 0 ? (
                                <div className="relative w-full h-full select-none overflow-hidden">
                                    <img src={`data:${file.type};base64,${file.base64}`} className="absolute inset-0 w-full h-full object-contain pointer-events-none" alt="Before" />
                                    <img src={`data:image/png;base64,${results[0]}`} className="absolute inset-0 w-full h-full object-contain pointer-events-none" style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }} alt="After" />
                                    <div className="absolute top-0 bottom-0 z-30 cursor-col-resize group/handle" style={{ left: `${sliderPos}%` }} onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }} onTouchStart={() => setIsResizing(true)}>
                                        <div className="absolute top-0 bottom-0 left-[-1px] w-[2px] bg-white shadow-xl"></div>
                                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 bg-white rounded-full shadow-2xl flex items-center justify-center transition-transform group-hover/handle:scale-110 active:scale-90">
                                            <MoveHorizontal size={20} className="text-black"/>
                                        </div>
                                    </div>
                                    <div className="absolute top-4 left-4 z-40 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">Sebelum</div>
                                    <div className="absolute top-4 right-4 z-40 bg-emerald-600/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black text-white uppercase tracking-widest border border-white/10 opacity-40 group-hover:opacity-100 transition-opacity">Setelah</div>
                                </div>
                            ) : (
                                <div className="relative w-full h-full">
                                    <img src={`data:${file.type};base64,${file.base64}`} className="w-full h-full object-contain" alt="Original" />
                                    <button onClick={e => {e.stopPropagation(); setFile(null);}} className="absolute top-3 right-3 p-2 bg-red-500 text-white rounded-xl shadow-lg hover:scale-110 transition-transform active:scale-95"><Trash2 size={16}/></button>
                                </div>
                            )}
                            {loading && (
                                <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-6 animate-in fade-in duration-300">
                                    <div className="relative w-16 h-16"><div className="absolute inset-0 border-4 border-emerald-500/20 rounded-full"></div><div className="absolute inset-0 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div><div className="absolute inset-0 flex items-center justify-center"><Zap size={24} className="text-emerald-500 animate-pulse" /></div></div>
                                    <div className="text-center space-y-2"><p className="text-white text-xs font-bold uppercase tracking-[0.2em] animate-pulse">Memperbaiki Foto...</p></div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
