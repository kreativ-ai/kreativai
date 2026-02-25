
import React, { useState, useEffect, useRef } from 'react';
import { Box, Camera, Upload, Trash2, Loader2, Sparkles, Wand2, X, LayoutGrid, Archive, XCircle, Download, Check, ImageIcon as ImageIconLucide, PenTool } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, AutoResizeTextArea } from '../components/UI';

const MINIATURE_STYLES = [
    { 
        id: 'funko', 
        label: '🎎 Funko Pop', 
        desc: 'Ubah foto menjadi miniatur Funko Pop dengan kepala besar dan gaya lucu ikonik.',
        prompt: 'Transform this photo into a Funko Pop–style miniature figure. Big oversized head, small body, simplified facial features, vinyl toy material, cute proportions, front-facing pose, clean studio lighting, plain background, high clarity.'
    },
    { 
        id: 'amigurumi', 
        label: '🧶 Amigurumi', 
        desc: 'Jadikan foto versi boneka rajut imut dengan tekstur benang lembut handmade.',
        prompt: 'Convert this photo into an amigurumi crochet doll. Yarn texture, stitched details, handmade look, soft lighting, rounded shapes, cute proportions, pastel colors, cozy and charming style.'
    },
    { 
        id: 'keychain', 
        label: '🔑 Keychain', 
        desc: 'Buat foto menjadi gantungan kunci mini simpel dan mudah dikenali.',
        prompt: 'Turn this photo into a miniature keychain figure. Small scale, simplified shape, durable plastic or acrylic look, clean edges, centered object, product photo style, white background.'
    },
    { 
        id: 'emoji', 
        label: '😄 Stiker Emoji', 
        desc: 'Ubah foto menjadi stiker emoji ekspresif dengan warna cerah playful.',
        prompt: 'Transform this photo into an emoji sticker illustration. Bold outlines, expressive facial expression, bright colors, flat cartoon style, sticker cut shape, fun and playful mood.'
    },
    { 
        id: 'claymation', 
        label: '🧱 Claymation', 
        desc: 'Jadikan foto bergaya claymation dengan tekstur tanah liat realistis.',
        prompt: 'Transform this image into a stop-motion claymation character. Material: Plasticine clay. Style: Aardman animation style, knobby textures, fingerprints visible on clay, soft rounded edges, handcrafted look. The subject looks like a clay figure in a miniature set. High quality, 8k.'
    },
    { 
        id: 'bandai', 
        label: '🤖 Bandai', 
        desc: 'Ubah foto menjadi model kit Bandai bergaya anime detail presisi.',
        prompt: 'Transform this photo into a Bandai-style plastic model figure. Anime proportions, sharp edges, mechanical details, clean panel lines, premium toy look, studio lighting, high detail.'
    },
    { 
        id: 'lego', 
        label: '🧱 LEGO', 
        desc: 'Buat foto versi karakter LEGO dengan bentuk blocky ikonik.',
        prompt: 'Convert this photo into a LEGO minifigure style. Blocky proportions, plastic brick texture, simple face print, bright colors, toy photography setup, clean background.'
    },
    { 
        id: 'action_figure', 
        label: '🦸 Action Figure', 
        desc: 'Jadikan foto action figure realistis dengan pose dinamis dan detail tinggi.',
        prompt: 'Transform this photo into a realistic action figure. Articulated joints, dynamic pose, detailed costume, muscular sculpt, dramatic lighting, collectible toy appearance.'
    },
    { 
        id: 'pin', 
        label: '📌 Pin Enamel', 
        desc: 'Ubah foto menjadi desain pin enamel ilustratif dan rapi.',
        prompt: 'Turn this photo into an enamel pin design. Flat illustration style, bold outlines, solid colors, metal border, glossy enamel finish, clean and minimal look.'
    },
    { 
        id: 'tabletop', 
        label: '🎲 Tabletop', 
        desc: 'Buat foto menjadi miniatur tabletop detail untuk board game.',
        prompt: 'Transform this photo into a tabletop miniature figure. Small scale, detailed sculpt, painted resin style, fantasy board game aesthetic, neutral background, sharp focus.'
    },
    { 
        id: 'diorama', 
        label: '🏞️ Diorama', 
        desc: 'Jadikan foto miniatur diorama dengan lingkungan cerita mendalam.',
        prompt: 'Create a diorama scene based on this photo. Miniature scale, environmental details, storytelling composition, depth of field, cinematic lighting, realistic materials.'
    },
    { 
        id: 'papercraft', 
        label: '✂️ Papercraft', 
        desc: 'Ubah foto menjadi papercraft lipat dengan gaya kreatif.',
        prompt: 'Transform this image into a 3D layered papercraft art. Style: Paper cut-out illustration, layered depth, shadow depth between layers, textured construction paper. The subject is made of folded and cut paper. Origami aesthetic, clean edges, soft studio lighting.'
    },
    { 
        id: 'architecture', 
        label: '🏛️ Miniatur Arsitektur', 
        desc: 'Jadikan foto bangunan versi miniatur arsitektur presisi tinggi.',
        prompt: 'Transform this photo into an architectural scale model. Accurate proportions, realistic materials, clean presentation, studio lighting, professional architectural miniature style.'
    },
    { 
        id: 'isometric', 
        label: '📐 Isometric 3D', 
        desc: 'Ubah foto menjadi tampilan isometric 3D modern dan rapi.',
        prompt: 'Recreate this photo in isometric 3D style. Isometric angle, clean geometry, soft shadows, minimal textures, modern digital illustration, clear structure.'
    },
    { 
        id: 'custom', 
        label: '✏️ Kustom', 
        desc: '',
        prompt: ''
    }
];

