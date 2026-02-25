import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Type, Palette, Layers, Plus, ArrowUp, ArrowDown, Move, Eye, 
  CheckCircle, Zap, Image as ImageIconLucide, Copy, Upload, Wand2, X, ChevronRight, ChevronLeft, Loader2, Star, Monitor, Heart,
  Box, Settings2, Wind, CloudRain, Coffee, Leaf, Gem, Film, LayoutGrid, Droplets, Aperture, FileText, Dices, PenTool, Maximize, Square, Sun, Moon, RectangleVertical, RectangleHorizontal, List, FolderDown,
  AlignLeft, AlignCenter, AlignRight, MoveVertical, PaintBucket, Type as TypeIcon, RefreshCw, LayoutTemplate, PanelTop, PanelBottom, MessageSquarePlus, Eclipse, Info,
  UserRound, Package, Fingerprint, MapPin, Home, Mountain, Camera, Smile, UserCheck, MonitorPlay, Hand, ScanSearch, Users, Activity, MoveHorizontal, Pipette, MousePointerClick,
  Archive, UploadCloud, ChevronDown, ChevronUp, XCircle, Highlighter, MoveDiagonal, Type as LetterCase, Sparkles, Download, Trash2, ShoppingBag, CheckCircle2, Columns
} from 'lucide-react';
import { 
  fileToBase64, fetchGemini, triggerMobileFullscreen, 
  PRODUCT_CONCEPTS, PRODUCT_MODEL_CONCEPTS, 
  CAROUSEL_DESIGN_CONCEPTS, CAROUSEL_LAYOUT_MODES, FONT_OPTIONS, CAROUSEL_TEMPLATES,
  iconMap, ANATOMY_SAFETY_PROMPT, GLOBAL_NEGATIVE_PROMPT, cropImageBase64 
} from '../utils';
import { DragDropUpload, RatioSelector, CountSlider, PreviewWithSave, AiScannerOverlay, AutoResizeTextArea, CustomDropdown } from '../components/UI';
import html2canvas from 'html2canvas';

