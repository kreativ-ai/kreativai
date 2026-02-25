
import React, { useState, useEffect, useRef } from 'react';
import { 
  Monitor, LayoutGrid, Upload, Trash2, Camera, Loader2, Sparkles, 
  X, Check, ChevronRight, Archive, XCircle, Wand2, Package, 
  Printer, Palette, Globe, Instagram, MapPin, Settings2, ImageIcon
} from 'lucide-react';
import { 
  fileToBase64, cropImageBase64, fetchGemini, 
  GLOBAL_NEGATIVE_PROMPT, triggerMobileFullscreen 
} from '../utils';
import { 
  DragDropUpload, RatioSelector, CountSlider, ImageGallery, 
  PreviewWithSave, EditSceneModal 
} from '../components/UI';

const MOCKUP_CATEGORIES = [
  { id: 'product', label: 'Mockup Produk', icon: <Monitor size={16}/> },
  { id: 'packaging', label: 'Mockup Kemasan', icon: <Package size={16}/> },
  { id: 'print', label: 'Mockup Cetak', icon: <Printer size={16}/> },
  { id: 'branding', label: 'Mockup Branding', icon: <Palette size={16}/> },
  { id: 'digital', label: 'Mockup Digital', icon: <Globe size={16}/> },
  { id: 'social', label: 'Mockup Media Sosial', icon: <Instagram size={16}/> },
  { id: 'environment', label: 'Mockup Lingkungan', icon: <MapPin size={16}/> },
  { id: 'custom', label: 'Mockup Kustom', icon: <Settings2 size={16}/> },
];

const MOCKUP_TYPES: Record<string, string[]> = {
  product: ["T-shirt (Kaos)", "Hoodie", "Topi Baseball", "Smartphone Screen", "Laptop Screen"],
  packaging: ["Kotak Produk (Product Box)", "Kantong Kopi (Coffee Pouch)", "Botol Minuman", "Kaleng Soda", "Paper Cup"],
  print: ["Poster di Dinding", "Kartu Nama", "Brosur/Flyer", "Halaman Majalah", "Buku (Book Cover)"],
  branding: ["Mug Keramik", "Tote Bag", "Pena (Ballpoint)", "Stempel di Kertas", "Logo di Dinding Kantor"],
  digital: ["Tampilan Website di iMac", "Tampilan Aplikasi di iPhone", "Tampilan Website di Tablet", "Tampilan UI di beberapa perangkat (Responsive)"],
  social: ["Postingan Instagram di Layar HP", "Profil Facebook di Laptop", "Iklan Cerita (Story Ad)", "Thumbnail Video YouTube"],
  environment: ["Papan Iklan (Billboard) di Kota", "Poster di Halte Bus", "Logo 3D di Fasad Gedung", "Spanduk di Jalan Raya", "Layar Iklan Digital di Perkotaan"]
};

