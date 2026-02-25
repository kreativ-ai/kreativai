
import React, { useState, useEffect } from 'react';
import { Upload, Trash2, Check, Archive, Camera, LayoutGrid } from 'lucide-react';
import { fileToBase64, cropImageBase64, fetchGemini, ANATOMY_SAFETY_PROMPT, GLOBAL_NEGATIVE_PROMPT } from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, ImageGallery, PreviewWithSave } from './UI';

// --- GENERIC HELPER TOOLS ---

export const GenericImageTool = ({ 
  showToast, 
  promptTemplate, 
  icon, 
  inputs = [], 
  fileRequired = false, 
  sampleCount = 2, 
  savedState, 
  onSaveState, 
  hideRatio = false, 
  themeColor, 
  isDarkMode, 
  ratioStr = "1:1", 
  featureName = "image-gen", 
  count: propCount, 
  buttonLabel = "Generate",
  hideUpload = false,
  maxCount = 4
}: any) => {
  const loading = savedState?.loading || false;
  const results = savedState?.results || [];

  const [file, setFile] = useState<any>(savedState?.file || null);
  const [textInputs, setTextInputs] = useState<any>(savedState?.textInputs || {});
  const [count, setCount] = useState(savedState?.count || propCount || sampleCount);
  const [ratio, setRatio] = useState(savedState?.ratio || ratioStr);
  const [gridCols, setGridCols] = useState(savedState?.gridCols || 2);

  // Initialize defaults
  useEffect(() => {
      const newInputs = { ...textInputs };
      let changed = false;
      inputs.forEach((inp: any) => {
          if (inp.type === 'selection-grid' && !newInputs[inp.key] && inp.options?.length > 0) {
              newInputs[inp.key] = inp.options[0].value;
              changed = true;
          }
          if (inp.type === 'checkbox' && newInputs[inp.key] === undefined) {
              newInputs[inp.key] = inp.defaultValue || false;
              changed = true;
          }
      });
      if (changed) setTextInputs(newInputs);
  }, []);

  useEffect(() => { 
      onSaveState && onSaveState({ file, textInputs, count, ratio, results, loading, gridCols }); 
  }, [file, textInputs, count, ratio, results, loading, gridCols]);

  const handleGenerate = async () => {
    if (fileRequired && !file && !hideUpload) return showToast("❌ Upload gambar wajib untuk fitur ini", true);
    // @ts-ignore
    if (!file && inputs.some(i => i.type === 'file' && i.required)) return showToast("❌ Upload gambar wajib", true);

    onSaveState({ loading: true, results: [] });
    
    try {
      let prompt = promptTemplate;
      Object.keys(textInputs).forEach(k => {
          if (typeof textInputs[k] !== 'boolean') {
            prompt = prompt.replace(`{${k}}`, textInputs[k] || '');
          }
      });

      // Append checkbox prompts
      inputs.forEach((inp: any) => {
        if (inp.type === 'checkbox' && textInputs[inp.key] === true && inp.promptAddition) {
            prompt += ` ${inp.promptAddition}`;
        }
      });

      if(!hideRatio && ratio !== 'original') prompt += ` Aspect ratio ${ratio}.`;
      
      prompt += ` ${ANATOMY_SAFETY_PROMPT} \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}`;

      const parts: any[] = [];
      if (file) {
        const effectiveRatio = hideRatio ? 'original' : ratio;
        const croppedBase64 = await cropImageBase64(file.base64, file.type, effectiveRatio);
        parts.push({ inlineData: { mimeType: file.type, data: croppedBase64 } });
      }
      parts.push({ text: prompt });

      const promises = Array(count).fill(null).map(async (_, i) => {
        await new Promise(r => setTimeout(r, i * 500));
        const res = await fetchGemini("gemini-2.5-flash-image", { 
            contents: [{ parts }], 
            generationConfig: { 
                imageConfig: { aspectRatio: ratio === 'original' ? '1:1' : ratio } 
            } 
        });
        return res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
      });
      
      const imgs = (await Promise.all(promises)).filter(Boolean);
      
      if (imgs.length > 0) {
          onSaveState({ loading: false, results: imgs });
      } else {
          throw new Error("Gagal generate.");
      }
    } catch (e: any) {
      onSaveState({ loading: false });
      showToast(`Error: ${e.message}`, true);
    }
  };

  const handleDownloadAll = async () => {
    if (!results || results.length === 0) return;
    showToast(`Mengunduh ${results.length} gambar...`, false);
    for (let i = 0; i < results.length; i++) {
        const link = document.createElement('a');
        link.href = `data:image/png;base64,${results[i]}`;
        link.download = `${featureName}_${new Date().getTime()}_${i + 1}.png`;
        link.click();
        await new Promise(resolve => setTimeout(resolve, 300));
    }
  };

  const containerClass = isDarkMode ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
  const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-${themeColor}-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-${themeColor}-500`;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="space-y-4">
          {!hideUpload && (
            <DragDropUpload onFileSelect={(f: any) => f.base64 ? setFile(f) : fileToBase64(f).then(setFile)} className={`file-upload-area h-48 flex flex-col items-center justify-center rounded-xl border-2 border-dashed hover:border-${themeColor}-500/50 ${isDarkMode ? 'bg-zinc-900 border-zinc-700' : 'bg-gray-50 border-gray-200'}`}>
              {file ? (
                <PreviewWithSave file={file} onSave={(msg: string, err: boolean) => showToast(msg, err)}>
                  <img src={`data:${file.type};base64,${file.base64}`} className="w-full h-full object-contain" />
                  <button onClick={(e) => {e.stopPropagation(); setFile(null);}} className="absolute top-2 right-2 p-2 bg-red-500 text-white rounded-full shadow-lg hover:bg-red-600 transition-all z-20 hover:scale-110" title="Hapus Gambar"><Trash2 size={16}/></button>
                </PreviewWithSave>
              ) : (
                <div className="flex flex-col items-center gap-2 text-gray-400">
                    {icon || <Upload size={24}/>}
                    <p className="text-xs font-bold">Upload Gambar {fileRequired ? '*' : ''}</p>
                </div>
              )}
            </DragDropUpload>
          )}
          {inputs.map((inp: any) => {
            if (inp.type === 'selection-grid') {
               const selectedVal = textInputs[inp.key] || (inp.options[0]?.value);
               const selectedOpt = inp.options.find((o:any) => o.value === selectedVal);
               
               return (
                 <div key={inp.key} className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">{inp.label}</label>
                    <div className="grid grid-cols-2 gap-2">
                        {inp.options.map((o: any) => {
                            const isSelected = selectedVal === o.value;
                            return (
                                <button 
                                    key={o.value} 
                                    onClick={() => setTextInputs({...textInputs, [inp.key]: o.value})}
                                    className={`text-left p-3 rounded-lg border text-xs font-bold transition-all relative overflow-hidden
                                        ${isSelected 
                                            ? `bg-${themeColor}-900/30 border-${themeColor}-500 text-${themeColor}-500 ring-1 ring-${themeColor}-500` 
                                            : isDarkMode ? 'bg-transparent border-zinc-700 text-gray-400 hover:bg-zinc-800' : 'bg-transparent border-gray-200 text-gray-600 hover:bg-gray-100'
                                        }`}
                                >
                                    {o.label}
                                </button>
                            );
                        })}
                    </div>
                    {selectedOpt && selectedOpt.desc && (
                        <div className={`p-3 rounded-lg text-xs leading-relaxed border mt-2 animate-in fade-in slide-in-from-top-1 duration-300 ${isDarkMode ? 'bg-black/20 border-zinc-800 text-gray-400' : 'bg-gray-50 border-gray-200 text-gray-600'}`}>
                            {selectedOpt.desc}
                        </div>
                    )}
                 </div>
               );
            }

            if (inp.type === 'checkbox') {
                const isChecked = textInputs[inp.key] === true;
                return (
                    <button 
                        key={inp.key}
                        onClick={() => setTextInputs({...textInputs, [inp.key]: !isChecked})}
                        className={`w-full p-3 rounded-lg border flex items-center justify-between transition-all group ${isChecked ? `bg-${themeColor}-900/30 border-${themeColor}-500` : isDarkMode ? 'bg-transparent border-zinc-700 hover:bg-zinc-800' : 'bg-transparent border-gray-200 hover:bg-gray-100'}`}
                    >
                        <span className={`text-xs font-bold uppercase tracking-wider ${isChecked ? `text-${themeColor}-500` : 'text-gray-500'}`}>{inp.label}</span>
                        <div className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${isChecked ? `bg-${themeColor}-500 border-${themeColor}-500` : 'border-gray-500 group-hover:border-gray-400'}`}>
                            {isChecked && <Check size={12} className="text-white"/>}
                        </div>
                    </button>
                )
            }

            return (
                <div key={inp.key}>
                {inp.label && <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">{inp.label}</label>}
                {inp.type === 'text' && <input value={textInputs[inp.key] || ""} placeholder={inp.placeholder} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} className={`w-full p-3 rounded-lg text-sm outline-none transition-all border ${inputClass}`} />}
                {inp.type === 'textarea' && <textarea value={textInputs[inp.key] || ""} placeholder={inp.placeholder} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} className={`w-full h-24 p-3 rounded-lg text-sm resize-none outline-none transition-all border ${inputClass}`} />}
                {inp.type === 'select' && (
                    <select value={textInputs[inp.key] || inp.defaultValue || ""} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} className={`w-full p-3 rounded-lg text-sm outline-none transition-all border ${inputClass}`}>
                    {inp.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                )}
                </div>
            );
          })}
          {!hideRatio && <RatioSelector ratio={ratio} onChange={setRatio} isDarkMode={isDarkMode} themeColor={themeColor} />}
          <CountSlider count={count} onChange={setCount} isDarkMode={isDarkMode} themeColor={themeColor} max={maxCount} />
          <button onClick={handleGenerate} disabled={loading} className={`w-full py-3 bg-${themeColor}-600 hover:bg-${themeColor}-700 text-white rounded-xl font-bold shadow-lg`}>{loading ? `Memproses...` : buttonLabel}</button>
        </div>
        <div className={`lg:col-span-2 rounded-xl border flex flex-col ${containerClass}`}>
          <div className={`p-4 border-b flex items-center justify-between ${isDarkMode ? 'border-zinc-800' : 'border-gray-200'}`}>
             <div className="flex items-center gap-4">
                 <div className="flex items-center gap-2">
                    {icon ? React.cloneElement(icon, { size: 18, className: `text-${themeColor}-500` }) : <Camera size={18} className={`text-${themeColor}-500`}/>}
                 </div>
                 <div className={`flex p-1 rounded-lg border items-center gap-1 ${isDarkMode ? 'bg-black border-zinc-800' : 'bg-gray-100 border-gray-200'}`}>
                    <LayoutGrid size={12} className="mx-1 opacity-40" />
                    {[1, 2, 3].map(n => (
                        <button 
                            key={n} 
                            onClick={() => setGridCols(n)} 
                            className={`w-7 h-7 flex items-center justify-center rounded-md text-[10px] font-bold transition-all ${gridCols === n ? `bg-${themeColor}-600 text-white shadow-sm` : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            {n}
                        </button>
                    ))}
                 </div>
             </div>
             {results && results.length > 0 && !loading && (
                <button onClick={handleDownloadAll} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all active:scale-95 shadow-sm bg-${themeColor}-600 hover:bg-${themeColor}-700 text-white`}>
                    <Archive size={12} /> Download Semua
                </button>
             )}
          </div>
          <div className="p-4 min-h-[400px]">
             <ImageGallery images={results} ratio={ratio} columns={gridCols} showToast={showToast} emptyIcon={icon} loading={loading} isDarkMode={isDarkMode} themeColor={themeColor} featureName={featureName} />
          </div>
        </div>
      </div>
    </div>
  );
};