const GLOBAL_NEG_MINIATURE = "low quality, blurry, out of focus, noisy image, pixelated, overexposed, underexposed, bad lighting, poor composition, cropped head, cut off object, duplicated face, extra limbs, extra fingers, deformed body, distorted proportions, asymmetric face, unnatural pose, melted shapes, broken anatomy, watermark, logo, text, caption, UI elements, frame, border, background clutter, messy scene, inconsistent style, uncanny face, realistic skin pores, hyperrealistic wrinkles, uneven eyes, crossed eyes, misaligned facial features, creepy expression, scary look, aged appearance, overly detailed skin, harsh shadows on face";

export const FotoMiniaturTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [selectedStyleId, setSelectedStyleId] = useState<string>(savedState?.selectedStyleId || 'funko');
    const [customPrompt, setCustomPrompt] = useState(savedState?.customPrompt || "");
    const [ratio, setRatio] = useState(savedState?.ratio || "1:1");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    
    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        onSaveState && onSaveState({ file, selectedStyleId, customPrompt, ratio, count, results, loading, gridCols });
    }, [file, selectedStyleId, customPrompt, ratio, count, results, loading, gridCols]);

    const getNegativePrompt = (styleId: string) => {
        let neg = GLOBAL_NEG_MINIATURE;
        if (['funko', 'lego', 'action_figure', 'bandai', 'keychain', 'tabletop'].includes(styleId)) {
            neg += ", realistic human scale, life-size proportions, photorealistic human skin, real clothing fabric, dust, scratches, broken toy, damaged surface, random accessories, incorrect materials";
        }
        if (['emoji', 'pin', 'isometric'].includes(styleId)) {
            neg += ", realistic shading, heavy gradients, complex textures, photo realism, uneven color fill, thin outlines, jagged edges, messy lineart, inconsistent stroke width";
        }
        if (styleId === 'papercraft') {
            neg += ", fabric texture, plastic material, metal surface, glossy finish, curved soft surfaces, realistic skin, rounded edges, digital smoothness, photorealistic";
        }
        if (styleId === 'claymation') {
            neg += ", cgi, 3d render, glossy plastic, smooth surface, digital painting, drawing, sketch, photorealistic, human skin texture";
        }
        if (styleId === 'diorama') {
            neg += ", empty environment, flat background, no depth, random props, oversized objects, incorrect scale, floating objects, unrealistic lighting direction";
        }
        if (styleId === 'architecture') {
            neg += ", warped perspective, bent walls, incorrect scale, realistic weather damage, graffiti, people, vehicles, modern objects, cluttered background";
        }
        return neg;
    };

    const handleGenerate = async () => {
        if (!file) return showToast("Upload foto terlebih dahulu!", true);
        if (selectedStyleId === 'custom' && !customPrompt.trim()) return showToast("Tentukan konsep miniatur kustom Anda!", true);
        
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();

        try {
            const styleObj = MINIATURE_STYLES.find(s => s.id === selectedStyleId);
            const basePrompt = selectedStyleId === 'custom' 
                ? `Transform this photo into: ${customPrompt}. Miniature scale, consistent visual style, clear subject, high detail, professional lighting, visually appealing result.`
                : (styleObj?.prompt || "");

            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [];
                const croppedBase64 = await cropImageBase64(file.base64, file.type, ratio);
                parts.push({ inlineData: { mimeType: file.type, data: croppedBase64 } });
                parts.push({ text: basePrompt + `\n\nNegative Prompt: ${getNegativePrompt(selectedStyleId)}` });
                
                const res = await fetchGemini("gemini-2.5-flash-image", { 
                    contents: [{ parts }], 
                    generationConfig: { imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } } 
                }, 3, abortControllerRef.current?.signal);
                
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });

            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) {
                onSaveState({ loading: false, results: imgs });
                triggerMobileFullscreen();
            } else {
                throw new Error("Gagal memproses gambar miniatur.");
            }
        } catch (e: any) {
            if (e.name !== 'AbortError') showToast(e.message, true);
            onSaveState({ loading: false });
        } finally {
            abortControllerRef.current = null;
        }
    };

    const inputClass = isDarkMode ? "bg-black border-zinc-700 text-gray-200 focus:border-emerald-500" : "bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500";
    const selectedStyle = MINIATURE_STYLES.find(s => s.id === selectedStyleId);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT: CONTROLS (FLATTENED) */}
            <div className="lg:col-span-5 space-y-6">
                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">1. Unggah Foto</label>
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-40 border-2 border-dashed rounded-3xl relative overflow-hidden flex flex-col items-center justify-center p-4 transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50'}`}>
                        {file ? ( <div className="relative w-full h-full group"> <PreviewWithSave file={file} onSave={showToast}> <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /> <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-1 right-1 p-1.5 bg-red-500 text-white rounded-xl shadow-lg hover:bg-red-600 transition-all z-20"><Trash2 size={14}/></button> </PreviewWithSave> </div> ) : ( <div className="text-center opacity-40 flex flex-col items-center"><Camera size={32} className="mb-2"/><p className="text-[10px] font-bold uppercase tracking-tight">Klik atau Drag Foto Utama</p></div> )}
                    </DragDropUpload>
                </div>

                <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">2. Pilih Gaya Miniatur</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[250px] overflow-y-auto custom-scrollbar p-1">
                        {MINIATURE_STYLES.map(s => (
                            <button 
                                key={s.id} 
                                onClick={() => setSelectedStyleId(s.id)} 
                                className={`px-3 py-3 rounded-xl border text-[10px] font-black transition-all active:scale-95 text-left truncate ${selectedStyleId === s.id ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-900/20' : isDarkMode ? 'bg-[#15181f] border-zinc-800 text-gray-400 hover:text-gray-200' : 'bg-white text-gray-600'}`}
                            >
                                {s.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[11px] font-bold uppercase tracking-widest opacity-80">3. {selectedStyleId === 'custom' ? 'Tulis Konsep Anda' : 'Deskripsi Gaya'}</label>
                    <AutoResizeTextArea 
                        value={selectedStyleId === 'custom' ? customPrompt : selectedStyle?.desc}
                        onChange={(e: any) => selectedStyleId === 'custom' ? setCustomPrompt(e.target.value) : null}
                        readOnly={selectedStyleId !== 'custom'}
                        placeholder={selectedStyleId === 'custom' ? "Contoh: Miniatur patung kristal es..." : "Deskripsi gaya terpilih..."}
                        className={`w-full p-4 rounded-2xl text-[11px] border outline-none resize-none transition-all leading-relaxed ${inputClass} ${selectedStyleId === 'custom' ? 'min-h-[100px] ring-2 ring-emerald-500/10' : 'bg-black/20 opacity-60 italic'}`}
                    />
                </div>

                <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" customOptions={['original', '1:1', '3:4', '9:16', '16:9']} />
                    <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={6} label="Jumlah" />
                    <button onClick={handleGenerate} disabled={loading || !file} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-3 transition-all active:scale-95 disabled:opacity-50`} > 
                        {loading ? <Loader2 className="animate-spin" size={24}/> : <Sparkles size={20}/>} 
                        <span className="text-sm tracking-wide uppercase">{loading ? 'Memproses...' : 'Buat Foto Miniatur'}</span> 
                    </button>
                    {loading && <button onClick={() => abortControllerRef.current?.abort()} className="w-full mt-2 py-2 bg-red-500/10 text-red-500 rounded-xl text-[10px] font-bold flex items-center justify-center gap-2"><XCircle size={14}/> Batalkan</button>}
                </div>
            </div>

            {/* RIGHT: RESULTS PANEL */}
            <div className="lg:col-span-7 flex flex-col h-full min-h-[500px]">
                <div className={`flex-1 rounded-[2.5rem] border ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-gray-100'} flex flex-col overflow-hidden shadow-2xl bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800' : 'border-gray-100'} flex items-center justify-between px-6 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Box size={18} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 bg-black`}>
                                {[1, 2, 3].map(n => ( <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500'}`} > {n} </button> ))}
                            </div>
                        </div>
                        {results.length > 0 && !loading && ( <button onClick={() => { results.forEach((img: string, i: number) => { const a = document.createElement('a'); a.href = `data:image/png;base64,${img}`; a.download = `min_${i+1}.png`; a.click(); }); }} className="flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold shadow-lg uppercase"> <Archive size={14}/> Download All </button> )}
                    </div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar bg-black/5 flex items-center justify-center">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="miniatur-ai" emptyIcon={<Box size={48}/>} targetCount={count} />
                    </div>
                </div>
            </div>
        </div>
    );
};
