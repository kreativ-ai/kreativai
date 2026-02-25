
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { 
  X,
  Wand2,
  RefreshCw,
  Eye,
  Download,
  Copy,
  Pencil,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Camera,
  UploadCloud,
  Check,
  Save,
  Trash2,
  Maximize,
  Settings,
  ExternalLink,
  Loader2,
  Sparkles,
  Eraser,
  Undo,
  ImageIcon as ImageIconLucide,
  Smartphone,
  Square,
  RectangleVertical,
  RectangleHorizontal,
  Monitor,
  LayoutGrid,
  List,
  Tag,
  ScrollText
} from 'lucide-react';
import { fileToBase64 } from '../utils';

// --- ASSET LIBRARY HOOK ---
export const useAssetLibrary = () => {
  const [assets, setAssets] = useState<any[]>([]);
  
  const loadAssets = useCallback(() => {
    try {
      const saved = localStorage.getItem('imgen_assets');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) setAssets(parsed);
    } catch(e) { console.error(e); }
  }, []);

  useEffect(() => {
    loadAssets();
    const handleUpdate = () => loadAssets();
    window.addEventListener('imgen_assets_updated', handleUpdate);
    return () => window.removeEventListener('imgen_assets_updated', handleUpdate);
  }, [loadAssets]);

  const saveAsset = async (fileObj: any) => {
    try {
      const newAsset = { id: Date.now(), base64: fileObj.base64, type: fileObj.type, date: new Date().toISOString() };
      const saved = localStorage.getItem('imgen_assets');
      const current = saved ? JSON.parse(saved) : [];
      const updated = [newAsset, ...current].slice(0, 50); // Limit to 50
      localStorage.setItem('imgen_assets', JSON.stringify(updated));
      window.dispatchEvent(new Event('imgen_assets_updated'));
      return true;
    } catch (e) { return false; }
  };

  const deleteAsset = (id: number) => {
    const saved = localStorage.getItem('imgen_assets');
    const current = saved ? JSON.parse(saved) : [];
    const updated = current.filter((a: any) => a.id !== id);
    localStorage.setItem('imgen_assets', JSON.stringify(updated));
    window.dispatchEvent(new Event('imgen_assets_updated'));
    return true;
  };
  
  return { assets, saveAsset, deleteAsset, refresh: loadAssets };
};

// --- COMPONENTS ---

export const AiScannerOverlay = () => (
  <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden rounded-[inherit]">
    <div className="absolute top-0 left-0 w-full h-[2px] bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)] animate-[scan_3s_linear_infinite]"></div>
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-black uppercase tracking-[0.3em] text-emerald-500 animate-pulse whitespace-nowrap">
      scanning
    </div>
  </div>
);

export const Typewriter = ({ text, speed = 20, onComplete }: any) => {
  const [displayedText, setDisplayedText] = useState("");
  
  useEffect(() => {
    setDisplayedText("");
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText((prev) => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(timer);
        if(onComplete) onComplete();
      }
    }, speed);
    return () => clearInterval(timer);
  }, [text, speed]);

  return <span className="whitespace-pre-wrap">{displayedText}</span>;
};