export const MockupTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    // --- STATE ---
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [selectedCat, setSelectedCat] = useState(savedState?.selectedCat || 'product');
    const [selectedType, setSelectedType] = useState(savedState?.selectedType || MOCKUP_TYPES['product'][0]);
    const [customType, setCustomType] = useState(savedState?.customType || "");
    const [refFile, setRefFile] = useState<any>(savedState?.refFile || null);
    const [instruction, setInstruction] = useState(savedState?.instruction || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);

    const [results, setResults] = useState<string[]>(savedState?.results || []);
    const [loading, setLoading] = useState(savedState?.loading || false);
    const abortControllerRef = useRef<AbortController | null>(null);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    // Sync State
    useEffect(() => {
        onSaveState && onSaveState({ 
            file, selectedCat, selectedType, customType, refFile, 
            instruction, ratio, count, gridCols, results, loading 
        });
    }, [file, selectedCat, selectedType, customType, refFile, instruction, ratio, count, gridCols, results, loading]);

    // Handle Category Change
    const handleCategoryChange = (catId: string) => {
        setSelectedCat(catId);
        if (catId !== 'custom') {
            setSelectedType(MOCKUP_TYPES[catId][0]);
        }
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Unggah desain/logo Anda terlebih dahulu!", true);
        if (selectedCat === 'custom' && !customType.trim() && !refFile) {
            return showToast("Isi jenis mockup kustom atau unggah gambar referensi!", true);
        }

        setLoading(true);
        setResults([]);
        abortControllerRef.current = new AbortController();

        try {
            const finalType = selectedCat === 'custom' ? customType : selectedType;
            
            let prompt = `Apply the design from the reference image into a photorealistic ${finalType} mockup.
            
            INSTRUCTIONS:
            - The main image provided is the user's design/logo.
            - Place this design perfectly on a ${finalType}.
            - Maintain the design's original colors, logo shape, and details.
            - Ensure realistic lighting, shadows, and fabric/surface textures.
            - Background should be professional and aesthetic.
            ${instruction ? `- Additional user instruction: ${instruction}` : ''}
            
            Visual style: High-end commercial product photography, 8k resolution, photorealistic.
            \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted design, low resolution, blurry edges.`;

            const parts: any[] = [
                { inlineData: { mimeType: file.type, data: file.base64 } }
            ];

            if (selectedCat === 'custom' && refFile) {
                parts.push({ inlineData: { mimeType: refFile.type, data: refFile.base64 } });
                prompt += `\n- Follow the layout and composition shown in the second reference image.`;
            }

            parts.push({ text: prompt });

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } 
                }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                setResults(imgs);
                triggerMobileFullscreen();
                showToast("Mockup berhasil dibuat!", false);
            } else throw new Error("Gagal memproses mockup.");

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

    const handleEditConfirm = async (instr: string) => {
        if (editingIndex === null) return;
        setIsEditingProcessing(true);
        try {
            const res = await fetchGemini("gemini-2.5-flash-image", {
                contents: [{ parts: [
                    { inlineData: { mimeType: 'image/png', data: results[editingIndex] } }, 
                    { text: `Edit this mockup: ${instr}. Keep the original logo/design consistent. Professional quality.` }
                ] }]
            });
            const imgData = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            if (imgData) {
                const updated = [...results];
                updated[editingIndex] = imgData;
                setResults(updated);
                setEditingIndex(null);
                showToast("Berhasil disempurnakan!", false);
            }
        } catch (e: any) { showToast(e.message, true); }
        finally { setIsEditingProcessing(false); }
    };

    const inputClass = isDarkMode ? "bg-zinc-800 border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-white border-gray-300 text-gray-900 focus:border-emerald-500";
    const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";

    const StepLabel = ({ num, text }: { num: number, text: string }) => (
        <div className="flex items-center gap-3 mb-4">
            <div className="w-6 h-6 rounded-full bg-emerald-600 flex items-center justify-center text-[10px] font-bold text-white">{num}</div>
            <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">{text}</span>
        </div>
    );

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full pb-10">
            {/* LEFT: CONTROLS */}
            <div className="lg:col-span-5 space-y-8">
                {/* 1. Unggah Desain */}
                <div className="space-y-3">
                    <StepLabel num={1} text="Unggah Desain / Logo Anda" />
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-48 border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-300'}`}>
                        {file ? (
                            <div className="relative w-full h-full group p-4">
                                <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain" />
                                <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-3 right-3 p-2 bg-red-500 text-white rounded-xl shadow-lg active:scale-90 transition-transform"><Trash2 size={16}/></button>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-gray-400 opacity-60">
                                <Upload size={32} />
                                <p className="text-[10px] font-bold uppercase tracking-widest">Pilih Desain Utama</p>
                            </div>
                        )}
                    </DragDropUpload>
                </div>

                {/* 2. Kategori */}
                <div className="space-y-3">
                    <StepLabel num={2} text="Pilih Kategori Mockup" />
                    <div className="grid grid-cols-2 gap-2">
                        {MOCKUP_CATEGORIES.map(cat => (
                            <button 
                                key={cat.id} 
                                onClick={() => handleCategoryChange(cat.id)}
                                className={`px-3 py-2.5 rounded-xl border flex flex-row items-center gap-2.5 transition-all active:scale-95 text-left min-w-0
                                    ${selectedCat === cat.id 
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                        : isDarkMode ? 'bg-[#151518] border-zinc-800 text-gray-500 hover:text-gray-300' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                            >
                                <span className={`shrink-0 ${selectedCat === cat.id ? 'text-white' : 'text-emerald-500'}`}>{cat.icon}</span>
                                <span className="text-[9px] font-bold uppercase tracking-tighter truncate leading-none">{cat.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* 3. Jenis Mockup */}
                <div className="space-y-3">
                    <StepLabel num={3} text="Pilih Jenis Mockup" />
                    {selectedCat === 'custom' ? (
                        <div className="space-y-5 animate-in fade-in slide-in-from-top-2">
                            <input 
                                value={customType} 
                                onChange={e => setCustomType(e.target.value)}
                                placeholder="Contoh: Tas belanja kertas mewah..."
                                className={`w-full p-4 rounded-2xl text-xs font-bold border outline-none ${inputClass}`}
                            />
                            <div className="flex items-center gap-4 py-2 opacity-30">
                                <div className="h-px flex-1 bg-current"></div>
                                <span className="text-[10px] font-black uppercase tracking-widest">ATAU</span>
                                <div className="h-px flex-1 bg-current"></div>
                            </div>
                            <div className="space-y-2">
                                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 ml-1">Unggah Referensi Gambar</label>
                                <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setRefFile)} className={`h-40 border-2 border-dashed rounded-[2rem] flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/20 border-zinc-800' : 'bg-gray-50 border-gray-300'}`}>
                                    {refFile ? (
                                        <div className="relative w-full h-full group p-4">
                                            <img src={`data:${refFile.type};base64,${refFile.base64}`} className="h-full w-full object-contain" />
                                            <button onClick={(e) => {e.stopPropagation(); setRefFile(null);}} className="absolute top-3 right-3 p-1.5 bg-red-500 text-white rounded-xl"><X size={14}/></button>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-2 text-gray-400 opacity-60 text-center px-4">
                                            <ImageIcon size={24} />
                                            <p className="text-[10px] font-bold uppercase">Ketuk untuk unggah referensi gambar</p>
                                        </div>
                                    )}
                                </DragDropUpload>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-wrap gap-2 animate-in fade-in slide-in-from-top-2">
                            {MOCKUP_TYPES[selectedCat]?.map(type => (
                                <button 
                                    key={type} 
                                    onClick={() => setSelectedType(type)}
                                    className={`py-2.5 px-4 rounded-xl border text-[11px] font-bold transition-all active:scale-95 flex items-center gap-2
                                        ${selectedType === type 
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md' 
                                            : isDarkMode ? 'bg-[#151518] border-zinc-800 text-gray-500 hover:text-gray-300' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                                >
                                    {selectedType === type && <Check size={14} />}
                                    {type}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* 4. Instruksi */}
                <div className="space-y-3">
                    <StepLabel num={4} text="Instruksi (Opsional)" />
                    <textarea 
                        value={instruction} 
                        onChange={e => setInstruction(e.target.value)}
                        placeholder="Contoh: Tambahkan bayangan, latar belakang putih..."
                        className={`w-full h-24 p-4 rounded-2xl text-xs resize-none border outline-none ${inputClass}`}
                    />
                </div>

                {/* 5. Rasio & Generate */}
                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <StepLabel num={5} text="Pilih Rasio" />
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                    <CountSlider count={count} onChange={setCount} min={1} max={4} label="Jumlah Variasi" isDarkMode={isDarkMode} themeColor="emerald" />
                    <div className="pt-2">
                        <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                            {loading ? <Loader2 size={24} className="animate-spin" /> : <Sparkles size={18} />} 
                            <span className="text-sm tracking-wide uppercase">Generate Mockup</span> 
                        </button>
                        {loading && (
                            <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                                <XCircle size={14}/> Batalkan Proses
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[3rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-5 px-8 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between`}>
                        <div className="flex items-center gap-4">
                            <Monitor size={20} className="text-emerald-500" />
                            <h3 className="text-sm font-bold uppercase tracking-wider">Hasil Studio Mockup</h3>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'} ml-4`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2].map(n => (
                                    <button 
                                        key={n} 
                                        onClick={() => setGridCols(n)} 
                                        className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`}
                                    >
                                        {n}
                                    </button>
                                ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && (
                            <button onClick={() => { results.forEach((r, i) => { const a = document.createElement('a'); a.href = `data:image/png;base64,${r}`; a.download = `mockup_${i+1}.png`; a.click(); }); }} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-xl active:scale-95">
                                <Archive size={14}/> DOWNLOAD
                            </button>
                        )}
                    </div>
                    <div className="flex-1 p-8 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery 
                            images={results} 
                            ratio={ratio} 
                            loading={loading} 
                            columns={gridCols} 
                            isDarkMode={isDarkMode} 
                            themeColor="emerald" 
                            featureName="mockup-ai" 
                            emptyIcon={<Monitor size={48} strokeWidth={1}/>} 
                            targetCount={count}
                            onEdit={setEditingIndex}
                        />
                    </div>
                </div>
            </div>

            <EditSceneModal 
                isOpen={editingIndex !== null} 
                onClose={() => setEditingIndex(null)} 
                image={editingIndex !== null ? results[editingIndex] : null} 
                onConfirm={handleEditConfirm} 
                isProcessing={isEditingProcessing} 
            />
        </div>
    );
};