export const CarouselGeneratorTool = ({ showToast, isDarkMode, themeColor, savedState, onSaveState, onNavigate }: any) => {
  // --- STATE MANAGEMENT ---
  const [productInfo, setProductInfo] = useState(savedState?.productInfo || {
    name: "", category: "", description: "", painPoint: "", benefit: "", additionalInstructions: "", targetAudience: "Umum", purpose: "Edukasi"
  });
  const [imageFile, setImageFile] = useState<any>(savedState?.imageFile || null);
  const [imagePreview, setImagePreview] = useState(savedState?.imagePreview || null);
  const [modelFile, setModelFile] = useState<any>(savedState?.modelFile || null);
  const [modelPreview, setModelPreview] = useState(savedState?.modelPreview || null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [recommendedStyles, setRecommendedStyles] = useState<string[]>(savedState?.recommendedStyles || []);
  const [structure, setStructure] = useState(savedState?.structure || {
    template: CAROUSEL_TEMPLATES[0].value, 
    slideCount: 3
  });
  const [visual, setVisual] = useState(savedState?.visual || {
    layoutMode: "text_top", aspectRatio: "4:5", textDensity: 2, fontPairing: "Modern Sans"
  });
  const [textStyle, setTextStyle] = useState(savedState?.textStyle || {
      scale: 1, 
      verticalPos: 50, 
      align: 'left', 
      color: 'auto', 
      outline: false, 
      shadow: false, 
      fontFamily: FONT_OPTIONS[0].value, 
      width: 80, 
      horizontalPos: 50,
      letterSpacing: 0,
      lineHeight: 1.2,
      isBold: true
  });
  
  // Multi-Concept Selection States
  const [selectedConcepts, setSelectedConcepts] = useState<any[]>(savedState?.selectedConcepts || [{ id: 'white_studio', label: 'Studio Putih', desc: 'Latar putih bersih, pencahayaan merata.' }]);
  const [isMultiMode, setIsMultiMode] = useState(savedState?.isMultiMode || false);
  const [lastClickedConcept, setLastClickedConcept] = useState<any>(savedState?.lastClickedConcept || selectedConcepts[0]);
  
  const [showFullConcepts, setShowFullConcepts] = useState(false);
  const [refStyleFile, setRefStyleFile] = useState<any>(savedState?.refStyleFile || null);
  const [customConceptPrompt, setCustomConceptPrompt] = useState(savedState?.customConceptPrompt || "");
  const [recommendedIds, setRecommendedIds] = useState<string[]>(savedState?.recommendedIds || []);

  const [slides, setSlides] = useState<any[]>(savedState?.slides || []);
  const [activeSlideIndex, setActiveSlideIndex] = useState(savedState?.activeSlideIndex || 0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStatus, setProgressStatus] = useState("");
  const [rewritingState, setRewritingState] = useState<{index: number, field: string | null}>({ index: -1, field: null });
  const [captions, setCaptions] = useState<string[]>(savedState?.captions || []);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [transferData, setTransferData] = useState<string | null>(savedState?.transferData || null);
  
  const touchStart = useRef<number | null>(null);
  const touchEnd = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  const selectedPresetsCount = selectedConcepts.filter(c => !['random', 'ref_image', 'custom'].includes(c.id)).length;
  const isPresetMode = selectedConcepts.length > 0 && !['random', 'ref_image', 'custom'].includes(selectedConcepts[0]?.id);

  useEffect(() => {
    if (isMultiMode && selectedConcepts.length > 1) {
        setStructure(prev => ({ ...prev, slideCount: selectedConcepts.length }));
    }
  }, [selectedConcepts.length, isMultiMode]);

  useEffect(() => {
    onSaveState && onSaveState({ 
        productInfo, imageFile, imagePreview, modelFile, modelPreview, recommendedStyles, 
        structure, visual, textStyle, slides, activeSlideIndex, captions,
        selectedConcepts, isMultiMode, lastClickedConcept, refStyleFile, customConceptPrompt, recommendedIds, transferData
    });
  }, [productInfo, imageFile, imagePreview, modelFile, modelPreview, recommendedStyles, structure, visual, textStyle, slides, activeSlideIndex, captions, selectedConcepts, isMultiMode, lastClickedConcept, refStyleFile, customConceptPrompt, recommendedIds, transferData]);

  useEffect(() => {
      return () => {
          if (abortControllerRef.current) {
              abortControllerRef.current.abort();
          }
      };
  }, []);

  const activeDesignConcepts = useMemo(() => {
      return modelPreview ? PRODUCT_MODEL_CONCEPTS : CAROUSEL_DESIGN_CONCEPTS;
  }, [modelPreview]);

  const hasModelInput = useMemo(() => !!modelPreview, [modelPreview]);

  const getPromptFromStyleId = (styleId: string) => {
      const conceptsList = modelPreview ? PRODUCT_MODEL_CONCEPTS : CAROUSEL_DESIGN_CONCEPTS;
      for (const group of conceptsList) {
          const found = group.items.find(item => item.id === styleId);
          if (found) return found.prompt;
      }
      return "";
  };

  const determineRecommendations = (category: string) => {
      const cat = String(category).toLowerCase();
      let recs: string[] = [];
      if (cat.includes('food') || cat.includes('makanan') || cat.includes('minuman')) {
          recs = ['kitchen_cozy', 'urban_cafe', 'flatlay', 'pastel_color', 'water_splash'];
      } else if (cat.includes('tech') || cat.includes('gadget')) {
          recs = ['neon_cyber', 'floating', 'concrete_grey', 'white_studio', 'luxury_reflect'];
      } else if (cat.includes('beauty') || cat.includes('skincare')) {
          recs = ['podium_minimal', 'water_splash', 'pastel_color', 'soft_shadow', 'luxury_reflect'];
      } else if (cat.includes('fashion')) {
          recs = ['street_style', 'golden_hour', 'white_studio', 'duo_tone', 'concrete_grey'];
      } else {
          recs = ['white_studio', 'podium_minimal', 'golden_hour', 'luxury_reflect', 'flatlay'];
      }
      return recs;
  };

  const determineModelRecommendations = (category: string) => {
      const cat = String(category).toLowerCase();
      let recs: string[] = [];
      if (cat.includes('fashion')) {
          recs = ['lookbook', 'urban', 'pro_studio', 'daily_sol', 'influencer'];
      } else if (cat.includes('beauty')) {
          recs = ['beauty_closeup', 'satisfaction', 'hand_frame', 'pro_studio', 'ugc_selfie'];
      } else if (cat.includes('sport')) {
          recs = ['sporty', 'energetic', 'live_action', 'explorer', 'focus'];
      } else if (cat.includes('food')) {
          recs = ['satisfaction', 'homey', 'relaxing', 'hand_frame', 'close_int'];
      } else {
          recs = ['live_action', 'daily_sol', 'pro_studio', 'hand_frame', 'influencer'];
      }
      return recs;
  };

  const getContrastColor = (hexColor: string) => {
      const r = parseInt(hexColor.substr(1, 2), 16);
      const g = parseInt(hexColor.substr(3, 2), 16);
      const b = parseInt(hexColor.substr(5, 2), 16);
      const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
      return (yiq >= 128) ? '#000000' : '#FFFFFF';
  };

  const getResolvedTextColor = () => {
      if (textStyle.color === 'auto') {
          return visual.layoutMode === 'text_top' ? '#000000' : '#FFFFFF';
      }
      return textStyle.color;
  };

  const handleLayoutChange = (modeId: string) => {
      setVisual(prev => ({ ...prev, layoutMode: modeId }));
      if (modeId === 'text_top') {
          setTextStyle(prev => ({ ...prev, verticalPos: 15, align: 'left', color: 'auto' })); 
      } else if (modeId === 'text_bottom') {
          setTextStyle(prev => ({ ...prev, verticalPos: 85, align: 'left', color: 'auto' })); 
      } else {
          setTextStyle(prev => ({ ...prev, verticalPos: 50, align: 'center', color: 'auto' }));
      }
  };

  const getSlideStyle = () => {
    switch (visual.aspectRatio) {
        case "1:1": return { ratioClass: "aspect-square" };
        case "4:5": return { ratioClass: "aspect-[4/5]" };
        case "9:16": return { ratioClass: "aspect-[9/16]" };
        case "3:4": return { ratioClass: "aspect-[3/4]" };
        case "4:3": return { ratioClass: "aspect-[4/3]" };
        default: return { ratioClass: "aspect-[4/5]" };
    }
  };
  
  const getExportHeight = () => {
      const w = 1080;
      switch(visual.aspectRatio) {
          case "1:1": return 1080;
          case "4:5": return 1350;
          case "9:16": return 1920;
          case "3:4": return 1440;
          case "4:3": return 810;
          default: return 1350;
      }
  }

  const addNewSlide = () => {
    const newSlide = {
        title: "Slide Baru", body: "Tulis konten slide anda di sini.", image: imagePreview, isLoading: false, cta: { enabled: false, text: "Beli Sekarang" }
    };
    const updatedSlides = [...slides, newSlide];
    setSlides(updatedSlides);
    setActiveSlideIndex(updatedSlides.length - 1);
    showToast("Slide baru ditambahkan!", false);
  };

  const updateSlideCTA = (index: number, field: string, value: any) => {
    setSlides(prev => prev.map((slide, i) => {
        if (i !== index) return slide;
        const currentCta = slide.cta || { enabled: false, text: "Beli Sekarang" };
        return { ...slide, cta: { ...currentCta, [field]: value } };
    }));
  };

  const moveSlide = (index: number, direction: number) => {
    const newSlides = [...slides];
    if (direction === -1 && index > 0) {
      [newSlides[index], newSlides[index - 1]] = [newSlides[index - 1], newSlides[index]];
      setActiveSlideIndex(index - 1);
    } else if (direction === 1 && index < newSlides.length - 1) {
      [newSlides[index], newSlides[index + 1]] = [newSlides[index + 1], newSlides[index]];
      setActiveSlideIndex(index + 1);
    }
    setSlides(newSlides);
  };

  const removeSlide = (index: number) => {
    const newSlides = slides.filter((_, i) => i !== index);
    setSlides(newSlides);
    if (activeSlideIndex >= newSlides.length) setActiveSlideIndex(Math.max(0, newSlides.length - 1));
    else if (index < activeSlideIndex) setActiveSlideIndex(activeSlideIndex - 1);
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
    }
    setIsGenerating(false);
    showToast("Proses dibatalkan", false);
  };

  const handleManualDetection = async () => {
    if (!imageFile) return;
    setIsAnalyzing(true);
    try {
        const prompt = `Analisis gambar produk ini. Identifikasi detail berikut dan terjemahkan ke Bahasa Indonesia: 
        1. name (Nama Produk/Brand) 
        2. description (Deskripsi singkat 1-2 kalimat) 
        3. problem (Masalah konsumen yang diselesaikan produk ini) 
        4. benefit (Keunggulan utama produk)
        5. category (Kategori Produk). 
        
        Jawab HANYA dalam format JSON valid dengan key: name, description, problem, benefit, category.`;
        
        const res = await fetchGemini("gemini-3-flash-preview", {
            contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: imageFile.type, data: imageFile.base64 } }] }],
            generationConfig: { responseMimeType: "application/json" }
        });
        const details = JSON.parse(res?.text || "{}");
        if (details) {
            setProductInfo(prev => ({ 
                ...prev, 
                name: String(details.name || ""), 
                description: String(details.description || ""), 
                painPoint: String(details.problem || ""), 
                benefit: String(details.benefit || ""), 
                category: String(details.category || "") 
            }));
            setShowFullConcepts(true);
            showToast("Deteksi AI Selesai!", false);
        }
    } catch (error) { 
        console.error("Error", error); 
        showToast("Gagal melakukan deteksi AI.", true);
    } finally { setIsAnalyzing(false); }
  };
  
  const generateSingleCarouselSlide = async (slideNumber: number, slideText: string, styleId: string, aspectRatio: string, base64Original: string, mimeType: string, signal?: AbortSignal) => {
    try {
        let stylePrompt = getPromptFromStyleId(styleId);
        if (styleId === 'custom') stylePrompt = customConceptPrompt || "Professional product photography";
        if (styleId === 'creation_process') stylePrompt = "Documentary style photography showing the manufacturing or creation process of the product. Hands of a craftsman, workshop environment, raw materials, tools, professional lighting, behind the scenes vibe.";
        
        const layoutConfig = CAROUSEL_LAYOUT_MODES.find(l => l.id === visual.layoutMode) || CAROUSEL_LAYOUT_MODES[0];
        const croppedBase64 = await cropImageBase64(base64Original, mimeType, aspectRatio, undefined);

        let designPrompt = `VISUAL STYLE: ${stylePrompt}. 
        Subject: ${productInfo.name} (${productInfo.category}). 
        Slide Context: ${slideNumber}. 
        CRITICAL LAYOUT: ${layoutConfig.prompt}. 
        REQUIREMENTS: Product must be the main focus, 8k resolution, seamless background. 
        Ensure the style matches the description perfectly. ${ANATOMY_SAFETY_PROMPT}
        \n\nNegative Prompt: ${GLOBAL_NEGATIVE_PROMPT}`;

        const contentParts: any[] = [{ text: designPrompt }, { inlineData: { mimeType: mimeType, data: croppedBase64 } }];
        if (modelPreview && modelFile) {
             const modelBase64 = modelFile.base64;
             contentParts.push({ text: "Use this model as reference:" });
             contentParts.push({ inlineData: { mimeType: modelFile.type, data: modelBase64 } });
        }
        
        if (styleId === 'ref_image' && refStyleFile) {
             contentParts.push({ text: "Follow the style of this reference image:" });
             contentParts.push({ inlineData: { mimeType: refStyleFile.type, data: refStyleFile.base64 } });
        }

        const res = await fetchGemini("gemini-2.5-flash-image", { contents: [{ parts: contentParts }], generationConfig: { imageConfig: { aspectRatio: aspectRatio } } }, 3, signal);
        const generatedBase64 = res?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData)?.inlineData?.data;
        if (!generatedBase64) throw new Error("No image data");
        return `data:image/jpeg;base64,${generatedBase64}`;
    } catch (error) { return null; }
  };

  const analyzeImageAndGenerateScript = async (base64Data: string, mimeType: string) => {
    try {
        const prompt = `Product: ${productInfo.name}. Desc: ${productInfo.description}. Problem: ${productInfo.painPoint}. Benefit: ${productInfo.benefit}. Additional Info: ${productInfo.additionalInstructions}. Create carousel script (${structure.slideCount} slides) using structure: ${structure.template}. Target Audience: ${productInfo.targetAudience}. Purpose: ${productInfo.purpose}. IMPORTANT: All output text MUST be in Indonesian. Format JSON array: [{ "title": "Headline (Max 6 words)", "body": "Body text (Max 15 words)" }].`;
        const res = await fetchGemini("gemini-3-flash-preview", {
            contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: mimeType, data: base64Data } }] }],
            generationConfig: { responseMimeType: "application/json" }
        });
        return JSON.parse(res?.text || "[]");
    } catch (error) { return null; }
  };

  const handleMagicRewrite = async (index: number, field: string) => {
    if (rewritingState.index !== -1) return;
    setRewritingState({ index, field });
    const currentText = slides[index][field];
    try {
        const prompt = `Rewrite this text in Indonesian to be more engaging and selling. Context: ${field === 'title' ? "Headline" : "Body Text"} for ${productInfo.name}. Original: "${currentText}". Respond ONLY with rewritten text.`;
        const res = await fetchGemini("gemini-3-flash-preview", { contents: [{ parts: [{ text: prompt }] }] });
        const newText = res?.text?.trim() || currentText;
        const updatedSlides = [...slides];
        updatedSlides[index][field] = newText;
        setSlides(updatedSlides);
    } catch (error) { showToast("Gagal menulis ulang.", true); } finally { setRewritingState({ index: -1, field: null }); }
  };

  const handleTransferToHashtags = () => {
    if (slides.length === 0) {
        showToast("Belum ada data carousel untuk diproses.", true);
        return;
    }
    const slidesContent = slides.map((s, i) => `Slide ${i+1}: ${s.title} - ${s.body}`).join("\n");
    const fullContext = `Produk: ${productInfo.name}\nDeskripsi: ${productInfo.description}\n\nKonten Carousel:\n${slidesContent}`;
    setTransferData(fullContext);
    onSaveState({ ...savedState, transferData: fullContext });
    onNavigate('hashtags');
  };

  useEffect(() => {
      if (!productInfo.category) return;
      let recs: string[] = [];
      if (modelPreview) recs = determineModelRecommendations(productInfo.category);
      else recs = determineRecommendations(productInfo.category);
      setRecommendedIds(recs); 
      if (recs.length > 0 && selectedConcepts.length === 0) {
          const flatItems = activeDesignConcepts.flatMap(c => c.items);
          const found = flatItems.find(i => i.id === recs[0]);
          if (found) setSelectedConcepts([found]);
      }
  }, [productInfo.category, modelPreview]);

  const handleImageUpload = async (f: any) => {
    const file = f.base64 ? f : await fileToBase64(f);
    setImageFile(file);
    setImagePreview(`data:${file.type};base64,${file.base64}`); 
  };

  const handleModelUpload = async (f: any) => {
      const file = f.base64 ? f : await fileToBase64(f);
      setModelFile(file);
      setModelPreview(`data:${file.type};base64,${file.base64}`);
  };

  const handleGenerate = async () => {
    if (!imageFile) { showToast("Mohon upload gambar produk terlebih dahulu.", true); return; }
    setIsGenerating(true);
    setProgressStatus("Menganalisis produk & membuat naskah...");
    abortControllerRef.current = new AbortController();

    try {
        const base64Original = imageFile.base64;
        let scriptSlides = await analyzeImageAndGenerateScript(base64Original, imageFile.type);
        if (!scriptSlides || scriptSlides.length === 0) scriptSlides = Array(structure.slideCount).fill({ title: "Judul Slide", body: "Konten deskripsi." });

        if (scriptSlides.length !== structure.slideCount) {
             if (scriptSlides.length > structure.slideCount) scriptSlides = scriptSlides.slice(0, structure.slideCount);
             else while(scriptSlides.length < structure.slideCount) scriptSlides.push({title: "Slide Tambahan", body: "Info tambahan."});
        }

        let newSlides = scriptSlides.map((s: any) => ({ ...s, image: null, isLoading: true, cta: { enabled: false, text: "Beli Sekarang" } }));
        setSlides(newSlides);

        const activeConceptList = modelPreview ? PRODUCT_MODEL_CONCEPTS : CAROUSEL_DESIGN_CONCEPTS;
        
        setProgressStatus(`Menyiapkan layout...`);
        const updatedSlides = [...newSlides];
        for (let i = 0; i < updatedSlides.length; i++) {
            setProgressStatus(`Generating Slide ${i+1}/${updatedSlides.length}...`);
            
            let currentSlideStyleId = "white_studio";
            if (selectedConcepts.length > 0) {
                const isSpecial = ['random', 'ref_image', 'custom'].includes(selectedConcepts[0].id);
                if (isSpecial) {
                    if (selectedConcepts[0].id === 'random') {
                        let stylePool: string[] = [];
                        if (recommendedIds.length > 0) stylePool = [...recommendedIds];
                        else activeConceptList.forEach(cat => { if (cat.category !== "Opsi Tambahan") cat.items.forEach(item => stylePool.push(item.id)); });
                        currentSlideStyleId = stylePool[Math.floor(Math.random() * stylePool.length)];
                    } else {
                        currentSlideStyleId = selectedConcepts[0].id;
                    }
                } else {
                    const conceptIndex = i % selectedConcepts.length;
                    currentSlideStyleId = selectedConcepts[conceptIndex].id;
                }
            }

            const generatedImg = await generateSingleCarouselSlide(i + 1, updatedSlides[i].title, currentSlideStyleId, visual.aspectRatio, base64Original, imageFile.type, abortControllerRef.current?.signal);
            updatedSlides[i].image = generatedImg || imagePreview; 
            updatedSlides[i].isLoading = false;
            setSlides([...updatedSlides]);
        }
        setProgressStatus("Selesai!");
        setTimeout(() => setIsGenerating(false), 500);
    } catch (e) { showToast("Terjadi kesalahan. Coba lagi.", true); setIsGenerating(false); }
    finally { abortControllerRef.current = null; }
  };

  const handleRegenerateSlide = async (index: number) => {
    if (!imageFile) return;
    setSlides(prev => prev.map((s, i) => i === index ? { ...s, isLoading: true } : s));
    try {
        let currentSlideStyleId = "white_studio";
        if (selectedConcepts.length > 0) {
             const isSpecial = ['random', 'ref_image', 'custom'].includes(selectedConcepts[0].id);
             if (isSpecial) {
                 if (selectedConcepts[0].id === 'random') {
                    const activeConceptList = modelPreview ? PRODUCT_MODEL_CONCEPTS : CAROUSEL_DESIGN_CONCEPTS;
                    let stylePool: string[] = [];
                    if (recommendedIds.length > 0) stylePool = [...recommendedIds];
                    else activeConceptList.forEach(cat => { if (cat.category !== "Opsi Tambahan") cat.items.forEach(item => stylePool.push(item.id)); });
                    currentSlideStyleId = stylePool[Math.floor(Math.random() * stylePool.length)];
                 } else currentSlideStyleId = selectedConcepts[0].id;
             } else {
                 currentSlideStyleId = selectedConcepts[index % selectedConcepts.length].id;
             }
        }
        const generatedImg = await generateSingleCarouselSlide(index + 1, slides[index].title, currentSlideStyleId, visual.aspectRatio, imageFile.base64, imageFile.type, undefined);
        setSlides(prev => prev.map((s, i) => i === index ? { ...s, image: generatedImg || imagePreview, isLoading: false } : s));
    } catch (e) { setSlides(prev => prev.map((s, i) => i === index ? { ...s, isLoading: false } : s)); showToast("Gagal generate ulang slide.", true); }
  };

  const downloadSlideAsImage = async (slideIndex: number) => {
      const element = document.getElementById(`export-slide-${slideIndex}`);
      if (!element) return;
      try {
          const canvas = await html2canvas(element, { scale: 1, useCORS: true, allowTaint: true, backgroundColor: null });
          const link = document.createElement('a');
          link.download = `${String(productInfo.name).replace(/\s+/g,'_')}_slide_${slideIndex+1}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
      } catch (e) { showToast("Gagal download slide.", true); }
  };

  const downloadAllSlides = async () => {
    setIsDownloadingAll(true);
    for (let i = 0; i < slides.length; i++) { await downloadSlideAsImage(i); await new Promise(r => setTimeout(r, 500)); }
    setIsDownloadingAll(false);
  };

  const toggleConcept = (item: any) => {
      setLastClickedConcept(item);
      const specialIds = ['random', 'ref_image', 'custom'];
      const isSpecial = specialIds.includes(item.id);

      if (isSpecial) {
          setSelectedConcepts([item]);
          setShowFullConcepts(false);
          return;
      }

      if (!isMultiMode) {
          setSelectedConcepts([item]);
          return;
      }

      const index = selectedConcepts.findIndex(c => c.id === item.id);
      let newSelection = [...selectedConcepts];
      if (index > -1) {
          newSelection.splice(index, 1);
      } else {
          if (newSelection.length < structure.slideCount) {
              newSelection.push(item);
          } else {
              showToast(`Maksimal ${structure.slideCount} konsep`, true);
          }
      }

      if (newSelection.length === 0) {
          newSelection = [activeDesignConcepts[0].items[0]];
      }

      setSelectedConcepts(newSelection);
  };

  const isMode = (id: string) => selectedConcepts.length === 1 && selectedConcepts[0].id === id;
  const { ratioClass } = getSlideStyle();
  const containerClass = isDarkMode ? "bg-black border-zinc-700" : "bg-white border-gray-300 shadow-sm";
  const headerClass = isDarkMode ? "border-zinc-800 bg-black/40" : "border-gray-200 bg-white";
  const inputClass = isDarkMode ? `bg-black border-zinc-700 text-gray-200 focus:border-emerald-500` : `bg-gray-50 border-gray-200 text-gray-800 focus:border-emerald-500`;
  const exportScale = 3.2; 

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full pb-10">
        
        {/* --- COL 1: INPUT & STYLE --- */}
        <div className="lg:col-span-3 flex flex-col gap-6 lg:h-full lg:overflow-y-auto lg:custom-scrollbar lg:pb-20 pr-2 pb-6">
            <div className="space-y-3">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">1. Upload Aset</label>
                <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                        <DragDropUpload onFileSelect={handleImageUpload} className={`h-28 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-2 transition-all ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-300 bg-white hover:bg-gray-50'}`}>
                            {imagePreview ? (
                                <div className="relative w-full h-full group">
                                    <PreviewWithSave file={imageFile} onSave={showToast}>
                                        <img src={imagePreview} className="h-full w-full object-contain p-1"/>
                                        <button onClick={(e)=>{e.stopPropagation(); setImageFile(null); setImagePreview(null);}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-md shadow-lg"><Trash2 size={10}/></button>
                                        {isAnalyzing && <AiScannerOverlay />}
                                    </PreviewWithSave>
                                </div>
                            ) : (<div className="text-center opacity-40"><UploadCloud size={18} className="mx-auto"/><p className="text-[8px] font-bold">Produk</p></div>)}
                        </DragDropUpload>
                        {imagePreview && (
                            <button onClick={handleManualDetection} disabled={isAnalyzing} className="w-full py-1 text-[10px] font-black uppercase tracking-widest text-emerald-500 hover:text-emerald-400 transition-colors flex items-center justify-center gap-1.5" >
                                {isAnalyzing ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />} Deteksi AI
                            </button>
                        )}
                    </div>
                    <DragDropUpload onFileSelect={handleModelUpload} className={`h-28 border-2 border-dashed rounded-xl flex flex-col items-center justify-center p-2 transition-all ${isDarkMode ? 'border-zinc-700 bg-black/40' : 'border-gray-300 bg-white hover:bg-gray-50'}`}>
                        {modelPreview ? (
                            <div className="relative w-full h-full group">
                                <PreviewWithSave file={modelFile} onSave={showToast}>
                                    <img src={modelPreview} className="h-full w-full object-contain p-1"/>
                                    <button onClick={(e)=>{e.stopPropagation(); setModelFile(null); setModelPreview(null);}} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-md shadow-lg"><Trash2 size={10}/></button>
                                </PreviewWithSave>
                            </div>
                        ) : (<div className="text-center opacity-40"><Users size={18} className="mx-auto"/><p className="text-[8px] font-bold">Model</p></div>)}
                    </DragDropUpload>
                </div>
            </div>

            <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Nama Produk</label>
                <input value={productInfo.name} onChange={e => setProductInfo({...productInfo, name: e.target.value})} placeholder="Contoh: Kopi Kenangan" className={`w-full p-3 rounded-xl text-xs font-medium border outline-none ${inputClass}`} />
            </div>

            <div className="space-y-2 pt-2 border-t border-zinc-800/50">
                <CountSlider count={structure.slideCount} onChange={(c: number) => { setStructure({...structure, slideCount: c}); if(selectedConcepts.length > c) setSelectedConcepts(selectedConcepts.slice(0, c)); }} min={3} max={10} label="Jumlah Slide" isDarkMode={isDarkMode} themeColor="emerald" />
            </div>

            <div className="space-y-2">
                 <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Struktur Konten (Template)</label>
                 <CustomDropdown options={CAROUSEL_TEMPLATES} value={structure.template} onChange={(val: string) => setStructure({...structure, template: val})} isDarkMode={isDarkMode} />
            </div>

            <div className="pt-4 border-t border-zinc-800 space-y-4">
                <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2">
                    {hasModelInput ? <Users size={12} className="text-emerald-500" /> : <ShoppingBag size={12} />} Konsep {hasModelInput ? 'Produk + Model' : 'Produk Saja'}
                </label>
                
                <div className="grid grid-cols-2 gap-2.5 items-start">
                    <button onClick={() => toggleConcept({ id: 'random', label: 'Random (10 Foto)', prompt: "produce images from 5 photo concepts that match the product type" })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('random') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                       <Dices size={16} className={isMode('random') ? 'text-white' : 'text-emerald-500'} /> 
                       <span className="text-[10px] font-bold truncate">Random</span> 
                    </button>
                    
                    <button onClick={() => toggleConcept({ id: 'ref_image', label: 'Upload Contoh', desc: `AI akan meniru gaya, komposisi, dan konsep dari gambar referensi menggunakan produk ${hasModelInput ? 'dan model' : ''}.` })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('ref_image') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                       <ImageIconLucide size={16} className={isMode('ref_image') ? 'text-white' : 'text-emerald-500'} /> 
                       <span className="text-[10px] font-bold truncate">Upload Contoh</span> 
                    </button>

                    <button onClick={() => { setShowFullConcepts(!showFullConcepts); }} className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${showFullConcepts && !['random', 'ref_image', 'custom'].includes(selectedConcepts[0]?.id) ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                        <LayoutGrid size={16} className={showFullConcepts ? 'text-white' : 'text-emerald-500'} /> 
                        <div className="flex flex-1 items-center justify-between min-w-0"> 
                            <span className="text-[10px] font-bold truncate">Pilih Konsep {selectedPresetsCount > 0 && `(${selectedPresetsCount})`}</span> 
                            {showFullConcepts ? <ChevronUp size={12} className="opacity-50"/> : <ChevronDown size={12} className="opacity-50"/>} 
                        </div> 
                    </button>

                    <button onClick={() => toggleConcept({ id: 'custom', label: 'Custom', desc: '' })} className={`flex items-center gap-3 p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${isMode('custom') ? `bg-emerald-600 text-white border-emerald-600 shadow-xl shadow-emerald-900/20` : isDarkMode ? 'bg-zinc-900 border-zinc-800 text-gray-400 hover:bg-zinc-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`} > 
                       <PenTool size={16} className={isMode('custom') ? 'text-white' : 'text-emerald-500'} /> 
                       <span className="text-[10px] font-bold truncate">Custom (Tulis Sendiri)</span> 
                    </button>
                </div>

                <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">KETERANGAN</label>
                    <AutoResizeTextArea value={isMode('custom') ? customConceptPrompt : (lastClickedConcept?.desc || "")} onChange={(e: any) => isMode('custom') ? setCustomConceptPrompt(e.target.value) : null} readOnly={!isMode('custom')} placeholder={isMode('custom') ? "Tulis instruksi konsep kustom Anda di sini..." : "Pilih konsep di atas..."} className={`w-full p-3 rounded-2xl text-[10px] border outline-none resize-none transition-all ${inputClass} ${isMode('custom') ? 'min-h-[100px] ring-2 ring-emerald-500/20' : 'h-[38px] overflow-hidden opacity-80 italic font-medium'}`} />
                </div>

                {showFullConcepts && (
                    <div className="space-y-6 pt-4 animate-in slide-in-from-top-4 duration-300">
                        {isPresetMode && (
                            <div className="flex items-center gap-2 px-1 pb-2">
                                <input 
                                    type="checkbox" 
                                    id="multi-mode-toggle-carousel"
                                    checked={isMultiMode} 
                                    onChange={(e) => {
                                        setIsMultiMode(e.target.checked);
                                        if (!e.target.checked && selectedConcepts.length > 1) {
                                            setSelectedConcepts([selectedConcepts[selectedConcepts.length - 1]]);
                                        }
                                    }} 
                                    className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-800 text-emerald-600 focus:ring-emerald-500"
                                />
                                <label htmlFor="multi-mode-toggle-carousel" className="text-[10px] font-black uppercase tracking-tighter text-emerald-500/60 cursor-pointer">pilih lebih dari 1 konsep</label>
                            </div>
                        )}

                        {activeDesignConcepts.filter(c => c.category !== "Opsi Tambahan").map((cat, catIdx) => (
                            <div key={catIdx} className="space-y-2">
                                <h4 className="text-[9px] font-bold text-gray-500 uppercase tracking-tighter border-b border-zinc-800 pb-1">{cat.category}</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    {cat.items.map((item) => {
                                        const isSelected = selectedConcepts.some(c => c.id === item.id);
                                        const isRecommended = recommendedIds.includes(item.id);
                                        const IconComp = item.icon && iconMap[item.icon as any] ? iconMap[item.icon as any] : (modelPreview ? Users : Box);
                                        let btnClass = "flex items-center gap-2 p-2.5 rounded-xl border transition-all relative overflow-hidden group ";
                                        if (isSelected) btnClass += "bg-emerald-600 text-white border-emerald-600 shadow-md";
                                        else if (isRecommended) btnClass += "border-2 border-emerald-500 bg-emerald-500/10 shadow-[0_0_12px_rgba(16,185,129,0.4)]" + (isDarkMode ? " text-gray-200 hover:bg-zinc-800" : " text-gray-800 hover:bg-gray-50");
                                        else btnClass += isDarkMode ? "bg-zinc-800 border-zinc-700 text-gray-400 hover:bg-zinc-700" : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50";

                                        return (
                                            <button key={item.id} onClick={() => toggleConcept(item)} className={btnClass} > 
                                                <div className={`${isSelected ? 'text-white' : 'text-emerald-500'} group-hover:scale-110 transition-transform`}>
                                                    {isSelected ? <CheckCircle2 size={14}/> : <IconComp size={14}/>}
                                                </div> 
                                                <span className="text-[9px] font-bold truncate">{item.label}</span> 
                                                {isRecommended && !isSelected && <div className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,1)]"></div>} 
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {isMode('ref_image') && (
                    <div className="space-y-2 animate-in slide-in-from-top-2 duration-300 pt-4">
                         <label className="text-[10px] font-bold uppercase tracking-widest opacity-80 text-emerald-500">Upload Contoh Konsep</label>
                         <DragDropUpload onFileSelect={(f: any) => f.base64 ? setRefStyleFile(f) : fileToBase64(f).then(setRefStyleFile)} className={`h-32 border-2 border-emerald-500/30 border-dashed rounded-3xl relative flex flex-col items-center justify-center ${isDarkMode ? 'bg-emerald-500/5' : 'bg-emerald-50'}`}>
                            {refStyleFile ? ( <PreviewWithSave file={refStyleFile} onSave={showToast}><img src={`data:${refStyleFile.type};base64,${refStyleFile.base64}`} className="h-full object-contain p-2" /><button onClick={(e) => {e.stopPropagation(); setRefStyleFile(null);}} className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-lg shadow-md"><X size={14}/></button></PreviewWithSave> ) : ( <div className="flex flex-col items-center gap-1 text-emerald-600 opacity-60"><ImageIconLucide size={20} /><span className="text-[8px] font-bold uppercase tracking-widest">Pilih Gambar Referensi</span></div> )}
                         </DragDropUpload>
                    </div>
                )}
            </div>

            <button onClick={handleGenerate} disabled={isGenerating || !imageFile} className={`w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-[2rem] font-bold shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 transition-all active:scale-95`}>
                {isGenerating ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>} <span className="text-xs uppercase tracking-widest">{isGenerating ? 'Generating...' : 'Generate Carousel'}</span>
            </button>
            {isGenerating && (
                <button onClick={handleCancel} className="w-full mt-2 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-[10px] font-bold border border-red-500/30 flex items-center justify-center gap-2 transition-all">
                    <XCircle size={14}/> Batalkan Proses
                </button>
            )}
        </div>

        {/* --- COL 2: STRUCTURE & EDITOR --- */}
        <div className="lg:col-span-4 space-y-6">
            <div className="space-y-4">
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60 flex items-center gap-2"><LayoutTemplate size={14}/> Posisi Layout (Safe Zone)</label>
                    <div className="grid grid-cols-1 gap-2">
                         {CAROUSEL_LAYOUT_MODES.map((mode) => (
                            <button key={mode.id} onClick={() => handleLayoutChange(mode.id)} className={`flex items-center gap-3 p-2.5 rounded-xl border text-left transition-all ${visual.layoutMode === mode.id ? `border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-sm` : isDarkMode ? 'border-zinc-800 hover:bg-zinc-800 text-gray-400' : 'border-gray-200 hover:bg-gray-100 text-gray-700'}`}>
                                <div className={`p-1.5 rounded-lg ${visual.layoutMode === mode.id ? 'bg-emerald-500 text-white' : 'bg-zinc-700 text-zinc-500'}`}><mode.icon size={14}/></div>
                                <span className="text-[10px] font-bold flex-1">{mode.label}</span>
                                {visual.layoutMode === mode.id && <CheckCircle size={14} className="text-emerald-500"/>}
                            </button>
                         ))}
                    </div>
                 </div>

                 <div className="space-y-2">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Format Layout</label>
                    <RatioSelector ratio={visual.aspectRatio} onChange={(r: string) => setVisual({...visual, aspectRatio: r})} isDarkMode={isDarkMode} themeColor={themeColor} customOptions={['1:1', '4:5', '9:16', '3:4', '4:3']} />
                 </div>
            </div>

            <div className="flex-1 flex flex-col min-h-0 border-t border-zinc-800 pt-4">
                 <div className="flex justify-between items-center mb-3">
                    <label className="text-[10px] font-bold uppercase tracking-widest opacity-60">Slide List ({slides.length})</label>
                    <button onClick={addNewSlide} className="text-[10px] font-bold text-emerald-500 flex items-center gap-1 hover:bg-emerald-500/10 px-2 py-1 rounded-lg transition-all"><Plus size={12}/> Tambah Slide</button>
                 </div>
                 
                 <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1">
                    {slides.length === 0 ? (
                        <div className={`text-center py-10 opacity-30 border-2 border-dashed rounded-xl ${isDarkMode ? 'border-zinc-800' : 'border-gray-300'}`}>
                            <p className="text-[10px]">Belum ada slide.<br/>Upload foto dan klik Generate.</p>
                        </div>
                    ) : (
                        slides.map((slide, idx) => (
                            <div key={idx} onClick={() => setActiveSlideIndex(idx)} className={`p-3 rounded-xl border transition-all cursor-pointer group ${activeSlideIndex === idx ? 'border-emerald-500 bg-emerald-500/5' : isDarkMode ? 'border-zinc-800 hover:border-zinc-700 bg-zinc-900' : 'border-gray-200 hover:border-gray-300 bg-white'}`}>
                                <div className="flex gap-3">
                                    <div className="w-16 h-16 rounded-lg bg-zinc-800 flex-shrink-0 overflow-hidden relative border border-zinc-700">
                                        {slide.isLoading ? ( <div className="absolute inset-0 flex items-center justify-center bg-zinc-900"><Loader2 className="animate-spin text-emerald-500" size={16}/></div> ) : ( slide.image && <img src={slide.image} className="w-full h-full object-cover" /> )}
                                        <div className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center text-[9px] font-bold border border-white/20">{idx+1}</div>
                                        <button onClick={(e)=>{e.stopPropagation(); handleRegenerateSlide(idx)}} className="absolute bottom-1 right-1 p-1 bg-black/60 text-white rounded hover:bg-emerald-600 transition-colors opacity-0 group-hover:opacity-100"><RefreshCw size={10}/></button>
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col gap-2">
                                        <div className="flex items-center gap-1">
                                            <input value={slide.title} onChange={(e) => {const u=[...slides]; u[idx].title=e.target.value; setSlides(u);}} className="bg-transparent text-[11px] font-bold w-full outline-none border-b border-transparent focus:border-emerald-500 transition-all text-ellipsis" placeholder="Judul Slide"/>
                                            <button onClick={(e)=>{e.stopPropagation(); handleMagicRewrite(idx, 'title')}} className="text-zinc-500 hover:text-emerald-500"><Wand2 size={12}/></button>
                                        </div>
                                        <div className="flex items-start gap-1">
                                            <textarea value={slide.body} onChange={(e) => {const u=[...slides]; u[idx].body=e.target.value; setSlides(u);}} className="bg-transparent text-[10px] w-full outline-none resize-none h-10 leading-relaxed opacity-70 focus:opacity-100 border-b border-transparent focus:border-emerald-500 transition-all custom-scrollbar" placeholder="Deskripsi..."/>
                                            <button onClick={(e)=>{e.stopPropagation(); handleMagicRewrite(idx, 'body')}} className="text-zinc-500 hover:text-emerald-500 mt-1"><Wand2 size={12}/></button>
                                        </div>
                                    </div>
                                    <div className="flex flex-col justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                                        <button onClick={(e)=>{e.stopPropagation(); removeSlide(idx)}} className="text-red-500 hover:bg-red-500/10 p-1 rounded"><X size={12}/></button>
                                        <div className="flex flex-col gap-1">
                                            <button onClick={(e)=>{e.stopPropagation(); moveSlide(idx, -1)}} className="text-zinc-500 hover:text-white"><ArrowUp size={12}/></button>
                                            <button onClick={(e)=>{e.stopPropagation(); moveSlide(idx, 1)}} className="text-zinc-500 hover:text-white"><ArrowDown size={12}/></button>
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-2 pt-2 border-t border-zinc-800/50 flex items-center justify-between">
                                     <label className="text-[9px] font-bold text-zinc-500 flex items-center gap-1 cursor-pointer">
                                        <input type="checkbox" checked={slide.cta?.enabled} onChange={(e)=>updateSlideCTA(idx, 'enabled', e.target.checked)} className="accent-emerald-500 rounded-sm w-3 h-3"/> Tombol CTA
                                     </label>
                                     {slide.cta?.enabled && (
                                         <input value={slide.cta.text} onChange={(e)=>updateSlideCTA(idx, 'text', e.target.value)} className="bg-transparent border-b border-zinc-700 text-[9px] w-24 text-right outline-none focus:border-emerald-500" placeholder="Beli Sekarang"/>
                                     )}
                                </div>
                            </div>
                        ))
                    )}
                 </div>
            </div>
        </div>

        {/* --- COL 3: PREVIEW & ACTIONS --- */}
        <div className="lg:col-span-5 flex flex-col h-full min-h-[600px]">
            <div className={`flex-1 rounded-[2.5rem] border ${containerClass} flex flex-col overflow-hidden shadow-2xl relative ${isDarkMode ? 'bg-black/5' : 'bg-white'}`}>
                {/* Text Styling Toolbar */}
                <div className={`p-4 border-b ${isDarkMode ? 'border-zinc-800 bg-black/40' : 'border-gray-200 bg-white'}`}>
                    <div className="flex flex-col gap-3">
                         <div className="grid grid-cols-2 gap-4">
                             <div className="flex items-center gap-2">
                                <TypeIcon size={12} className="opacity-50"/>
                                <input type="range" min="0.5" max="1.5" step="0.1" value={textStyle.scale} onChange={e => setTextStyle({...textStyle, scale: parseFloat(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`} title="Ukuran Font"/>
                             </div>
                             <div className="flex items-center gap-2">
                                <MoveVertical size={12} className="opacity-50"/>
                                <input type="range" min="10" max="90" step="5" value={textStyle.verticalPos} onChange={e => setTextStyle({...textStyle, verticalPos: parseInt(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`} title="Posisi Vertikal"/>
                             </div>
                         </div>
                         <div className="grid grid-cols-2 gap-4">
                             <div className="flex items-center gap-2">
                                <Maximize size={12} className="opacity-50 rotate-45"/>
                                <input type="range" min="40" max="100" step="5" value={textStyle.width} onChange={e => setTextStyle({...textStyle, width: parseInt(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`} title="Lebar Area Teks"/>
                             </div>
                             <div className="flex items-center gap-2">
                                <MoveHorizontal size={12} className="opacity-50"/>
                                <input type="range" min="10" max="90" step="5" value={textStyle.horizontalPos} onChange={e => setTextStyle({...textStyle, horizontalPos: parseInt(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`} title="Posisi Horizontal"/>
                             </div>
                         </div>
                         <div className="grid grid-cols-2 gap-4">
                             <div className="flex items-center gap-2" title="Jarak Antar Baris (Vertical)">
                                <AlignLeft size={12} className="opacity-50 rotate-90"/>
                                <input type="range" min="0.8" max="2.0" step="0.1" value={textStyle.lineHeight} onChange={e => setTextStyle({...textStyle, lineHeight: parseFloat(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`}/>
                             </div>
                             <div className="flex items-center gap-2" title="Kerapatan Huruf (Horizontal)">
                                <LetterCase size={12} className="opacity-50"/>
                                <input type="range" min="-2" max="10" step="0.5" value={textStyle.letterSpacing} onChange={e => setTextStyle({...textStyle, letterSpacing: parseFloat(e.target.value)})} className={`w-full h-1 rounded-full appearance-none cursor-pointer accent-emerald-500 ${isDarkMode ? 'bg-zinc-700' : 'bg-gray-200'}`}/>
                             </div>
                         </div>
                         <div className="flex items-center justify-between gap-2">
                             <div className={`flex rounded-lg p-1 gap-1 ${isDarkMode ? 'bg-zinc-800' : 'bg-gray-100 border border-gray-200 shadow-sm'}`}>
                                {['left', 'center', 'right'].map(a => (
                                    <button key={a} onClick={() => setTextStyle({...textStyle, align: a})} className={`p-1.5 rounded transition-all ${textStyle.align === a ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>
                                        {a === 'left' ? <AlignLeft size={12}/> : a === 'center' ? <AlignCenter size={12}/> : <AlignRight size={12}/>}
                                    </button>
                                ))}
                             </div>
                             <div className={`flex rounded-lg p-1 gap-1 ${isDarkMode ? 'bg-zinc-800' : 'bg-gray-100 border border-gray-200 shadow-sm'}`}>
                                 <button onClick={() => setTextStyle({...textStyle, isBold: !textStyle.isBold})} className={`p-1.5 rounded font-bold text-[10px] w-6 transition-all ${textStyle.isBold ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>B</button>
                                 <button onClick={() => setTextStyle({...textStyle, outline: !textStyle.outline})} className={`p-1.5 rounded font-bold text-[10px] w-6 transition-all ${textStyle.outline ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>O</button>
                                 <button onClick={() => setTextStyle({...textStyle, shadow: !textStyle.shadow})} className={`p-1.5 rounded font-bold text-[10px] w-6 transition-all ${textStyle.shadow ? 'bg-emerald-600 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-700'}`}>S</button>
                             </div>
                             <div className="relative flex-1 min-w-0">
                                 <select value={textStyle.fontFamily} onChange={e => setTextStyle({...textStyle, fontFamily: e.target.value})} className={`w-full text-[10px] rounded-lg px-2 py-1.5 border-none outline-none appearance-none pr-6 truncate transition-all ${isDarkMode ? 'bg-zinc-800 text-white' : 'bg-white border border-gray-200 text-zinc-700 hover:bg-gray-50'}`}>
                                    {FONT_OPTIONS.map((f, i) => <option key={i} value={f.value}>{f.label}</option>)}
                                 </select>
                                 <ChevronDown size={10} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none opacity-50"/>
                             </div>
                             <div className={`flex items-center gap-1 p-1 rounded-lg ${isDarkMode ? 'bg-zinc-800' : 'bg-gray-100 border border-gray-200 shadow-sm'}`}>
                                <button onClick={() => setTextStyle({...textStyle, color: 'auto'})} className={`px-2 py-0.5 rounded text-[9px] font-bold transition-all ${textStyle.color === 'auto' ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}>A</button>
                                <div className="w-px h-3 bg-zinc-600 mx-1"></div>
                                <input type="color" value={textStyle.color === 'auto' ? '#ffffff' : textStyle.color} onChange={e => setTextStyle({...textStyle, color: e.target.value})} className="w-5 h-5 rounded-full bg-transparent cursor-pointer border-none p-0" />
                             </div>
                         </div>
                    </div>
                </div>

                <div className={`flex-1 flex items-center justify-center p-6 overflow-hidden relative transition-colors ${isDarkMode ? 'bg-[#09090b]' : 'bg-gray-50'}`}>
                    {slides.length === 0 ? (
                        <div className="text-center opacity-20">
                            <LayoutGrid size={64} className="mx-auto mb-4"/>
                            <p className="text-sm font-bold uppercase tracking-widest">Preview Carousel</p>
                        </div>
                    ) : (
                        <div className={`relative shadow-2xl transition-all duration-300 ${getSlideStyle().ratioClass} w-full max-w-sm bg-black overflow-hidden group border border-zinc-800 rounded-lg select-none`}
                             onTouchStart={(e) => { touchStart.current = e.touches[0].clientX; }} 
                             onTouchEnd={(e) => { touchEnd.current = e.changedTouches[0].clientX; if (touchStart.current && touchEnd.current) { const diff = touchStart.current - touchEnd.current; if (Math.abs(diff) > 50) { if (diff > 0 && activeSlideIndex < slides.length - 1) setActiveSlideIndex(i => i + 1); else if (diff < 0 && activeSlideIndex > 0) setActiveSlideIndex(i => i - 1); } } }}
                        >
                            {slides[activeSlideIndex].isLoading ? (
                                <div className="absolute inset-0 flex items-center justify-center bg-zinc-900"><Loader2 className="animate-spin text-emerald-500" size={32}/></div>
                            ) : (
                                slides[activeSlideIndex].image && <img src={slides[activeSlideIndex].image} className="w-full h-full object-cover" />
                            )}
                            <div className="absolute inset-0 pointer-events-none" style={{ 
                                background: visual.layoutMode === 'text_top' 
                                    ? (getContrastColor(getResolvedTextColor()) === '#000000' ? 'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 60%)' : 'linear-gradient(to bottom, rgba(255,255,255,0.9), transparent 60%)') 
                                    : visual.layoutMode === 'text_bottom' 
                                        ? (getContrastColor(getResolvedTextColor()) === '#000000' ? 'linear-gradient(to top, rgba(0,0,0,0.9), transparent 60%)' : 'linear-gradient(to top, rgba(255,255,255,0.95), transparent 60%)') 
                                        : 'linear-gradient(to top, rgba(0,0,0,0.5), transparent)' 
                            }}></div>
                            <div className="absolute z-20 flex flex-col transition-all" style={{ width: `${textStyle.width}%`, left: `${textStyle.horizontalPos}%`, top: `${textStyle.verticalPos}%`, transform: 'translate(-50%, -50%)', textAlign: textStyle.align as any }}>
                                <div className="font-bold mb-2 tracking-widest opacity-80" style={{ fontSize: `${0.8 * textStyle.scale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily, letterSpacing: `${textStyle.letterSpacing}px` }}>
                                    {String(productInfo.name || "BRAND").toUpperCase()}
                                </div>
                                <h2 className="font-bold leading-tight mb-3" style={{ fontSize: `${1.8 * textStyle.scale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily, fontWeight: textStyle.isBold ? 'bold' : 'normal', lineHeight: textStyle.lineHeight, letterSpacing: `${textStyle.letterSpacing}px`, textShadow: textStyle.shadow ? `${2 * exportScale}px ${2 * exportScale}px ${10 * exportScale}px rgba(0,0,0,0.7)` : 'none', WebkitTextStroke: textStyle.outline ? `${1 * exportScale}px ${getContrastColor(getResolvedTextColor())}` : '0px' }}>
                                    {slides[activeSlideIndex].title}
                                </h2>
                                <p className="font-medium leading-relaxed drop-shadow-sm opacity-90" style={{ fontSize: `${0.9 * textStyle.scale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily, fontWeight: textStyle.isBold ? 'bold' : 'normal', lineHeight: textStyle.lineHeight, letterSpacing: `${textStyle.letterSpacing}px`, textShadow: textStyle.shadow ? `${1 * exportScale}px ${1 * exportScale}px ${5 * exportScale}px rgba(0,0,0,0.7)` : 'none' }}>
                                    {slides[activeSlideIndex].body}
                                </p>
                                {slides[activeSlideIndex].cta?.enabled && <div className="mt-4"><span className="px-5 py-2 rounded-full font-bold shadow-lg text-xs uppercase inline-block" style={{ backgroundColor: getResolvedTextColor(), color: getContrastColor(getResolvedTextColor()) }}>{slides[activeSlideIndex].cta.text}</span></div>}
                            </div>
                            <button onClick={() => activeSlideIndex > 0 && setActiveSlideIndex(i => i - 1)} disabled={activeSlideIndex === 0} className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-black/20 text-white rounded-full hover:bg-black/50 disabled:opacity-0 pointer-events-auto transition-all backdrop-blur-sm"><ChevronLeft/></button>
                            <button onClick={() => activeSlideIndex < slides.length - 1 && setActiveSlideIndex(i => i + 1)} disabled={activeSlideIndex === slides.length - 1} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-black/20 text-white rounded-full hover:bg-black/50 disabled:opacity-0 pointer-events-auto transition-all backdrop-blur-sm"><ChevronRight/></button>
                            <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 pointer-events-none">
                                {slides.map((_, i) => <div key={i} className={`w-1.5 h-1.5 rounded-full transition-all ${i === activeSlideIndex ? 'bg-white scale-125' : 'bg-white/40'}`} />)}
                            </div>
                        </div>
                    )}
                </div>

                <div className={`p-4 border-t ${isDarkMode ? 'border-zinc-800 bg-zinc-900' : 'border-gray-200 bg-white'}`}>
                     <div className="grid grid-cols-2 gap-3 mb-3">
                         <button onClick={() => downloadSlideAsImage(activeSlideIndex)} disabled={slides.length === 0} className={`flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition-all disabled:opacity-50 ${isDarkMode ? 'bg-zinc-800 text-white hover:bg-zinc-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                             <Download size={14}/> Download Slide
                         </button>
                         <button onClick={downloadAllSlides} disabled={isDownloadingAll || slides.length === 0} className="flex items-center justify-center gap-2 py-3 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all disabled:opacity-50">
                             {isDownloadingAll ? <Loader2 className="animate-spin" size={14}/> : <FolderDown size={14}/>} Download Semua
                         </button>
                     </div>
                     <div className="flex flex-col items-center gap-2 pt-2 border-t border-dashed border-zinc-800/50">
                        <button onClick={handleTransferToHashtags} disabled={slides.length === 0} className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 shadow-lg" >
                            <MessageSquarePlus size={16} /> <span>Buat Caption + Hashtag</span>
                        </button>
                     </div>
                </div>
            </div>
        </div>

        <div style={{ position: 'fixed', left: '-9999px', top: 0, opacity: 1, pointerEvents: 'none' }}>
           <div ref={exportRef}>
              {slides.map((slide, index) => (
                 <div key={index} id={`export-slide-${index}`} style={{ width: '1080px', height: `${getExportHeight()}px`, position: 'relative', backgroundColor: 'black', overflow: 'hidden' }}>
                    {slide.image && <img src={slide.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                    <div style={{ position: 'absolute', inset: 0, background: visual.layoutMode === 'text_top' ? (getContrastColor(getResolvedTextColor()) === '#000000' ? 'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 60%)' : 'linear-gradient(to bottom, rgba(255,255,255,0.9), transparent 60%)') : visual.layoutMode === 'text_bottom' ? (getContrastColor(getResolvedTextColor()) === '#000000' ? 'linear-gradient(to top, rgba(0,0,0,0.9), transparent 60%)' : 'linear-gradient(to top, rgba(255,255,255,0.95), transparent 60%)') : 'linear-gradient(to top, rgba(0,0,0,0.5), transparent)' }}></div>
                    <div style={{ position: 'absolute', zIndex: 20, display: 'flex', flexDirection: 'column', width: `${textStyle.width}%`, left: `${textStyle.horizontalPos}%`, top: `${textStyle.verticalPos}%`, transform: 'translate(-50%, -50%)', textAlign: textStyle.align as any }}>
                        <div style={{ fontWeight: 'bold', marginBottom: `${8 * exportScale}px`, letterSpacing: `${0.1 * exportScale}em`, opacity: 0.8, fontSize: `${0.8 * textStyle.scale * exportScale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily }}>
                            {String(productInfo.name || "BRAND").toUpperCase()}
                        </div>
                        <h2 style={{ fontWeight: textStyle.isBold ? 'bold' : 'normal', lineHeight: textStyle.lineHeight, marginBottom: `${12 * exportScale}px`, fontSize: `${1.8 * textStyle.scale * exportScale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily, letterSpacing: `${textStyle.letterSpacing}px`, textShadow: textStyle.shadow ? `${2 * exportScale}px ${2 * exportScale}px ${10 * exportScale}px rgba(0,0,0,0.7)` : 'none', WebkitTextStroke: textStyle.outline ? `${1 * exportScale}px ${getContrastColor(getResolvedTextColor())}` : '0px' }}>
                            {slide.title}
                        </h2>
                        <p style={{ fontWeight: textStyle.isBold ? 'bold' : 'normal', lineHeight: textStyle.lineHeight, opacity: 0.9, fontSize: `${0.9 * textStyle.scale * exportScale}rem`, color: getResolvedTextColor(), fontFamily: textStyle.fontFamily, letterSpacing: `${textStyle.letterSpacing}px`, textShadow: textStyle.shadow ? `${1 * exportScale}px ${1 * exportScale}px ${5 * exportScale}px rgba(0,0,0,0.7)` : 'none' }}>
                            {slide.body}
                        </p>
                        {slide.cta?.enabled && <div style={{ marginTop: `${16 * exportScale}px` }}><span style={{ padding: `${8 * exportScale}px ${20 * exportScale}px`, borderRadius: '9999px', fontWeight: 'bold', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', fontSize: `${0.75 * exportScale}rem`, textTransform: 'uppercase', display: 'inline-block', backgroundColor: getResolvedTextColor(), color: getContrastColor(getResolvedTextColor()) }}>{slide.cta.text}</span></div>}
                    </div>
                 </div>
              ))}
           </div>
        </div>
    </div>
  );
};