export const AutoResizeTextArea = ({ value, onChange, placeholder, className, rows = 2 }: any) => {
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto'; // Reset height
            textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`; // Set to scrollHeight
        }
    }, [value]);

    return (
        <textarea
            ref={textareaRef}
            value={value}
            onChange={onChange}
            rows={rows}
            placeholder={placeholder}
            className={className}
        />
    );
};

export const CustomDropdown = ({ options, value, onChange, isDarkMode }: any) => {
    const [isOpen, setIsOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const selectedOption = options.find((opt: any) => opt.value === value) || options[0];

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative w-full" ref={containerRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-xs font-bold ${
                    isOpen ? 'border-emerald-500 ring-1 ring-emerald-500' : (isDarkMode ? 'border-zinc-700 bg-black/40 text-gray-200' : 'border-gray-200 bg-gray-50 text-gray-800')
                }`}
            >
                <span className="truncate">{selectedOption.label}</span>
                <List size={14} className="opacity-40" />
            </button>
            {isOpen && (
                <div className={`absolute z-[100] w-full mt-1 border rounded-lg shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200 ${isDarkMode ? 'bg-[#1a1a1a] border-zinc-700' : 'bg-white border-gray-200'}`}>
                    <ul className="max-h-60 overflow-y-auto custom-scrollbar">
                        {options.map((opt: any) => (
                            <li key={opt.value}>
                                <button
                                    onClick={() => {
                                        onChange(opt.value);
                                        setIsOpen(false);
                                    }}
                                    className={`w-full text-left px-4 py-2.5 text-[11px] font-medium transition-all ${
                                        value === opt.value 
                                            ? 'bg-emerald-600 text-white' 
                                            : isDarkMode ? 'text-gray-200 hover:bg-zinc-800' : 'text-gray-800 hover:bg-gray-100'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export const EditSceneModal = ({ isOpen, onClose, image, onConfirm, isProcessing }: any) => {
    const [instruction, setInstruction] = useState("");
    
    if (!isOpen) return null;

    return (
        <div 
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-sm p-4 animate-in fade-in"
          onClick={onClose}
        >
            <div 
              className="bg-zinc-900 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-zinc-800 flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
                <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black/40">
                    <h3 className="font-bold text-white flex items-center gap-2 text-sm uppercase tracking-wider"><Pencil size={16}/> Edit Gambar</h3>
                    <button onClick={onClose} className="p-1.5 rounded-xl hover:bg-white/10 transition-colors text-white"><X size={18}/></button>
                </div>
                <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar">
                    <div className="relative w-full flex items-center justify-center rounded-2xl overflow-hidden bg-black/20 border border-zinc-800 min-h-[200px]">
                        <img 
                          src={`data:image/png;base64,${image}`} 
                          className="max-w-full max-h-[50vh] object-contain" 
                          alt="Edit preview"
                        />
                    </div>
                    <div>
                        <label className="text-[10px] font-bold uppercase tracking-widest block mb-2 opacity-60 text-white">Instruksi Edit</label>
                        <textarea 
                            value={instruction} 
                            onChange={(e) => setInstruction(e.target.value)}
                            placeholder="Contoh: Ubah latar belakang menjadi pantai, ganti warna baju menjadi merah..."
                            className="w-full h-24 p-4 rounded-xl border bg-black/40 border-zinc-700 text-white text-xs resize-none outline-none focus:border-emerald-500 transition-all shadow-inner"
                        />
                    </div>
                    <button 
                        onClick={() => {
                          onConfirm(instruction);
                          setInstruction("");
                        }} 
                        disabled={!instruction || isProcessing}
                        className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg transition-all active:scale-95 uppercase tracking-widest text-xs"
                    >
                        {isProcessing ? <Loader2 size={18} className="animate-spin"/> : <Wand2 size={18}/>}
                        {isProcessing ? 'Memproses...' : 'Terapkan Perubahan'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export const AudioVisualizer = ({ isPlaying, isGenerating, audioRef }: any) => {
  const canvasRef = useRef<HTMLCanvasElement | any>(null);
  const animationRef = useRef<number | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    if (isPlaying && audioRef.current && !contextRef.current) {
        try {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            contextRef.current = new AudioContextClass();
            analyserRef.current = contextRef.current.createAnalyser();
            analyserRef.current.fftSize = 128; // Increased for better middle density
            analyserRef.current.smoothingTimeConstant = 0.8;
            
            if (!sourceRef.current) {
                sourceRef.current = contextRef.current.createMediaElementSource(audioRef.current);
                sourceRef.current.connect(analyserRef.current);
                analyserRef.current.connect(contextRef.current.destination);
            }
            
            const bufferLength = analyserRef.current.frequencyBinCount;
            dataArrayRef.current = new Uint8Array(bufferLength);
        } catch (e) {
            console.error("Audio Context Error", e);
        }
    }

    const draw = () => {
        ctx.clearRect(0, 0, rect.width, rect.height);
        
        const barWidth = 6;
        const gap = 3;
        const totalBars = Math.floor(rect.width / (barWidth + gap));
        const centerY = rect.height / 2;
        const centerX = rect.width / 2;

        // Build Gradient matching reference
        const gradient = ctx.createLinearGradient(0, 0, rect.width, 0);
        gradient.addColorStop(0, '#22d3ee');   // Cyan
        gradient.addColorStop(0.2, '#3b82f6'); // Blue
        gradient.addColorStop(0.4, '#a855f7'); // Purple
        gradient.addColorStop(0.5, '#ec4899'); // Pink (Center)
        gradient.addColorStop(0.6, '#a855f7'); // Purple
        gradient.addColorStop(0.8, '#3b82f6'); // Blue
        gradient.addColorStop(1, '#22d3ee');   // Cyan
        
        ctx.fillStyle = gradient;

        let data = new Uint8Array(totalBars);
        
        if (isGenerating) {
            // Processing pulse animation
            const time = Date.now() * 0.005;
            for (let i = 0; i < totalBars; i++) {
                const distanceFromCenter = Math.abs(i - totalBars / 2) / (totalBars / 2);
                const baseHeight = 10 + (1 - distanceFromCenter) * 30;
                const wave = Math.sin(time + i * 0.2) * 10;
                const h = baseHeight + wave;
                
                const x = centerX + (i - totalBars / 2) * (barWidth + gap);
                ctx.beginPath();
                ctx.roundRect(x, centerY - h/2, barWidth, h, 4);
                ctx.fill();
            }
        } else if (isPlaying && analyserRef.current && dataArrayRef.current) {
            analyserRef.current.getByteFrequencyData(dataArrayRef.current);
            const rawData = dataArrayRef.current;
            
            // Mirror and center logic: 
            // We want lower frequencies in the middle to make it "tall in the center" for most audio
            for (let i = 0; i < totalBars; i++) {
                const distanceFromCenter = Math.abs(i - totalBars / 2);
                // Map distance from center to frequency bin index (0 = center = low frequency)
                const binIndex = Math.floor(distanceFromCenter * (rawData.length / (totalBars / 2)));
                const val = rawData[binIndex] || 0;
                const percent = val / 255;
                const h = Math.max(4, percent * rect.height * 0.85);
                
                const x = centerX + (i - totalBars / 2) * (barWidth + gap);
                ctx.beginPath();
                ctx.roundRect(x, centerY - h/2, barWidth, h, 4);
                ctx.fill();
            }
        } else {
            // Idle waveform pattern
            for (let i = 0; i < totalBars; i++) {
                const dist = Math.abs(i - totalBars / 2) / (totalBars / 2);
                const h = 4 + (Math.cos(dist * Math.PI) + 1) * 15;
                const x = centerX + (i - totalBars / 2) * (barWidth + gap);
                ctx.globalAlpha = 0.2;
                ctx.beginPath();
                ctx.roundRect(x, centerY - h/2, barWidth, h, 4);
                ctx.fill();
                ctx.globalAlpha = 1.0;
            }
        }
        animationRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => { if (animationRef.current) cancelAnimationFrame(animationRef.current); };
  }, [isPlaying, isGenerating]);

  useEffect(() => {
      return () => { if (contextRef.current && contextRef.current.state !== 'closed') { contextRef.current.close(); } };
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full" />;
};

export const Toast = ({ message, isError, onClose, themeColor }: { message: string, isError?: boolean, onClose: () => void, themeColor: string }) => {
  useEffect(() => { const timer = setTimeout(onClose, 4000); return () => clearTimeout(timer); }, [onClose]);
  const bgColor = isError ? 'bg-red-600/90' : 'bg-emerald-600/90';
  return (
    <div className={`fixed top-6 left-1/2 -translate-x-1/2 px-6 py-3 rounded-xl shadow-2xl z-[100] flex items-center gap-3 animate-in slide-in-from-top-5 fade-in duration-300 backdrop-blur-md border border-white/10 ${bgColor} text-white`}>
      <span className="text-xs font-bold uppercase tracking-widest text-center whitespace-nowrap">{typeof message === 'string' ? message : 'Notifikasi'}</span>
      <button onClick={onClose} className="hover:bg-white/20 p-1 rounded-lg transition-colors"><X size={14}/></button>
    </div>
  );
};

export const MobileCoachmark = ({ onClose, themeColor }: { onClose: () => void, themeColor: string }) => (
  <div className="fixed top-[14px] left-[70px] z-[100] animate-in fade-in slide-in-from-left-5 duration-400 pointer-events-auto drop-shadow-xl">
    <div className={`absolute top-1/2 -translate-y-1/2 -left-1.5 w-3 h-3 rotate-45 transform bg-emerald-600`}></div>
    <div className={`flex items-center gap-2 px-3 py-2 rounded-lg shadow-sm text-white bg-emerald-600`}>
      <span className="text-xs font-bold whitespace-nowrap uppercase tracking-widest">Menu</span>
      <button onClick={onClose} className="p-0.5 hover:bg-white/20 rounded-lg transition-colors text-white/90 hover:text-white"><X size={14}/></button>
   </div>
  </div>
);

export const AssetLibraryModal = ({ isOpen, onClose, onSelect }: any) => {
  const { assets, deleteAsset, refresh } = useAssetLibrary();
  useEffect(() => { if (isOpen) refresh(); }, [isOpen, refresh]);
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in zoom-in-95">
      <div className="bg-zinc-900 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] border border-zinc-800">
        <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black/20">
          <h3 className="font-bold text-sm text-white flex items-center gap-2 uppercase tracking-widest"><FolderOpen size={18} className="text-emerald-500"/> Pustaka Aset</h3>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10 text-white transition-colors"><X size={20}/></button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-black/5">
          {assets.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 opacity-50 text-center text-white"><FolderOpen size={48} className="mb-2"/><p className="text-xs font-bold uppercase tracking-widest">Belum ada aset.</p></div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {assets.map(asset => (
                <div key={asset.id} className="relative group aspect-square rounded-xl overflow-hidden border border-zinc-800 bg-zinc-800 cursor-pointer hover:shadow-lg transition-all" onClick={() => { onSelect({ base64: asset.base64, type: asset.type, name: `Asset-${asset.id}` }); onClose(); }}>
                  <img src={`data:${asset.type};base64,${asset.base64}`} className="w-full h-full object-cover transition-transform duration-500" loading="lazy" />
                  <button onClick={(e) => { e.stopPropagation(); if(confirm('Hapus?')) deleteAsset(asset.id); }} className="absolute top-1 right-1 p-1.5 bg-red-600 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={12}/></button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PreviewWithSave = ({ file, children, onSave }: any) => {
  const { saveAsset } = useAssetLibrary();
  const [saved, setSaved] = useState(false);
  const handleSave = async (e: any) => {
    e.stopPropagation();
    if(file && await saveAsset(file)) { setSaved(true); setTimeout(() => setSaved(false), 2000); }
  };
  return (
    <div className="relative w-full h-full group flex items-center justify-center bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800">
        {children}
        {file && (
            <button onClick={handleSave} className={`absolute top-2 left-2 p-2 rounded-xl shadow-lg z-20 flex items-center gap-1.5 backdrop-blur-md transition-all ${saved ? 'bg-emerald-600 text-white' : 'bg-black/60 text-white hover:bg-emerald-600'}`}>
                {saved ? <Check size={14}/> : <Save size={14}/>}
                <span className={`text-[10px] font-bold uppercase tracking-widest ${saved ? 'block' : 'hidden group-hover:block'}`}>{saved ? 'Saved' : 'Save'}</span>
            </button>
        )}
    </div>
  );
};

export const SketchPad = ({ onChange, initialImage, isDarkMode }: any) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    
    useEffect(() => {
        const canvas = canvasRef.current;
        if (canvas && initialImage) {
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.onload = () => ctx?.drawImage(img, 0, 0);
            img.src = `data:image/png;base64,${initialImage}`;
        } else if (canvas && !initialImage) {
             const ctx = canvas.getContext('2d');
             if(ctx) {
                 ctx.fillStyle = "#ffffff";
                 ctx.fillRect(0,0, canvas.width, canvas.height);
             }
        }
    }, [initialImage]);

    const getPos = (e: any) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: (clientX - rect.left) * (canvas.width / rect.width),
            y: (clientY - rect.top) * (canvas.height / rect.height)
        };
    };

    const startDraw = (e: any) => {
        setIsDrawing(true);
        const { x, y } = getPos(e);
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#000000';
        }
    };

    const draw = (e: any) => {
        if (!isDrawing) return;
        e.preventDefault();
        const { x, y } = getPos(e);
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
            ctx.lineTo(x, y);
            ctx.stroke();
        }
    };

    const endDraw = () => {
        setIsDrawing(false);
        const canvas = canvasRef.current;
        if (canvas) {
            const base64 = canvas.toDataURL('image/png').split(',')[1];
            onChange(base64);
        }
    };

    const clearCanvas = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            onChange(null); 
        }
    };

    return (
        <div className="relative w-full aspect-square bg-white rounded-2xl overflow-hidden border border-zinc-700 shadow-inner group">
            <canvas
                ref={canvasRef}
                width={512}
                height={512}
                className="w-full h-full touch-none cursor-crosshair"
                onMouseDown={startDraw}
                onMouseMove={draw}
                onMouseUp={endDraw}
                onMouseLeave={endDraw}
                onTouchStart={startDraw}
                onTouchMove={draw}
                onTouchEnd={endDraw}
            />
            <button 
                onClick={(e) => { e.stopPropagation(); clearCanvas(); }} 
                className="absolute top-3 right-3 p-2.5 bg-zinc-100 hover:bg-red-100 text-zinc-600 hover:text-red-600 rounded-xl shadow-sm border border-zinc-200 transition-colors"
                title="Hapus Sketsa"
            >
                <Trash2 size={16} />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-zinc-100/80 backdrop-blur px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest text-zinc-500 pointer-events-none border border-zinc-200">
                Gambar ide logo di sini
            </div>
        </div>
    );
};

export const DragDropUpload = ({ onFileSelect, className, children }: any) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [showLib, setShowLib] = useState(false);
  
  const hasChildren = React.Children.count(children) > 0;

  return (
    <>
      <div 
        className={`relative group transition-all cursor-pointer ${className}`} 
        onClick={(e) => { 
          const target = e.target as HTMLElement;
          if (target.closest('.lib-btn-trigger')) return;
          inputRef.current?.click(); 
        }} 
        onDragOver={e=>e.preventDefault()} 
        onDrop={e=>{e.preventDefault(); if(e.dataTransfer.files[0]) onFileSelect(e.dataTransfer.files[0]);}}
      >
        <input 
          type="file" 
          ref={inputRef} 
          className="hidden" 
          accept="image/*" 
          onChange={e=>{
            if(e.target.files?.[0]) {
              onFileSelect(e.target.files[0]);
              e.target.value = '';
            }
          }} 
        />
        
        {hasChildren ? children : (
            <div className="flex flex-col items-center justify-center w-full h-full gap-3 p-2">
                <div className="flex items-center gap-4 z-10">
                    <button className="flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-zinc-800 border border-zinc-700 hover:border-emerald-500 text-zinc-400 hover:text-emerald-500 shadow-sm transition-all">
                        <UploadCloud size={24}/>
                        <span className="text-[8px] font-bold uppercase mt-1 tracking-widest">Upload</span>
                    </button>
                    <button onClick={(e)=>{e.stopPropagation(); setShowLib(true);}} className="lib-btn-trigger flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-zinc-800 border border-zinc-700 hover:border-emerald-500 text-zinc-400 hover:text-emerald-500 shadow-sm transition-all">
                        <FolderOpen size={24}/>
                        <span className="text-[8px] font-bold uppercase mt-1 tracking-widest">Pustaka</span>
                    </button>
                </div>
                <div className="text-center opacity-70 pointer-events-none mt-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest">Klik atau seret file</p>
                </div>
            </div>
        )}
      </div>
      <AssetLibraryModal isOpen={showLib} onClose={()=>setShowLib(false)} onSelect={(f: any)=>onFileSelect(f)}/>
    </>
  );
};

export const RatioSelector = ({ ratio, onChange, isDarkMode, themeColor, customOptions }: any) => {
  const options = customOptions || ['1:1', '3:4', '4:3', '9:16', '16:9'];
  const getIcon = (r: string) => {
    if (r === '1:1') return Square;
    if (r === '9:16' || r === '3:4') return RectangleVertical;
    if (r === '16:9' || r === '4:3') return RectangleHorizontal;
    return Square;
  };

  return ( 
    <div className="flex gap-2 w-full"> 
      {options.map((r: string) => {
        const IconComp = getIcon(r);
        return ( 
          <button 
            key={r} 
            onClick={() => onChange(r)} 
            className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-1.5 py-3 rounded-xl text-[9px] font-black border transition-all active:scale-95 
              ${ratio === r 
                ? `bg-emerald-600 text-white border-emerald-600 shadow-lg` 
                : isDarkMode ? `bg-transparent border-zinc-700 text-zinc-500 hover:bg-zinc-800` : `bg-transparent border-gray-200 text-gray-500 hover:bg-gray-100`
              }`}
          >
             <IconComp size={14} className={`${ratio === r ? 'text-white' : 'opacity-60'}`} />
             <span className="uppercase tracking-tighter">{r}</span>
          </button> 
        );
      })} 
    </div> 
  );
};