export const GenericTextTool = ({ showToast, promptTemplate, inputs = [], icon, buttonLabel = "Generate", savedState, onSaveState, isDarkMode, themeColor }: any) => {
  const result = savedState?.result || "";
  const loading = savedState?.loading || false;

  const [textInputs, setTextInputs] = useState<any>(savedState?.textInputs || {});

  useEffect(() => { onSaveState && onSaveState({ textInputs }); }, [textInputs]);

  const handleGenerate = async () => {
    onSaveState({ loading: true });
    try {
      let prompt = promptTemplate;
      Object.keys(textInputs).forEach(k => prompt = prompt.replace(`{${k}}`, textInputs[k] || ''));
      const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts: [{ text: prompt }] }] });
      const txt = res?.text;
      if (txt) {
          onSaveState({ loading: false, result: txt });
      } else {
          throw new Error("No response");
      }
    } catch (e: any) {
      onSaveState({ loading: false });
      showToast(e.message, true);
    }
  };

  const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-${themeColor}-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-${themeColor}-500`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="space-y-4">
        {inputs.map((inp: any) => (
          <div key={inp.key}>
            <label className="text-xs font-bold uppercase tracking-wider block mb-1 opacity-70">{inp.label}</label>
            {inp.type === 'textarea' ? (
                <textarea value={textInputs[inp.key] || ""} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} placeholder={inp.placeholder} className={`w-full h-32 p-3 rounded-lg text-sm resize-none border outline-none ${inputClass}`} />
            ) : inp.type === 'select' ? (
                <select value={textInputs[inp.key] || inp.defaultValue || ""} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} className={`w-full p-3 rounded-lg text-sm border outline-none ${inputClass}`}>
                    {inp.options.map((o: any) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
            ) : (
                <input value={textInputs[inp.key] || ""} onChange={e => setTextInputs({...textInputs, [inp.key]: e.target.value})} placeholder={inp.placeholder} className={`w-full p-3 rounded-lg text-sm border outline-none ${inputClass}`} />
            )}
          </div>
        ))}
        <button onClick={handleGenerate} disabled={loading} className={`w-full py-3 bg-${themeColor}-600 hover:bg-${themeColor}-700 text-white rounded-xl font-bold shadow-lg flex items-center justify-center gap-2`}>
           {loading ? 'Memproses...' : <>{icon} {buttonLabel}</>}
        </button>
      </div>
      <div className={`lg:col-span-2 p-6 rounded-xl border min-h-[400px] whitespace-pre-wrap leading-relaxed ${isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-300' : 'bg-white border-gray-100 text-gray-800'}`}>
         {result || <div className="h-full flex items-center justify-center opacity-30 italic">Hasil akan muncul di sini...</div>}
      </div>
    </div>
  );
};