
import React, { useState, useEffect, useRef } from 'react';
import { Palette, Sparkles, Loader2, Wand2, Camera, X, XCircle, LayoutGrid, Archive, Image as ImageIconLucide } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, triggerMobileFullscreen, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave, EditSceneModal } from '../components/UI';

const ART_STYLES = [
  { label: 'Cat Air', value: 'Watercolor Painting, soft bleeding colors' },
  { label: 'Impresionis', value: 'Impressionist Painting' },
  { label: 'Digital Art', value: 'Photorealistic Digital Art' },
  { label: 'Lukisan Minyak', value: 'Classic Oil Painting' },
  { label: 'Sketsa Pensil', value: 'Detailed Pencil Sketch' }
];

export const ArtAiTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState }: any) => {
    const [file, setFile] = useState<any>(savedState?.file || null);
    const [style, setStyle] = useState(savedState?.style || ART_STYLES[0].value);
    const [prompt, setPrompt] = useState(savedState?.prompt || '');
    const [ratio, setRatio] = useState(savedState?.ratio || "3:4");
    const [count, setCount] = useState(savedState?.count || 2);
    const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);
    const abortControllerRef = useRef<AbortController | null>(null);
    
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isEditingProcessing, setIsEditingProcessing] = useState(false);

    const loading = savedState?.loading || false;
    const results = savedState?.results || [];

    useEffect(() => {
        onSaveState && onSaveState({ file, style, prompt, ratio, count, gridCols, loading, results });
    }, [file, style, prompt, ratio, count, gridCols, loading, results]);

    const handleGenerate = async () => {
        if (!file) return showToast("Mohon unggah foto terlebih dahulu!", true);
        onSaveState({ loading: true, results: [] });
        abortControllerRef.current = new AbortController();
        try {
            const promptFinal = `Transform photo to art. Style: ${style}. Identity: Preserve subject likeness perfectly. ${prompt}. 8k, photorealistic details.`;
            const promises = Array(count).fill(null).map(async (_, i) => {
                await new Promise(r => setTimeout(r, i * 600));
                const parts: any[] = [{ text: promptFinal + `\n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}, distorted face, side features, different person.` }];
                const cropped = await cropImageBase64(file.base64, file.type, ratio);
                parts.push({ inlineData: { mimeType: file.type, data: cropped } });
                const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts }], generationConfig: { imageConfig: { aspectRatio: ratio } } }, 3, abortControllerRef.current?.signal);
                return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
            });
            const imgs = (await Promise.all(promises)).filter(Boolean);
            if (imgs.length > 0) { onSaveState({ loading: false, results: imgs }); triggerMobileFullscreen(); }
        } catch (e: any) { if (e.name !== 'AbortError') showToast(e.message, true); onSaveState({ loading: false }); } finally { abortControllerRef.current = null; }
    };

    const handleDownloadAll = async () => { for (let i = 0; i < results.length; i++) { const link = document.createElement('a'); link.href = `data:image/png;base64,${results[i]}`; link.download = `art_ai_${i + 1}.png`; link.click(); await new Promise(r => setTimeout(r, 300)); } };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start h-full">
            {/* LEFT: CONTROLS (Maximizing layout by removing card container) */}
            <div className="lg:col-span-4 space-y-6">
                <div className="space-y-6">
                    <DragDropUpload onFileSelect={(f: any) => fileToBase64(f).then(setFile)} className={`h-48 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center transition-all ${isDarkMode ? 'bg-black/40 border-zinc-800' : 'bg-gray-50 border-gray-200'}`}>
                        {file ? <img src={`data:${file.type};base64,${file.base64}`} className="h-full w-full object-contain p-2" /> : <Camera size={32} className="opacity-40" />}
                    </DragDropUpload>
                    <div className="grid grid-cols-2 gap-2"> 
                        {ART_STYLES.map(s => ( <button key={s.label} onClick={() => setStyle(s.value)} className={`p-2.5 rounded-xl border text-[10px] font-bold transition-all ${style === s.value ? 'bg-emerald-600 text-white' : 'bg-transparent border-zinc-800 text-gray-50'}`} > {s.label} </button> ))} 
                    </div>
                    <div className="space-y-4 pt-2 border-t border-zinc-800">
                        <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor="emerald" />
                        <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor="emerald" min={1} max={4} label="Jumlah" />
                        <button onClick={handleGenerate} disabled={loading || !file} className="w-full py-4 bg-emerald-600 text-white rounded-3xl font-bold shadow-xl">LUKIS SEKARANG</button>
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULTS - NEW DESIGN */}
            <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
                <div className={`flex-1 rounded-[2.5rem] border ${isDarkMode ? 'bg-black border-gray-500/50' : 'bg-white border-gray-500/50'} flex flex-col overflow-hidden shadow-2xl relative bg-black/20`}>
                    <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-900' : 'border-gray-100'} flex items-center justify-between px-8 bg-black/20`}>
                        <div className="flex items-center gap-4">
                            <Palette size={24} className="text-emerald-500"/>
                            <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-zinc-900 border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                                <LayoutGrid size={12} className="mx-1 opacity-40" />
                                {[1, 2, 3].map(n => <button key={n} onClick={() => setGridCols(n)} className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-emerald-600 text-white` : 'text-zinc-500 hover:text-zinc-300'}`} > {n} </button>)}
                            </div>
                        </div>
                        {results.length > 1 && !loading && ( <button onClick={handleDownloadAll} className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-[10px] font-bold uppercase shadow-xl"><Archive size={14}/> DOWNLOAD SEMUA</button> )}
                    </div>
                    <div className="flex-1 p-6 overflow-y-auto custom-scrollbar flex items-center justify-center bg-black/5">
                        <ImageGallery images={results} ratio={ratio} loading={loading} columns={gridCols} isDarkMode={isDarkMode} themeColor="emerald" featureName="art-ai" emptyIcon={<Palette />} onEdit={setEditingIndex} />
                    </div>
                </div>
            </div>
            <EditSceneModal isOpen={editingIndex !== null} onClose={() => setEditingIndex(null)} image={editingIndex !== null ? results[editingIndex] : null} onConfirm={() => {}} />
        </div>
    );
};