export const CountSlider = ({ count, onChange, isDarkMode, themeColor, min = 1, max = 10, label = "JUMLAH" }: any) => {
  return ( 
    <div className="mb-6"> 
      <div className="flex justify-between items-center mb-3"> 
        <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">{label}</label> 
        <span className="text-[11px] font-bold px-2.5 py-1 min-w-[32px] text-center rounded-lg border bg-zinc-800 border-zinc-700 text-white">
          {count}
        </span> 
      </div>
      <div className="flex items-center gap-4"> 
        <span className="text-[10px] font-bold opacity-30 text-white">{min}</span> 
        <div className="relative flex-1 h-6 flex items-center">
            <input 
              type="range" 
              min={min} 
              max={max} 
              value={count} 
              onChange={(e) => onChange(parseInt(e.target.value))} 
              className="w-full h-1.5 bg-zinc-800 rounded-full appearance-none cursor-pointer accent-emerald-500"
            /> 
        </div>
        <span className="text-[10px] font-bold opacity-30 text-white">{max}</span> 
      </div> 
    </div> 
  );
};

export const getAspectRatioClass = (r: string) => {
    if (!r || r === 'original') return 'aspect-auto';
    const parts = r.split(':');
    if (parts.length === 2) {
        return `aspect-[${parts[0]}/${parts[1]}]`;
    }
    switch(r) {
        case '16:9': return 'aspect-video';
        case '9:16': return 'aspect-[9/16]';
        case '3:4': return 'aspect-[3/4]';
        case '4:3': return 'aspect-[4/3]';
        case '1:1': return 'aspect-square';
        default: return 'aspect-auto';
    }
};

export const GenerationLoader = ({ ratio = '1:1' }: any) => {
  return (
    <div className={`relative rounded-[2rem] overflow-hidden bg-black/40 border border-zinc-800 flex flex-col items-center justify-center p-8 ${getAspectRatioClass(ratio)}`}>
       <div className="flex flex-col items-center gap-6">
           <div className="relative w-20 h-20 flex items-center justify-center">
               <div className="absolute inset-0 w-full h-full rounded-2xl bg-emerald-500/10 animate-pulse"></div>
               <Wand2 size={40} className="text-emerald-500 drop-shadow-[0_0_15px_rgba(16,185,129,0.5)]" />
           </div>
           <div className="text-center space-y-2">
               <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500 animate-pulse">Sedang memproses...</p>
               <div className="flex items-center justify-center gap-1.5 opacity-50">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce"></div>
                </div>
           </div>
       </div>
    </div>
  );
};

export const ImageGallery = ({ images, loading, captions, ratio = '1:1', isDarkMode, themeColor, columns = 2, showToast, emptyIcon, featureName = 'image', onEdit, onGenerateCaption, onGenerateScript, targetCount = 0 }: any) => {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const touchStartX = useRef(0);
  
  const download = (b64: string, i: number) => { 
    const now = new Date();
    const dateStr = String(now.getDate()).padStart(2, '0') + String(now.getMonth() + 1).padStart(2, '0') + String(now.getFullYear()).slice(-2);
    const timeStr = String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0');
    const cleanFeatureName = featureName.toLowerCase().replace(/\s+/g, '-');
    const filename = `${cleanFeatureName}_${dateStr}_${timeStr}.png`;
    const a = document.createElement('a'); 
    a.href = `data:image/png;base64,${b64}`; 
    a.download = filename; 
    a.click(); 
  };
  
  const handleNext = (e?: React.MouseEvent | React.TouchEvent) => { 
      if (e) e.stopPropagation();
      setPreviewIndex((prev) => (prev! + 1) % images.length); 
  };
  
  const handlePrev = (e?: React.MouseEvent | React.TouchEvent) => { 
      if (e) e.stopPropagation();
      setPreviewIndex((prev) => (prev! - 1 + images.length) % images.length); 
  };
  
  useEffect(() => {
      setZoomLevel(1);
      setPan({ x: 0, y: 0 });
  }, [previewIndex]);

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.5, 4));
  const handleZoomOut = () => {
      setZoomLevel(prev => {
          const next = Math.max(prev - 0.5, 1);
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
      });
  };

  const handlePointerDown = (e: React.PointerEvent) => {
      if (zoomLevel > 1) {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
          dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
      }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
      if (isDragging && zoomLevel > 1) {
          e.preventDefault();
          e.stopPropagation();
          setPan({
              x: e.clientX - dragStart.current.x,
              y: e.clientY - dragStart.current.y
          });
      }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
      setIsDragging(false);
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const handleTouchStart = (e: React.TouchEvent) => { 
      if (zoomLevel > 1) return;
      touchStartX.current = e.touches[0].clientX; 
  };
  
  const handleTouchEnd = (e: React.TouchEvent) => {
      if (zoomLevel > 1) return;
      const touchEndX = e.changedTouches[0].clientX;
      const diff = touchStartX.current - touchEndX;
      if (images.length > 1 && Math.abs(diff) > 50) {
          if (diff > 0) handleNext();
          else handlePrev();
      }
  };

  if ((!images || images.length === 0) && !loading) {
    return (
        <div className="w-full flex flex-col items-center justify-center opacity-25 space-y-6 animate-in fade-in duration-700 py-20 min-h-[300px]">
            <div className={`w-24 h-24 rounded-[2rem] bg-zinc-800 flex items-center justify-center border-2 border-zinc-700 shadow-2xl ${loading ? 'animate-soft-bounce opacity-100' : ''}`}>
                {emptyIcon ? (
                    React.cloneElement(emptyIcon as React.ReactElement<any>, { size: 40, className: `text-emerald-500` })
                ) : (
                    <Pencil size={40} className={`text-emerald-500`} />
                )}
            </div>
            <div className="text-center">
                <p className={`text-base font-black tracking-[0.2em] uppercase text-white`}>
                    Hasil akan muncul di sini
                </p>
                <p className="text-[10px] mt-2 max-w-xs opacity-50 font-bold uppercase tracking-tight mx-auto">Lengkapi konfigurasi di panel kiri untuk mulai menghasilkan visual profesional secara otomatis.</p>
            </div>
        </div>
    );
  }

  if ((!images || images.length === 0) && loading) {
    return (
        <div className="w-full h-full flex flex-col items-center justify-center min-h-[400px] space-y-6">
            <div className={`w-24 h-24 rounded-[2rem] bg-zinc-800 flex items-center justify-center border-2 border-zinc-700 shadow-2xl animate-soft-bounce`}>
                {emptyIcon ? (
                    React.cloneElement(emptyIcon as React.ReactElement<any>, { size: 40, className: `text-emerald-500` })
                ) : (
                    <Pencil size={40} className={`text-emerald-500`} />
                )}
            </div>
            <div className="text-center">
                <p className={`text-base font-black tracking-[0.2em] uppercase text-emerald-500 animate-pulse`}>
                    sedang memproses...
                </p>
                <div className="flex items-center justify-center gap-1 mt-2 opacity-40">
                    <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-1.5 h-1.5 bg-current rounded-full animate-bounce"></div>
                </div>
            </div>
        </div>
    );
  }

  return (
    <>
      <div className={`grid gap-8 w-full ${columns === 1 ? 'grid-cols-1' : columns === 3 ? 'grid-cols-1 md:grid-cols-3' : 'grid-cols-2'}`}>
        {images.map((img: string, i: number) => (
            <div key={i} className="relative group rounded-[2rem] overflow-hidden border border-zinc-800 bg-zinc-900 transition-all duration-300 hover:shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className={`relative w-full ${getAspectRatioClass(ratio)} flex flex-col bg-black/5`}>
                    {/* Floating buttons row */}
                    <div className="absolute top-2 left-2 md:top-4 md:left-0 md:right-0 z-20 flex md:justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none">
                        <div className="flex flex-col md:flex-row items-center gap-0.5 md:gap-1 p-0.5 md:p-1 bg-black/40 backdrop-blur-md rounded-xl md:rounded-2xl border border-white/10 shadow-2xl pointer-events-auto">
                            <button onClick={()=>setPreviewIndex(i)} className="p-1.5 md:p-2.5 hover:bg-emerald-600 text-white rounded-lg md:rounded-xl transition-all active:scale-95" title="Preview"><Eye className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]"/></button>
                            <button onClick={()=>download(img, i)} className="p-1.5 md:p-2.5 hover:bg-emerald-600 text-white rounded-lg md:rounded-xl transition-all active:scale-95" title="Download"><Download className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]"/></button>
                            {onEdit && <button onClick={()=>onEdit(i)} className="p-1.5 md:p-2.5 hover:bg-emerald-600 text-white rounded-lg md:rounded-xl transition-all active:scale-95" title="Edit AI"><Pencil className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]"/></button>}
                            {onGenerateCaption && <button onClick={()=>onGenerateCaption(img)} className="p-1.5 md:p-2.5 hover:bg-emerald-600 text-white rounded-lg md:rounded-xl transition-all active:scale-95" title="Buat Caption"><Tag className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]"/></button>}
                            {onGenerateScript && <button onClick={()=>onGenerateScript(img)} className="p-1.5 md:p-2.5 hover:bg-emerald-600 text-white rounded-lg md:rounded-xl transition-all active:scale-95" title="Buat Naskah Cerita"><ScrollText className="w-3.5 h-3.5 md:w-[18px] md:h-[18px]"/></button>}
                        </div>
                    </div>

                    <div className="flex-1 flex items-center justify-center overflow-hidden">
                        <img src={`data:image/png;base64,${img}`} className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105"/>
                    </div>
                </div>
                {captions && captions[i] && <div className="p-3 text-[10px] font-bold opacity-70 border-t border-zinc-800 text-white uppercase tracking-tighter">{captions[i]}</div>}
            </div>
        ))}
        {loading && targetCount > images.length && Array(targetCount - images.length).fill(0).map((_, idx) => (
            <GenerationLoader key={`loader-${idx}`} ratio={ratio} />
        ))}
      </div>
      {previewIndex !== null && (
          <div 
            className="fixed inset-0 z-[200] bg-black/95 flex items-center justify-center animate-in fade-in" 
            onClick={()=>{setPreviewIndex(null); setZoomLevel(1);}}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
              <div className="relative inline-flex items-center justify-center max-w-[100vw] max-h-[100vh] h-fit w-fit" onClick={e => e.stopPropagation()}>
                  <img 
                    src={`data:image/png;base64,${images[previewIndex]}`} 
                    className={`max-w-full max-h-screen object-contain shadow-2xl select-none bg-black block ${isDragging ? '' : 'transition-transform duration-200'}`}
                    style={{ 
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomLevel})`,
                        cursor: zoomLevel > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default'
                    }}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                  />
                  <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 z-10">
                      <div className="flex justify-between items-start pointer-events-auto">
                          <span className="bg-black/60 text-white text-xs font-bold px-3 py-1.5 rounded-full backdrop-blur-md border border-white/10 shadow-sm uppercase tracking-widest">
                              {previewIndex + 1} / {images.length}
                          </span>
                          <div className="flex gap-2">
                              <button className="text-white bg-black/60 hover:bg-emerald-600 p-2 rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-sm active:scale-95" onClick={handleZoomIn}><ZoomIn size={18} /></button>
                              <button className="text-white bg-black/60 hover:bg-emerald-600 p-2 rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-sm active:scale-95" onClick={handleZoomOut}><ZoomOut size={18} /></button>
                              <button className="text-white bg-black/60 hover:bg-emerald-600 p-2 rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-sm active:scale-95" onClick={()=>{setPreviewIndex(null); setZoomLevel(1);}}><X size={18} /></button>
                          </div>
                      </div>
                      
                      {images.length > 1 && (
                        <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 flex justify-between px-2 pointer-events-none hidden md:flex">
                            <button className="pointer-events-auto p-3 bg-black/60 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-lg active:scale-95" onClick={handlePrev}><ChevronLeft size={24}/></button>
                            <button className="pointer-events-auto p-3 bg-black/60 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-lg active:scale-95" onClick={handleNext}><ChevronRight size={24}/></button>
                        </div>
                      )}

                      <div className="flex justify-end pointer-events-auto">
                          <button className="p-2.5 bg-black/60 hover:bg-emerald-600 text-white rounded-xl backdrop-blur-md border border-white/10 transition-all shadow-sm active:scale-95" onClick={()=>download(images[previewIndex], previewIndex)}>
                              <Download size={20} />
                          </button>
                      </div>
                  </div>
              </div>
          </div>
      )}
    </>
  );
};