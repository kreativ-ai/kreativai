
import { 
  Sparkles, 
  ZoomIn, 
  Zap, 
  RotateCcw, 
  Dices, 
  Monitor, 
  Sun, 
  Smile, 
  Hand, 
  UserCheck, 
  Box, 
  Layers, 
  Maximize, 
  Square, 
  Settings2, 
  CloudRain, 
  Leaf, 
  Palette, 
  Film, 
  Coffee, 
  LayoutGrid, 
  Droplets, 
  Aperture, 
  FileText, 
  FileCheck,
  Eye, 
  MapPin, 
  Home, 
  Mountain, 
  Fingerprint, 
  Gem, 
  Moon, 
  Wind, 
  Image as ImageIcon, 
  PenTool, 
  ShoppingBag, 
  MonitorPlay, 
  ScanSearch, 
  Smartphone, 
  UserRound, 
  Package, 
  Camera, 
  Clock, 
  Mic, 
  List, 
  MessageCircle, 
  TrendingUp, 
  ListOrdered,
  PanelTop,
  LayoutTemplate,
  PanelBottom,
  Archive,
  Heart,
  Activity,
  Waves,
  Cpu,
  GraduationCap,
  Building2,
  UtensilsCrossed,
  Gamepad2,
  Globe
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

// --- HELPERS & UTILS ---
export const apiKey = process.env.API_KEY || "";

export const triggerMobileFullscreen = () => {
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 1024;
  if (isMobile && !document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {
      console.log("Fullscreen request ignored or failed");
    });
  }
};

export const fileToBase64 = (file: File): Promise<{ base64: string; type: string; name: string }> => 
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      resolve({ base64: result.split(',')[1], type: file.type, name: file.name });
    };
    reader.onerror = error => reject(error);
  });

export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

export const cropImageBase64 = async (base64Data: string, type: string, ratioStr: string, area?: { x: number, y: number, w: number, h: number }): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let targetRatio = img.width / img.height;
      if (ratioStr !== 'original') {
         if (ratioStr === '1:1') targetRatio = 1;
         else if (ratioStr === '16:9') targetRatio = 16/9;
         else if (ratioStr === '9:16') targetRatio = 9/16;
         else if (ratioStr === '4:5') targetRatio = 4/5;
         else if (ratioStr === '3:4') targetRatio = 3/4;
         else if (ratioStr === '4:3') targetRatio = 4/3;
         else {
             const parts = ratioStr.split(':');
             if (parts.length === 2) targetRatio = parseFloat(parts[0]) / parseFloat(parts[1]);
         }
      }

      let srcX = 0, srcY = 0, srcW = img.width, srcH = img.height;
      if (area) {
          srcX = area.x * img.width;
          srcY = area.y * img.height;
          srcW = area.w * img.width;
          srcH = area.h * img.height;
      } else {
          const imgRatio = srcW / srcH;
          if (imgRatio > targetRatio) {
             srcW = srcH * targetRatio;
             srcX = (img.width - srcW) / 2;
          } else {
             srcH = srcW / targetRatio;
             srcY = (img.height - srcH) / 2;
          }
      }

      const MAX_SIZE = 1024;
      let outW = srcW;
      let outH = srcH;
      if (outW > MAX_SIZE || outH > MAX_SIZE) {
         const scale = Math.min(MAX_SIZE / outW, MAX_SIZE / outH);
         outW *= scale;
         outH *= scale;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(outW);
      canvas.height = Math.floor(outH);
      const ctx = canvas.getContext('2d');
      if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, canvas.width, canvas.height);
      }
      const outType = type === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(outType, 0.9).split(',')[1]);
    };
    img.src = `data:${type};base64,${base64Data}`;
  });
};

export const pcmToWav = (base64PCM: string, speed = 1) => {
  const binaryString = atob(base64PCM);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
  const pcmData = new Int16Array(bytes.buffer);
  const numChannels = 1; const baseSampleRate = 24000; const sampleRate = Math.floor(baseSampleRate * speed);
  const byteRate = sampleRate * numChannels * 2; const blockAlign = numChannels * 2; const dataSize = pcmData.length * 2; const headerSize = 44; const totalSize = headerSize + dataSize;
  const buffer = new ArrayBuffer(totalSize); const view = new DataView(buffer);
  const writeString = (offset: number, str: string) => { for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i)); };
  writeString(0, 'RIFF'); view.setUint32(4, 36 + dataSize, true); writeString(8, 'WAVE'); writeString(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numChannels, true); view.setUint32(24, sampleRate, true); view.setUint32(28, byteRate, true); view.setUint16(32, blockAlign, true); view.setUint16(34, 16, true); writeString(36, 'data'); view.setUint32(40, dataSize, true);
  const offset = 44; for (let i = 0; i < pcmData.length; i++) { view.setInt16(offset + (i * 2), pcmData[i], true); }
  return new Blob([view], { type: 'audio/wav' });
};

export const fetchGemini = async (model: string, payload: any, retries = 3, signal?: AbortSignal) => {
  const apiKeyToUse = process.env.GEMINI_API_KEY || process.env.API_KEY || "";
  const ai = new GoogleGenAI({ apiKey: apiKeyToUse });
  
  let currentModel = model;
  
  for (let i = 0; i < retries; i++) {
    try {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      
      const config: any = {};
      if (payload.generationConfig) Object.assign(config, payload.generationConfig);
      if (payload.tools) config.tools = payload.tools;
      if (payload.systemInstruction) config.systemInstruction = payload.systemInstruction;
      if (payload.toolConfig) config.toolConfig = payload.toolConfig;
      
      const response = await ai.models.generateContent({
        model: currentModel,
        contents: payload.contents,
        config: config,
      });
      return response;
    } catch (e: any) {
      if (e.name === 'AbortError' || signal?.aborted || i === retries - 1) throw e;
      
      const errorMsg = e.message?.toLowerCase() || "";
      
      // Fallback for gemini-3 if it's unstable
      if (currentModel === "gemini-3-flash-preview" && (errorMsg.includes("500") || errorMsg.includes("internal"))) {
        currentModel = "gemini-flash-latest";
        i--; // Don't count this as a retry attempt
        continue;
      }

      const isQuotaError = errorMsg.includes("quota") || errorMsg.includes("429") || errorMsg.includes("exceeded");
      if (isQuotaError) throw new Error("⚠️ Kuota Habis. Silakan coba beberapa saat lagi.");
      
      // Exponential backoff for other errors
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
    }
  }
};

export const iconMap: Record<string, any> = { 
  Sparkles, ZoomIn, Zap, RotateCcw, Dices, Monitor, Sun, Smile, Hand, UserCheck, 
  Box, Layers, Maximize, Square, Settings2, CloudRain, Leaf, Palette, Film, Coffee, 
  LayoutGrid, Droplets, Aperture, FileText, Eye, MapPin, Home, Mountain, Fingerprint, Gem, Moon, Wind,
  ImageIcon, PenTool, ShoppingBag, MonitorPlay, ScanSearch, Smartphone, UserRound, Package, Camera,
  Clock, Mic, List, MessageCircle, TrendingUp, ListOrdered, PanelTop, LayoutTemplate, PanelBottom, Archive, Heart, Activity,
  Waves, Cpu, GraduationCap, Building2, UtensilsCrossed, Gamepad2, Globe
};

export const GLOBAL_NEGATIVE_PROMPT = "blurry, low quality, distorted, deformed, ugly, bad anatomy, watermark, text, signature, lowres, bad hands, missing limbs, disconnected limbs, floating limbs, mutation, mutated, disgusting, amputation, screen on back of laptop, reversed text, drinking from closed bottle, eating from closed package, closed wrapper while eating";
export const ANATOMY_SAFETY_PROMPT = " ensure correct anatomy, symmetrical face, clear details, high quality, 8k. If the model is consuming a product (eating/drinking), ensure the packaging is open (bottle cap removed, jar lid off) and the action looks natural.";

export const PRODUCT_CONCEPTS = [
  {
    category: "Clean & Profesional (E-commerce)",
    items: [
      { id: "white_marketplace", label: "Latar Putih (Marketplace)", icon: "ShoppingBag", desc: "Fokus detail produk, background putih bersih, space tepi untuk katalog.", prompt: "Product photography focused on product details without other ornaments, clean pure white background with slight free space at the edges for marketplace catalog requirements, high quality, sharp focus." },
      { id: "white_studio", label: "White Studio", icon: "Box", desc: "Latar putih bersih, pencahayaan merata. Standar e-commerce.", prompt: "Clean white background studio photography, even lighting, professional e-commerce style, minimalist." },
      { id: "podium_minimal", label: "Podium Minimalis", icon: "Layers", desc: "Produk di atas podium geometris simpel dengan pencahayaan lembut.", prompt: "Product placed on a minimal geometric podium, soft pastel colors, clean composition, studio lighting." },
      { id: "white_minimal", label: "Putih Minimalis", icon: "Maximize", desc: "Ruang kosong luas dengan warna netral untuk kesan modern.", prompt: "Spacious minimalist composition, neutral colors, modern clean aesthetic, soft lighting, negative space." },
      { id: "concrete_grey", label: "Abu-abu Modern", icon: "Square", desc: "Latar semen atau abu-abu muda untuk kesan industrial yang elegan.", prompt: "Modern concrete or light grey background, industrial elegance, clean studio lighting, neutral tones." },
      { id: "industrial", label: "Industrial", icon: "Settings2", desc: "Latar semen kasar, metal, atau pipa untuk kesan tangguh.", prompt: "Industrial style product photography, raw concrete texture, metal elements, exposed pipes, warehouse aesthetic, dramatic lighting." },
      { id: "floating", label: "Melayang (Floating)", icon: "Wind", desc: "Efek produk melayang dinamis dengan pencahayaan dramatis.", prompt: "Floating product photography, zero gravity effect, dynamic angle, dramatic lighting, clean background." },
      { id: "luxury_reflect", label: "Pantulan Mewah", icon: "Monitor", desc: "Efek bayangan cermin (reflection) untuk produk premium.", prompt: "Premium product photography with reflection on glass/glossy surface, high-end feel, studio lighting." },
      { id: "soft_shadow", label: "Bayangan Lembut", icon: "CloudRain", desc: "Memberikan dimensi halus agar produk terlihat lebih nyata.", prompt: "Soft directional lighting creating subtle realistic dimensions, soft shadows, not flat, natural studio look." }
    ]
  },
  {
    category: "Lifestyle & Suasana",
    items: [
      { id: "kitchen_cozy", label: "Dapur Hangat", icon: "Coffee", desc: "Suasana dapur modern yang estetik dan homey.", prompt: "Product on a marble kitchen counter, morning sunlight, cozy atmosphere, blurred background elements like plants or utensils." },
      { id: "nature_outdoor", label: "Nuansa Alam", icon: "Leaf", desc: "Nuansa segar di luar ruangan dengan elemen alam.", prompt: "Outdoor nature product photography, sunlight, rocks, water or leaves, fresh and organic vibe." },
      { id: "tropical", label: "Vibe Tropis", icon: "Leaf", desc: "Memanfaatkan bayangan tanaman atau elemen alam.", prompt: "Tropical vibe, palm leaf shadows casting on product, fresh natural elements, summer atmosphere, bright." },
      { id: "luxury_dark", label: "Mewah & Elegan", icon: "Gem", desc: "Latar gelap untuk kesan premium.", prompt: "Luxury product photography, dark moody background, gold or silver accent lighting, elegant reflection, high-end vibe." },
      { id: "pastel_color", label: "Nuansa Pastel", icon: "Palette", desc: "Warna lembut & ceria.", prompt: "Soft pastel color palette background, cheerful and gentle, trendy aesthetic, soft lighting." },
      { id: "golden_hour", label: "Golden Hour", icon: "Sun", desc: "Cahaya pagi/sore yang hangat.", prompt: "Warm golden hour sunlight, organic shadows, morning/afternoon vibe, natural lighting, aesthetic." },
      { id: "vintage_grain", label: "Vintage Film", icon: "Film", desc: "Efek kamera analog.", prompt: "Retro film aesthetic, added film grain, slightly faded colors, analog camera style, nostalgic." },
      { id: "urban_cafe", label: "Kafe Urban", icon: "Coffee", desc: "Suasana kafe kasual.", prompt: "Casual workspace or cafe setting, wood or marble table surface, coffee shop vibe, lifestyle photography." }
    ]
  },
  {
    category: "Kreatif & Artistik",
    items: [
      { id: "creation_process", label: "Proses Pembuatan", icon: "Activity", desc: "Visual proses manufaktur atau crafting produk.", prompt: "Documentary style photography showing the manufacturing or creation process of the product. Hands of a craftsman, workshop environment, raw materials, tools, professional lighting, behind the scenes vibe." },
      { id: "social_frame", label: "Frame Media Sosial", icon: "Smartphone", desc: "Visual iklan 3D ultra-realistis di mana produk seolah keluar dari frame Instagram", prompt: "Gunakan foto referensi yang kamu berikan sebagai acuan utama. Buat sebuah visual iklan 3D ultra-realistis yang menampilkan [MAIN PRODUCT] sebagai objek utama yang terlihat seolah-olah menembus dan keluar dari sebuah frame postingan media sosial bergaya Instagram. Frame UI berwarna putih bersih melayang di udara dengan sedikit kemiringan perspektif, menampilkan elemen khas seperti ikon like, komentar, bookmark, dan navigasi bawah. Produk harus terlihat sangat detail, realistis, and premium, dengan tekstur material yang sesuai dengan bentuk aslinya, pantulan cahaya yang natural, serta detail kecil yang tajam. Partikel, serpihan, atau elemen kecil yang relevan dengan produk beterbangan di udara untuk menciptakan efek ledakan visual, seolah produk baru saja \"menerobos\" layar. Di sekitar produk terdapat ikon reaksi berbentuk hati dan elemen Ul media sosial yang melayang, memperkuat kesan viral dan modern. Latar belakang berupa gradasi warna solid yang bisa disesuaikan dengan identitas brand, dengan pencahayaan studio sinematik, rim light lembut, bayangan realistis di permukaan bawah, and depth of field dangkal agar fokus jatuh tajam pada produk. Hasil akhir harus ultra-sharp, hyper-realistic, bersolusi sangat tinggi, kaya warna namun tetap natural, bergaya iklan komersial premium setara kampanye brand besar, dengan komposisi bersih, dramatis, and fokus kuat pada objek utama." },
      { id: "doodle_pop", label: "Playful Doodle Pop", icon: "PenTool", desc: "Fotografi produk komersial yang ceria dengan latar pastel, hiasan doodle tangan 2D, dan properti 3D imut.", prompt: "Professional commercial photography of [INSERT YOUR PRODUCT HERE] centered on a clean wooden table. Soft pastel background (mint green or light yellow). Overlay cute hand-drawn 2D doodles: scribbly arrows, stars, hearts, and speech bubbles highlighting features. Surround with playful 3D props like scattered ingredients, mini plush toys, and wooden blocks. Bright soft studio lighting, high resolution, cheerful atmosphere, energetic and family-friendly aesthetic, 8k quality." },
      { id: "doodle_mascot", label: "Realistic Doodle Mascot", icon: "Smile", desc: "Produk realistis dengan karakter doodle lucu di lingkungan aslinya", prompt: "Use the original product photo as the main object and maintain its shape, color, texture, and labels perfectly. Add illustrative doodle-style hands and feet, a simple cute facial expression, and playful graphic elements to the product. The foreground and background must remain realistic, depicting a professional location relevant to the product category (F&B, skincare, fashion, electronics, or kids). The product acts as a living mascot in its natural environment. High quality, 8k resolution, commercial photography style." },
      { id: "exploded_prod", label: "Produk Meledak", icon: "Zap", desc: "Visual produk dengan efek ledakan bahan utama dan warna yang dramatis untuk menonjolkan energi, rasa, dan sensasi secara sinematik", prompt: "Foto produk ini tampil dalam konsep Produk ini meledak di tengah semburan warna and bahan-bahan utamanya (buah, coklat, kopi, daun teh, dsb.) yang melayang di udara dengan efek slow motion. Kesan: energi, rasa, sensasi — cocok buat minuman atau makanan ringan. Produk harus sama persis dengan aslinya, tidak boleh berubah bentuk, ukuran, warna, label, tulisan, atau gambar pada kemasan. Hanya ubah gaya visual, pencahayaan, and suasana di sekitar produk agar tampil lebih keren, unik, dan profesional resolusi tinggi." },
      { id: "dynamic_action", label: "Aksi Dinamis", icon: "Wind", desc: "Foto produk komersial ultra-realistis dengan efek aksi dramatis seperti cipratan dan partikel", prompt: "Foto produk komersial ultra-realistik dengan resolusi 4K yang menampilkan [NAMA PRODUK] sebagai pusat perhatian utama dengan detail tekstur yang tajam, dikelilingi oleh elemen aksi dinamis seperti cipratan cairan yang meledak, uap mengepul, partikel bahan yang melayang di udara, atau efek energi yang dramatis sesuai karakteristik produk. Pencahayaan harus sinematik and terarah untuk menciptakan kontras tinggi antara highlight dan bayangan, dipadukan dengan latar belakang tematik yang imersif dan sedikit buram (bokeh) untuk memperkuat konsep produk. Pastikan komposisi terlihat energetik dan berkualitas tinggi layaknya iklan viral, serta murni menampilkan visual produk and efek artistik tanpa ada teks, tulisan, logo, harga, atau elemen grafis promosi apa pun di dalam gambar." },
      { id: "mini_world", label: "Dunia Miniatur", icon: "Box", desc: "Produk dijadikan pusat sebuah diorama miniatur fotorealistis dengan figur kecil yang berinteraksi alami", prompt: "Gunakan foto produk yang diunggah sebagai referensi utama. Produk pada foto diperbesar dan dijadikan elemen pusat dalam sebuah dunia miniatur fotorealistis. Figur-figur miniatur berinteraksi secara alami dengan produk sesuai bentuk, fungsi, and tekstur aslinya. Lingkungan miniatur tercipta dari elemen visual yang menyatu dengan produk, penuh detail kecil dan storytelling yang realistis. Fokus tajam pada produk, tekstur dan warna asli tetap akurat, pencahayaan lembut, shallow depth of field, diorama miniatur fotorealistis, gaya fotografi produk profesional" },
      { id: "mini_shop", label: "Toko Miniatur", icon: "Home", desc: "Adegan fantasi realisme di mana produk raksasa bertransformasi menjadi bangunan toko unik mengikuti siluet aslinya.", prompt: "Sebuah adegan kota miniatur surealis di mana produk berukuran raksasa bertransformasi menjadi bangunan toko unik dengan bentuk arsitektur yang MENGIKUTI BENTUK ASLI PRODUK. Siluet, kontur, dan proporsi bangunan secara jelas menyerupai bentuk produk yang diunggah (misalnya botol tetap berbentuk botol, tube tetap berbentuk tube, box tetap berbentuk box). Produk tersebut menjadi struktur utama bangunan, sementara bagian bawah dan area masuk toko terintegrasi langsung ke dalam bentuk produk tersebut, bukan bangunan generik. Area toko, pintu masuk, jendela, and detail interior mini disesuaikan dengan karakter usaha produk, namun tetap mempertahankan bentuk fisik produk sebagai arsitektur utama. Dilengkapi etalase mini, properti kecil relevan, and lampu jalan mini. Suasana malam hari sinematik dengan cahaya interior hangat, pencahayaan dramatis, efek bokeh, partikel melayang, dan kabut tipis lembut. Gaya fantasi realisme dengan material sangat detail, fokus ultra tajam, efek tilt-shift miniatur, depth of field dangkal, dan storytelling visual premium. Ilustrasi komersial kelas atas, ultra-realistis, detail setara 8K." },
      { id: "flatlay", label: "Flatlay Estetik", icon: "LayoutGrid", desc: "Sudut pandang dari atas.", prompt: "90 degree top-down view flatlay, neat arrangement with aesthetic props, balanced composition, trendy style." },
      { id: "neon_cyber", label: "Neon Cyberpunk", icon: "Zap", desc: "Nuansa futuristik.", prompt: "Cyberpunk style product photography, neon blue and pink lighting, futuristic vibe, dark background." },
      { id: "water_splash", label: "Splash Air", icon: "Droplets", desc: "Efek cipratan segar.", prompt: "High speed photography of product with water splash, refreshing, crystal clear water, bright lighting." },
      { id: "sunlight_shadow", label: "Cahaya & Bayangan", icon: "Sun", desc: "Bayangan artistik.", prompt: "Harsh sunlight with artistic shadows from window blinds or plants." },
      { id: "duo_tone", label: "Duo Tone", icon: "Aperture", desc: "Kontras dua warna.", prompt: "Pop art style, bold contrasting duo-tone lighting, vibrant and artistic." },
      { id: "paper_craft", label: "Paper Craft", icon: "FileText", desc: "Tekstur kertas kreatif.", prompt: "Creative paper craft background, layered torn paper textures." },
      { id: "macro_bokeh", label: "Dreamy Bokeh", icon: "Eye", desc: "Detail macro.", prompt: "Macro photography, strong bokeh, sharp product texture, dreamy look." }
    ]
  }
];

export const PRODUCT_MODEL_CONCEPTS = [
  {
    category: "Grup A: Fungsional & Penggunaan (Action)",
    items: [
      { id: "live_action", label: "Aksi Nyata", icon: "Zap", desc: "Tunjukkan cara produk bekerja di tangan model.", prompt: "Model actively using the product in a real-life scenario, showing how it works, dynamic action shot." },
      { id: "close_int", label: "Interaksi Dekat", icon: "Hand", desc: "Fokus pada detail sentuhan tangan dan tekstur produk.", prompt: "Close-up shot focusing on the model's hands touching the product, highlighting texture and grip, detailed interaction." },
      { id: "daily_sol", label: "Solusi Harian", icon: "Sun", desc: "Jadikan produk bagian dari rutinitas manusia sehari-hari.", prompt: "Lifestyle photography showing the product integrated into the model's daily routine, casual and relatable." },
      { id: "the_demo", label: "Demonstrasi", icon: "MonitorPlay", desc: "Pose model yang menonjolkan fitur utama produk Anda.", prompt: "Model demonstrating the main feature of the product, clear and instructional pxse." },
      { id: "user_pow", label: "POV Pengguna", icon: "ScanSearch", desc: "Sudut pandang mata pengguna saat memegang produk.", prompt: "First-person point of view (POV) shot, looking at the product being held by hands, immersive perspective." }
    ]
  },
  {
    category: "Grup B: Latar & Suasana (Environment)",
    items: [
      { id: 'beauty_closeup', label: 'Beauty Close-Up', icon: "Sparkles", desc: 'Fokus pada wajah model yang menggunakan produk (cocok untuk skincare/kosmetik).', prompt: 'Close-up shot focusing on the model\'s face using the product, ideal for skincare/cosmetics/jewelry, high detail, flawless skin texture, professional beauty lighting.' },
      { id: 'lookbook', label: 'Lookbook Pose', icon: "UserCheck", desc: 'Foto model seluruh badan atau setengah badan dengan gaya ala katalog fashion.', prompt: 'Full body or half body shot, fashion catalog style, professional model posing, clean background or simple setting, stylish outfit.' },
      { id: "workspace", label: "Ruang Kerja", icon: "Monitor", desc: "Suasana produktif untuk gadget, alat kantor, atau kursus digital.", prompt: "Product and model in a professional workspace setting, office or desk environment, professional atmosphere." },
      { id: "urban", label: "Gaya Urban", icon: "MapPin", desc: "Vibe modern di latar kota untuk produk otomotif dan fashion.", prompt: "Modern urban city background, street style vibe, model posing with product in a city setting." },
      { id: "homey", label: "Kenyamanan Rumah", icon: "Home", desc: "Sentuhan hangat untuk produk rumah tangga, hobi, and makanan.", prompt: "Cozy home environment, warm lighting, model relaxing with the product, domestic vibe." },
      { id: "explorer", label: "Petualangan", icon: "Mountain", desc: "Tampilan tangguh untuk produk sport, otomotif, and aktivitas outdoor.", prompt: "Outdoor adventure setting, rugged and tough look, model posing with product in a city setting." },
      { id: 'sporty', label: 'Sporty Motion', icon: "Zap", desc: 'Model dalam posisi bergerak atau berolahraga, efektif untuk produk sport.', prompt: 'Model in action, exercising or moving dynamically, wearing sportswear, high energy, sharp focus on product, outdoor or gym setting.' },
      { id: "pro_studio", label: "Studio Profesional", icon: "Camera", desc: "Gaya katalog bersih yang menonjolkan kredibilitas brand.", prompt: "Clean studio background, professional lighting, model posing formally with product, catalog style." }
    ]
  },
  {
    category: "Grup C: Emosi & Branding (Psychological)",
    items: [
      { id: "playful_doodle_pop_model", label: "Playful Doodle Pop", icon: "PenTool", desc: "Fotografi cerah dengan latar pastel dan overlay ilustrasi doodle tangan yang ceria, lucu, dan penuh elemen dekoratif.", prompt: "Professional bright photography of [INSERT YOUR PRODUCT/MODEL HERE] centered in a cheerful pastel setting. Overlay playful, hand-drawn 2D doodles in a cute sketch style: white outlines around the main subject, speech bubbles with text, arrows, stars, small chibi characters, and decorative elements like hearts or leaves. Soft, even studio lighting. The overall atmosphere is energetic, fun, and charming. High resolution, 8k quality." },
      { id: "satisfaction", label: "Ekspresi Puas", icon: "Smile", desc: "Fokus pada kebahagiaan model setelah menggunakan produk.", prompt: "Model smiling or looking satisfied after using the product, conveying happiness and positive emotion." },
      { id: "elegant", label: "Gaya Elegan", icon: "Gem", desc: "Kesan mewah dan premium untuk produk eksklusif Anda.", prompt: "Luxury aesthetic, elegant model styling, premium lighting, high-end vibe." },
      { id: "energetic", label: "Semangat Aktif", icon: "Zap", desc: "Pose dinamis yang penuh energi untuk sport dan kesehatan.", prompt: "High energy pose, dynamic movement, sport or fitness theme, active model." },
      { id: "focus", label: "Fokus Serius", icon: "Eye", desc: "Model dalam konsentrasi tinggi saat menggunakan produk.", prompt: "Model looking concentrated and serious while using the product, intense focus." },
      { id: "relaxing", label: "Momen Santai", icon: "Coffee", desc: "Kesan rileks untuk produk kesehatan, makanan, atau hiburan.", prompt: "Relaxed pose, chill atmosphere, model enjoying leisure time with the product." }
    ]
  },
  {
    category: "Grup D: Estetika Kontemporer (Creative)",
    items: [
      { id: "creation_process", label: "Proses Pembuatan", icon: "Activity", desc: "Visual proses manufaktur atau crafting produk melibatkan model.", prompt: "Documentary style photography showing the model participating in the manufacturing or creation process of the product. Hands of the model or model interacting with raw materials and tools, workshop environment, professional lighting, behind the scenes vibe." },
      { id: "social_frame", label: "Frame Media Sosial", icon: "Smartphone", desc: "Visual iklan 3D ultra-realistis di mana produk seolah keluar dari frame Instagram", prompt: "Gunakan foto referensi yang kamu berikan sebagai acuan utama. Buat sebuah visual iklan 3D ultra-realistis yang menampilkan [MAIN PRODUCT] sebagai objek utama yang terlihat seolah-olah menembus and keluar dari sebuah frame postingan media sosial bergaya Instagram. Frame UI berwarna putih bersih melayang di udara dengan sedikit kemiringan perspektif, menampilkan elemen khas seperti ikon like, komentar, bookmark, dan navigasi bawah. Produk harus terlihat sangat detail, realistis, and premium, dengan tekstur material yang sesuai dengan bentuk aslinya, pantulan cahaya yang natural, serta detail kecil yang tajam. Partikel, serpihan, atau elemen kecil yang relevan dengan produk beterbangan di udara untuk menciptakan efek ledakan visual, seolah produk baru saja \"menerobos\" layar. Di sekitar produk terdapat ikon reaksi berbentuk hati and elemen Ul media sosial yang melayang, memperkuat kesan viral dan modern. Latar belakang berupa gradasi warna solid yang bisa disesuaikan dengan identitas brand, dengan pencahayaan studio sinematik, rim light lembut, bayangan realistis di permukaan bawah, and depth of field dangkal agar fokus jatuh tajam pada produk. Hasil akhir harus ultra-sharp, hyper-realistic, bersolusi sangat tinggi, kaya warna namun tetap natural, bergaya iklan komersial premium setara kampanye brand besar, dengan komposisi bersih, dramatis, and fokus kuat pada objek utama." },
      { id: 'hand_frame', label: 'Hand in Frame', icon: "Hand", desc: 'Hanya memperlihatkan tangan model yang memegang produk (Minimalis).', prompt: 'Minimalist composition showing only the model\'s hands holding/opening/using the product, focus on product details, clean aesthetic.' },
      { id: 'ugc_selfie', label: 'UGC Style (Selfie)', icon: "Smartphone", desc: 'Foto selfie otentik oleh model, membangun kepercayaan (Authentic).', prompt: 'Selfie style shot taken by the model, holding the product, authentic social media aesthetic, casual and trustworthy.' },
      { id: "influencer", label: "Gaya Kreator", icon: "Smartphone", desc: "Pose ala konten kreator yang sedang memberikan rekomendasi.", prompt: "Social media influencer style, model holding product up to camera, recommending it, trendy aesthetic." },
      { id: "shadow", label: "Bayangan Estetik", icon: "Moon", desc: "Permainan cahaya artistik untuk kesan modern dan unik.", prompt: "Artistic lighting with creative shadows on model and product, modern and moody." },
      { id: "minimal", label: "Minimalis Manusia", icon: "UserRound", desc: "Model sebagai pelengkap agar produk tetap jadi bintang utama.", prompt: "Minimalist composition, clean background, model features subtle, product is the main star." },
      { id: "unboxing", label: "Unboxing Joy", icon: "Package", desc: "Tangkap kegembiraan saat produk pertama kali dibuka.", prompt: "Model captured in the moment of opening the product packaging, expression of excitement and joy." },
      { id: "texture", label: "Sentuhan Tekstur", icon: "Fingerprint", desc: "Model yang merasakan kualitas material produk secara detail.", prompt: "Model interacting with the material of the product, emphasizing tactile feeling and quality." }
    ]
  }
];

export const STORYBOARD_CONCEPTS = [
  {
    category: "Kategori: Produk Saja (Product Only)",
    items: [
      { id: "b_roll", label: "Cinematic B-Roll", icon: "Film", desc: "Teknik pengambilan gambar sinematik dengan gerakan kamera lambat dan pencahayaan dramatis untuk menonjolkan estetika detail produk secara artistik dan profesional." },
      { id: "min_unboxing", label: "Minimalist Unboxing", icon: "Package", desc: "Proses pembukaan kemasan produk dengan penataan minimalis yang bersih, rapi, dan estetik untuk memberikan kesan eksklusif bagi calon pembeli potensial." },
      { id: "360_showcase", label: "360° Showcase", icon: "RotateCcw", desc: "Produk diputar secara menyeluruh untuk memperlihatkan setiap detail dari berbagai sudut pandang berbeda guna memberikan pemahaman visual yang lengkap bagi audiens." },
      { id: "stop_motion", label: "Stop Motion Magic", icon: "Clock", desc: "Animasi produk yang bergerak secara ajaib atau berubah bentuk secara kreatif untuk menciptakan daya tarik visual yang unik dan memikat perhatian penonton." },
      { id: "macro_details", label: "Macro Details", icon: "ZoomIn", desc: "Pengambilan gambar jarak dekat yang ekstrim untuk menyoroti tekstur material, kualitas bahan, serta detail kecil produk yang sering terlewatkan oleh mata biasa." },
      { id: "sensory_asmr", label: "Sensory ASMR", icon: "Mic", desc: "Fokus pada stimulasi sensorik melalui suara autentik ketukan atau tuangan produk untuk menciptakan pengalaman audio visual yang menenangkan dan sangat memuaskan." },
      { id: "feature_highlight", label: "Feature Highlight", icon: "List", desc: "Seri potongan video cepat yang menonjolkan fungsi utama serta keunggulan produk secara padat agar informasi tersampaikan dengan efektif kepada para calon pembeli." },
      { id: "floating_prod", label: "Floating Product", icon: "Wind", desc: "Efek visual di mana produk terlihat melayang secara dinamis dengan latar belakang artistik untuk menciptakan kesan futuristik, ringan, dan sangat modern." }
    ]
  }
];

export const STORYBOARD_MODEL_CONCEPTS = [
  {
    category: "Kategori: Produk + Model (Lifestyle & Action)",
    items: [
      { id: "daily_lifestyle", label: "Daily Lifestyle", icon: "Sun", desc: "Menunjukkan produk saat digunakan dalam aktivitas sehari-hari untuk memberikan gambaran nyata mengenai manfaat serta fungsionalitas produk bagi gaya hidup pengguna." },
      { id: "grwm", label: "GRWM / Style Guide", icon: "Sparkles", desc: "Panduan gaya di mana model bersiap-siap menggunakan produk kecantikan atau fashion untuk menginspirasi audiens dalam memadupadankan koleksi produk yang tersedia." },
      { id: "transformation", label: "The Transformation", icon: "Zap", desc: "Visualisasi perbandingan hasil nyata sebelum dan sesudah menggunakan produk untuk membuktikan efektivitas serta kualitas solusi yang ditawarkan secara langsung dan transparan." },
      { id: "honest_review", label: "Honest Review", icon: "MessageCircle", desc: "Model memberikan testimoni jujur di depan kamera mengenai pengalaman menggunakan produk guna membangun kepercayaan serta kredibilitas brand di mata audiens." },
      { id: "pov", label: "Point of View (POV)", icon: "Eye", desc: "Pengambilan gambar dari sudut pandang orang pertama saat menggunakan produk untuk menciptakan pengalaman yang mendalam seolah penonton sedang mencoba produk sendiri." },
      { id: "urban_walk", label: "Urban Street Walk", icon: "MapPin", desc: "Model bergerak aktif di lingkungan luar ruangan untuk menunjukkan fleksibilitas serta ketahanan produk dalam menghadapi berbagai situasi nyata di dunia urban." },
      { id: "step_guide", label: "Step-by-Step Guide", icon: "ListOrdered", desc: "Tutorial langkah demi langkah yang diperagakan oleh model untuk membantu audiens memahami cara pemakaian produk secara benar, mudah, dan sangat praktis." },
      { id: "social_trends", label: "Social Trends", icon: "TrendingUp", desc: "Mengikuti tren transisi atau gaya pengeditan video yang sedang viral untuk meningkatkan jangkauan konten serta daya tarik bagi audiens di media sosial." }
    ]
  }
];

export const VOICES = [ 
  { id: "Puck", label: "Pria Semangat", gender: "male" }, 
  { id: "Charon", label: "Pria Berat", gender: "male" }, 
  { id: "Aoede", label: "Wanita Ceria", gender: "female" }, 
  { id: "Kore", label: "Wanita Dewasa", gender: "female" }, 
  { id: "Leda", label: "Wanita Lembut", gender: "female" }, 
  { id: "Zephyr", label: "Wanita Berita", gender: "female" } 
];

export const VOICE_CATEGORIES = [
  { id: 'netral', label: 'Gaya Netral & Umum', icon: 'Monitor' },
  { id: 'fashion', label: 'Produk Fashion & Beauty', icon: 'Sparkles' },
  { id: 'digital', label: 'Produk Digital & Teknologi', icon: 'Smartphone' },
  { id: 'rumah', label: 'Produk Rumah Tangga & Keluarga', icon: 'Home' },
  { id: 'finansial', label: 'Produk Finansial & Properti', icon: 'TrendingUp' },
  { id: 'makanan', label: 'Produk Makanan & Minuman', icon: 'ShoppingBag' },
  { id: 'gaming', label: 'Produk Gaming & Entertainment', icon: 'Gamepad2' },
  { id: 'aksen', label: 'Opsi Aksen Bahasa', icon: 'MapPin' }
];

export const VOICE_STYLES = [
  // 1. Gaya Netral
  { id: 'natural_conv', categoryId: 'netral', label: 'Percakapan Alami', desc: 'Santai, ramah, seperti ngobrol langsung.', instruction: 'Casual and friendly conversational tone, speaking directly to the audience.' },
  { id: 'prof_neutral', categoryId: 'netral', label: 'Netral Profesional', desc: 'Formal ringan, bersih, brand terpercaya.', instruction: 'Clean, professional, and slightly formal neutral tone.' },
  { id: 'energetic_sales', categoryId: 'netral', label: 'Penjualan Energik', desc: 'Semangat, cepat, cocok promo & diskon.', instruction: 'High energy, fast-paced, persuasive sales tone for promotions.' },
  { id: 'soft_persuasive', categoryId: 'netral', label: 'Persuasif Lembut', desc: 'Lembut tapi meyakinkan (Skincare/Parenting).', instruction: 'Gentle, soft, yet convincing and trustworthy persuasive tone.' },
  { id: 'confident_auth', categoryId: 'netral', label: 'Wibawa Percaya Diri', desc: 'Tegas dan kredibel, cocok produk premium.', instruction: 'Authoritative, firm, and highly credible tone for luxury brands.' },
  { id: 'whisper_style', categoryId: 'netral', label: 'Berbisik', desc: 'Suara bisikan lembut, intens dan misterius.', instruction: 'Whisper tone, soft and breathy, very low volume but audible, intimate and intense.' },

  // 2. Fashion & Beauty
  { id: 'elegant_luxury', categoryId: 'fashion', label: 'Nada Mewah Elegan', desc: 'Halus, berkelas, tempo lambat.', instruction: 'Classy, sophisticated, and smooth tone with slow pacing.' },
  { id: 'trendy_genz', categoryId: 'fashion', label: 'Tren Gen-Z', desc: 'Ceria, kekinian, sedikit ekspresif.', instruction: 'Upbeat, youthful, and expressive tone following Gen-Z trends.' },
  { id: 'soft_feminine', categoryId: 'fashion', label: 'Feminin Lembut', desc: 'Lembut dan menenangkan.', instruction: 'Soft, delicate, and calming feminine tone.' },
  { id: 'bold_glam', categoryId: 'fashion', label: 'Berani & Glamor', desc: 'Percaya diri, glamor, energi tinggi.', instruction: 'Confident, high-fashion, and glamorous energetic tone.' },
  { id: 'influencer_style', categoryId: 'fashion', label: 'Gaya Influencer', desc: 'Review jujur ala konten kreator.', instruction: 'Authentic creator-style review tone, approachable and itable.' },

  // 3. Digital & Teknologi
  { id: 'tech_explainer', categoryId: 'digital', label: 'Penjelasan Teknologi', desc: 'Informatif, jelas, sistematis.', instruction: 'Clear, systematic, and informative educational tech tone.' },
  { id: 'startup_pitch', categoryId: 'digital', label: 'Nada Pitch Startup', desc: 'Semangat, visioner, inspiratif.', instruction: 'Visionary, upbeat, and inspiring startup pitch tone.' },
  { id: 'calm_ai', categoryId: 'digital', label: 'Suara AI Tenang', desc: 'Tenang, futuristik, modern.', instruction: 'Calm, futuristic, clean, and modern AI-inspired tone.' },
  { id: 'data_auth', categoryId: 'digital', label: 'Otoritas Berbasis Data', desc: 'Tegas dan meyakinkan.', instruction: 'Firm, factual, and data-driven authoritative tone.' },
  { id: 'minimalist_modern', categoryId: 'digital', label: 'Modern Minimalis', desc: 'Bersih, tempo stabil, profesional.', instruction: 'Clean, stable tempo, minimalist and professional tone.' },

  // 4. Rumah Tangga
  { id: 'warm_family', categoryId: 'rumah', label: 'Nada Keluarga Hangat', desc: 'Hangat dan keibuan/keayahaan.', instruction: 'Warm, nurturing, and family-oriented tone.' },
  { id: 'friendly_neighbor', categoryId: 'rumah', label: 'Tetangga Ramah', desc: 'Rekomendasi ala tetangga.', instruction: 'Approachable, friendly neighborly recommendation tone.' },
  { id: 'practical_helper', categoryId: 'rumah', label: 'Pembantu Praktis', desc: 'Fokus solusi, tidak berlebihan.', instruction: 'Pragmatic, helpful, and direct solution-focused tone.' },
  { id: 'cheerful_mom', categoryId: 'rumah', label: 'Gaya Ibu Ceria', desc: 'Ceria dan energik.', instruction: 'Energetic, happy, and cheerful parental tone.' },
  { id: 'trust_adult', categoryId: 'rumah', label: 'Dewasa Terpercaya', desc: 'Dewasa dan bijak.', instruction: 'Mature, wise, and highly reliable adult tone.' },

  // 5. Finansial
  { id: 'auth_finance', categoryId: 'finansial', label: 'Otoritas Finansial', desc: 'Tegas, stabil, terpercaya.', instruction: 'Stable, font, and trustworthy financial expert tone.' },
  { id: 'investment_adv', categoryId: 'finansial', label: 'Penasihat Investasi', desc: 'Tenang dan meyakinkan.', instruction: 'Calm, persuasive, and professional financial advisor tone.' },
  { id: 'wealth_builder', categoryId: 'finansial', label: 'Pembangun Kekayaan', desc: 'Inspirasional dan bertenaga.', instruction: 'Motivational, inspiring, and powerful wealth-building tone.' },
  { id: 'corp_formal', categoryId: 'finansial', label: 'Formal Korporat', desc: 'Formal profesional.', instruction: 'Strictly formal and corporate professional tone.' },
  { id: 'serious_doc', categoryId: 'finansial', label: 'Dokumenter Serius', desc: 'Dalam, serius, kredibel.', instruction: 'Deep, serious, and narrative documentary tone.' },

  // 6. Makanan & Minuman
  { id: 'appetizing', categoryId: 'makanan', label: 'Menggugah Selera', desc: 'Semangat, ekspresif.', instruction: 'Energetic, mouth-watering, and highly expressive food tone.' },
  { id: 'fun_casual', categoryId: 'makanan', label: 'Santai & Seru', desc: 'Santai dan ceria.', instruction: 'Playful, light-hearted, and casual food/drink tone.' },
  { id: 'prem_culinary', categoryId: 'makanan', label: 'Kuliner Premium', desc: 'Lambat, elegan, mewah.', instruction: 'Slow-paced, luxurious, and elegant high-end culinary tone.' },
  { id: 'street_food', categoryId: 'makanan', label: 'Energik Kaki Lima', desc: 'Cepat, ramai, semangat.', instruction: 'Fast, load, and high-energy street food vendor style tone.' },
  { id: 'family_feast', categoryId: 'makanan', label: 'Nada Perjamuan Keluarga', desc: 'Hangat dan mengundang.', instruction: 'Warm, inviting, and community-focused dining tone.' },

  // 7. Gaming & Entertainment
  { id: 'hype_trailer', categoryId: 'gaming', label: 'Suara Trailer Hype', desc: 'Dramatis, intens, kuat.', instruction: 'Dramatic, intense, and deep cinematic trailer tone.' },
  { id: 'streamer_style', categoryId: 'gaming', label: 'Gaya Streamer', desc: 'Santai tapi heboh.', instruction: 'Casual, loud, reactive, and hyped streamer-style tone.' },
  { id: 'epic_cinematic', categoryId: 'gaming', label: 'Sinematik Epik', desc: 'Dalam, membangun perlahan.', instruction: 'Deep, low-pitched, and building epic narrative tone.' },
  { id: 'playful_cartoon', categoryId: 'gaming', label: 'Kartun Ceria', desc: 'Ceria dan berkarakter.', instruction: 'High-pitched, animated, and character-driven cheerful tone.' },
  { id: 'dark_mystery', categoryId: 'gaming', label: 'Misteri Gelap', desc: 'Misterius dan dalam.', instruction: 'Low, mysterious, breathy, and deep dark tone.' },

  // 8. Aksen Indonesia
  { id: 'id_netral', categoryId: 'aksen', label: 'Netral', desc: 'Standar Nasional (Baku).', instruction: 'Standard Neutral Indonesian (Bahasa Indonesia baku).' },
  { id: 'id_formal', categoryId: 'aksen', label: 'Penyiar Formal', desc: 'Gaya penyiar berita.', instruction: 'Formal broadcaster Indonesian accent.' },
  { id: 'id_gaul', categoryId: 'aksen', label: 'Gaul Jakarta', desc: 'Gaya Jakarta kekinian.', instruction: 'Casual Jakarta slang Indonesian accent.' },
  { id: 'id_batak', categoryId: 'aksen', label: 'Semi-Batak', desc: 'Tegas & kuat.', instruction: 'Indonesian spoken with a firm, strong Batak-style cadence.' },
  { id: 'id_sunda', categoryId: 'aksen', label: 'Sunda Lembut', desc: 'Lembut dan mengayun.', instruction: 'Indonesian spoken with a soft, melodic Sundanese lilt.' },
  { id: 'id_jawa', categoryId: 'aksen', label: 'Jawa Halus', desc: 'Halus dan sopan.', instruction: 'Indonesian spoken with a gentle, polite Javanese cadence.' },
  { id: 'id_timur', categoryId: 'aksen', label: 'Timur Energik', desc: 'Energik dan tegas.', instruction: 'Indonesian spoken with high energy Eastern Indonesia cadence.' },
  { id: 'id_melayu', categoryId: 'aksen', label: 'Melayu Ramah', desc: 'Ramah dan berirama.', instruction: 'Indonesian spoken with a friendly Malay-style rhythm.' },
];

export const VOICE_AGES = [
  { id: 'Child', label: 'ANAK', instruction: "PERSONA: A 7-year-old child. VOCAL CHARACTERISTICS: High-pitched, very youthful, innocent, playful, and energetic. ABSOLUTELY NO adult resonance or deep bass. The voice must sound like a real young child." },
  { id: 'Teen', label: 'REMAJA', instruction: "PERSONA: A 15-year-old teenager. VOCAL CHARACTERISTICS: Youthful timbre, casual, slightly higher pitch than an adult but lower than a child. Sounds like a high school student." },
  { id: 'Young', label: 'MUDA', instruction: "PERSONA: A 22-year-old young adult. VOCAL CHARACTERISTICS: Bright, vibrant, clear, and full of life. Modern and trendy tone." },
  { id: 'Adult', label: 'DEWASA', instruction: "PERSONA: A 40-year-old mature adult. VOCAL CHARACTERISTICS: Balanced, professional, authoritative, stable, and confident." },
  { id: 'Mature', label: 'SENIOR', instruction: "PERSONA: A 70-year-old senior. VOCAL CHARACTERISTICS: Wise, calm, slightly raspy, breathy, slower pace, and may have a slight natural tremor. Sounds like a grandparent." }
];

export const THUMBNAIL_STYLES = [ 
  { id: "viral", label: "Viral / Clickbait", desc: "Warna cerah, kontras tinggi, ekspresi wajah terkejut, teks besar." }, 
  { id: "professional", label: "Professional", desc: "Bersih, minimalis, layout teratur, font sans-serif elegan." }, 
  { id: "gaming", label: "Gaming / E-Sport", desc: "Nuansa neon, dark mode, efek glow, energik." }, 
  { id: "vlog", label: "Vlog / Lifestyle", desc: "Natural, terang, candid, filter estetik." }, 
  { id: "educational", label: "Edukasi / Info", desc: "Ilustratif, ikon grafis jelas, split screen comparison." }, 
  { id: "dramatic", label: "Cinematic / Drama", desc: "Pencahayaan dramatis, moody, bokeh, komposisi film." } 
];

export const POSTER_STYLES = [
  { id: "minimalist", label: "Minimalist", desc: "Bersih, modern, fokus pada tipografi dan ruang kosong." },
  { id: "event", label: "Event / Konser", desc: "Warna berani, energik, teks besar, nuansa pesta." },
  { id: "promotion", label: "Sale / Promo", desc: "Mendesak, kontras tinggi, fokus pada angka diskon." },
  { id: "corporate", label: "Bisnis / Korporat", desc: "Profesional, terpercaya, palet warna biru/abu." },
  { id: "artistic", label: "Artistik", desc: "Abstrak, kreatif, komposisi unik, tekstur." },
  { id: "retro", label: "Vintage / Retro", desc: "Nostalgia, font klasik, efek grain/kertas tua." },
  { id: "elegant", label: "Elegan & Mewah", desc: "Premium, sophisticated, palet emas/hitam, font serif." },
  { id: "pop", label: "Pop & Ceria", desc: "Warna-warni cerah, playful, elemen fun, target audiens muda." },
  { id: "natural", label: "Natural Organik", desc: "Nuansa alam, hijau/bumi, tekstur kertas daur ulang, segar." },
  { id: "futuristic", label: "Futuristik Neon", desc: "Cyberpunk, glow in the dark, teknologi tinggi, modern." }
];

export const LOGO_STYLES: { id: string; label: string; desc?: string; icon?: string }[] = [
  { id: "minimalist", label: "Minimalist", desc: "Simpel & Bersih", icon: "Box" },
  { id: "vintage", label: "Vintage", desc: "Retro & Klasik", icon: "RotateCcw" },
  { id: "3d_modern", label: "3D Modern", desc: "Futuristik", icon: "Monitor" },
  { id: "abstract", label: "Abstrak", desc: "Unik & Artistik", icon: "Aperture" },
  { id: "mascot", label: "Mascot", desc: "Karakter", icon: "UserCheck" },
  { id: "geometric", label: "Geometric", desc: "Bentuk Geometris", icon: "Layers" },
  { id: "lettermark", label: "Lettermark", desc: "Inisial", icon: "FileText" },
  { id: "wordmark", label: "Wordmark", desc: "Teks Fokus", icon: "List" },
  { id: "emblem", label: "Emblem", desc: "Badge Klasik", icon: "Zap" },
  { id: "watercolor", label: "Watercolor", desc: "Cat Air", icon: "Droplets" }
];

export const CAROUSEL_DESIGN_CONCEPTS = [
    {
      category: "Clean & Profesional (E-commerce)",
      items: [
        { id: "white_studio", label: "Studio Putih", icon: "Box", desc: "Latar putih bersih.", prompt: "Clean white background studio photography, even lighting, professional e-commerce style, minimalist." },
        { id: "podium_minimal", label: "Podium Minimalis", icon: "Layers", desc: "Produk di atas podium.", prompt: "Product placed on a minimal geometric podium, soft pastel colors, clean composition, studio lighting." },
        { id: "white_minimal", label: "Putih Minimalis", icon: "Maximize", desc: "Ruang kosong luas.", prompt: "Spacious minimalist composition, neutral colors, modern clean aesthetic, soft lighting, negative space." },
        { id: "concrete_grey", label: "Beton Modern", icon: "Square", desc: "Latar semen industrial.", prompt: "Modern concrete or light grey background, industrial elegance, clean studio lighting, neutral tones." },
        { id: "industrial", label: "Industrial", icon: "Settings2", desc: "Latar kasar tangguh.", prompt: "Industrial style product photography, raw concrete texture, metal elements, exposed pipes, warehouse aesthetic, dramatic lighting." },
        { id: "floating", label: "Melayang", icon: "Wind", desc: "Efek melayang dinamis.", prompt: "Floating product photography, zero gravity effect, dynamic angle, dramatic lighting, clean background." },
        { id: "luxury_reflect", label: "Pantulan Mewah", icon: "Monitor", desc: "Efek cermin premium.", prompt: "Premium product photography with reflection on glass/glossy surface, high-end feel, studio lighting." },
        { id: "soft_shadow", label: "Bayangan Halus", icon: "CloudRain", desc: "Dimensi natural.", prompt: "Soft directional lighting creating subtle realistic dimensions, soft shadows, not flat, natural studio look." }
      ]
    },
    {
      category: "Lifestyle & Suasana",
      items: [
        { id: "kitchen_cozy", label: "Dapur Nyaman", icon: "Coffee", desc: "Dapur estetik.", prompt: "Product on a marble kitchen counter, morning sunlight, cozy atmosphere, blurred background elements like plants or utensils." },
        { id: "nature_outdoor", label: "Alam Terbuka", icon: "Leaf", desc: "Segar dengan alam.", prompt: "Outdoor nature product photography, sunlight, rocks, water or leaves, fresh and organic vibe." },
        { id: "tropical", label: "Tropis", icon: "Leaf", desc: "Bayangan daun.", prompt: "Tropical vibe, palm leaf shadows casting on product, fresh natural elements, summer atmosphere, bright." },
        { id: "luxury_dark", label: "Gelap Mewah", icon: "Gem", desc: "Latar gelap premium.", prompt: "Luxury product photography, dark moody background, gold or silver accent lighting, elegant reflection, high-end vibe." },
        { id: "pastel_color", label: "Warna Pastel", icon: "Palette", desc: "Warna lembut.", prompt: "Soft pastel color palette background, cheerful and goldent, trendy aesthetic, soft lighting." },
        { id: "golden_hour", label: "Golden Hour", icon: "Sun", desc: "Cahaya hangat sore.", prompt: "Warm golden hour sunlight, organic shadows, morning/afternoon vibe, natural lighting, aesthetic." },
        { id: "vintage_grain", label: "Vintage Film", icon: "Film", desc: "Efek kamera analog.", prompt: "Retro film aesthetic, added film grain, slightly faded colors, analog camera style, nostalgic." },
        { id: "urban_cafe", label: "Kafe Kota", icon: "Coffee", desc: "Suasana kafe.", prompt: "Casual workspace or cafe setting, wood or marble table surface, coffee shop vibe, lifestyle photography." }
      ]
    },
    {
      category: "Kreatif & Artistik",
      items: [
        { id: "creation_process", label: "Proses Pembuatan", icon: "Activity", desc: "Visual proses manufaktur atau crafting produk.", prompt: "Documentary style photography showing the manufacturing or creation process of the product. Hands of a craftsman, workshop environment, raw materials, tools, professional lighting, behind the scenes vibe." },
        { id: "social_frame", label: "Frame Media Sosial", icon: "Smartphone", desc: "Visual iklan 3D ultra-realistis di mana produk seolah keluar dari frame Instagram", prompt: "Gunakan foto referensi yang kamu berikan sebagai acuan utama. Buat sebuah visual iklan 3D ultra-realistis yang menampilkan [MAIN PRODUCT] sebagai objek utama yang terlihat seolah-olah menembus and keluar dari sebuah frame postingan media sosial bergaya Instagram. Frame UI berwarna putih bersih melayang di udara dengan sedikit kemiringan perspektif, menampilkan elemen khas seperti ikon like, komentar, bookmark, dan navigasi bawah. Produk harus terlihat sangat detail, realistis, and premium, dengan tekstur material yang sesuai with bentuk aslinya, pantulan cahaya yang natural, serta detail kecil yang tajam. Partikel, serpihan, atau elemen kecil yang relevan dengan produk beterbangan di udara untuk menciptakan efek ledakan visual, seolah produk baru saja \"menerobos\" layar. Di sekitar produk terdapat ikon reaksi berbentuk hati and elemen Ul media sosial yang melayang, memperkuat kesan viral dan modern. Latar belakang berupa gradasi warna solid yang bisa disesuaikan dengan identitas brand, dengan pencahayaan studio sinematik, rim light lembut, bayangan realistis di permukaan bawah, and depth of field dangkal agar fokus jatuh tajam pada produk. Hasil akhir harus ultra-sharp, hyper-realistic, bersolusi sangat tinggi, kaya warna namun tetap natural, bergaya iklan komersial premium setara kampanye brand besar, dengan komposisi bersih, dramatis, and fokus kuat pada objek utama." },
        { id: "doodle_pop", label: "Playful Doodle Pop", icon: "PenTool", desc: "Fotografi produk komersial yang ceria dengan latar pastel, hiasan doodle tangan 2D, dan properti 3D imut.", prompt: "Professional commercial photography of [INSERT YOUR PRODUCT HERE] centered on a clean wooden table. Soft pastel background (mint green or light yellow). Overlay cute hand-drawn 2D doodles: scribbly arrows, stars, hearts, and speech bubbles highlighting features. Surround with playful 3D props like scattered ingredients, mini plush toys, and wooden blocks. Bright soft studio lighting, high resolution, cheerful atmosphere, energetic and family-friendly aesthetic, 8k quality." },
        { id: "doodle_mascot", label: "Realistic Doodle Mascot", icon: "Smile", desc: "Produk realistis dengan karakter doodle lucu di lingkungan aslinya", prompt: "Use the original product photo as the main object and maintain its shape, color, texture, and labels perfectly. Add illustrative doodle-style hands and feet, a simple cute facial expression, and playful graphic elements to the product. The foreground and background must remain realistic, depicting a professional location relevant to the product category (F&B, skincare, fashion, electronics, or kids). The product acts as a living mascot in its natural environment. High quality, 8k resolution, commercial photography style." },
        { id: "exploded_prod", label: "Produk Meledak", icon: "Zap", desc: "Visual produk dengan efek ledakan bahan utama dan warna yang dramatis untuk menonjolkan energi, rasa, and sensasi secara sinematik", prompt: "Foto produk ini tampil dalam konsep Produk ini meledak di tengah semburan warna and bahan-bahan utamanya (buah, coklat, kopi, daun teh, dsb.) yang melayang di udara dengan efek slow motion. Kesan: energi, rasa, sensasi — cocok buat minuman atau makanan ringan. Produk harus sama persis dengan aslinya, tidak boleh berubah bentuk, ukuran, warna, label, tulisan, atau gambar pada kemasan. Hanya ubah gaya visual, pencahayaan, and suasana di sekitar produk agar tampil lebih keren, unik, dan profesional resolusi tinggi." },
        { id: "dynamic_action", label: "Aksi Dinamis", icon: "Wind", desc: "Foto produk komersial ultra-realistis dengan efek aksi dramatis seperti cipratan dan partikel", prompt: "Foto produk komersial ultra-realistik dengan resolusi 4K yang menampilkan [NAMA PRODUK] sebagai pusat perhatian utama with detail tekstur yang tajam, dikelilingi oleh elemen aksi dinamis seperti cipratan cairan yang meledak, uap mengepul, partikel bahan yang melayang di udara, atau efek energi yang dramatis sesuai karakteristik produk. Pencahayaan harus sinematik and terarah untuk menciptakan kontras tinggi antara highlight dan bayangan, dipadukan with latar belakang tematik yang imersif dan sedikit buram (bokeh) untuk memperkuat konsep produk. Pastikan komposisi terlihat energetik dan berkualitas tinggi layaknya iklan viral, serta murni menampilkan visual produk and efek artistik tanpa ada teks, tulisan, logo, harga, atau elemen grafis promosi apa pun di dalam gambar." },
        { id: "mini_world", label: "Dunia Miniatur", icon: "Box", desc: "Produk dijadikan pusat sebuah diorama miniatur fotorealistis dengan figur kecil yang berinteraksi alami", prompt: "Gunakan foto produk yang diunggah sebagai referensi utama. Produk pada foto diperbesar and dijadikan elemen pusat dalam sebuah dunia miniatur fotorealistis. Figur-figur miniatur berinteraksi secara alami dengan produk sesuai bentuk, fungsi, and tekstur aslinya. Lingkungan miniatur tercipta dari elemen visual yang menyatu with produk, penuh detail kecil dan storytelling yang realistis. Fokus tajam pada produk, tekstur dan warna asli tetap akurat, pencahayaan lembut, shallow depth of field, diorama miniatur fotorealistis, gaya fotografi produk profesional" },
        { id: "mini_shop", label: "Toko Miniatur", icon: "Home", desc: "Adegan fantasi realisme di mana produk raksasa bertransformasi menjadi bangunan toko unik mengikuti siluet aslinya.", prompt: "Sebuah adegan kota miniatur surealis di mana produk berukuran raksasa bertransformasi menjadi bangunan toko unik dengan bentuk arsitektur yang MENGIKUTI BENTUK ASLI PRODUK. Siluet, kontur, dan proporsi bangunan secara jelas menyerupai bentuk produk yang diunggah (misalnya botol tetap berbentuk botol, tube tetap berbentuk tube, box tetap berbentuk box). Produk tersebut menjadi struktur utama bangunan, sementara bagian bawah and area masuk toko terintegrasi langsung ke dalam bentuk produk tersebut, bukan bangunan generik. Area toko, pintu masuk, jendela, and detail interior mini disesuaikan dengan karakter usaha produk, namun tetap mempertahankan bentuk fisik produk sebagai arsitektur utama. Dilengkapi etalase mini, properti kecil relevan, and lampu jalan mini. Suasana malam hari sinematik with cahaya interior hangat, pencahayaan dramatis, efek bokeh, partikel melayang, and kabut tipis lembut. Gaya fantasi realisme with material sangat detail, fokus ultra tajam, efek tilt-shift miniatur, depth of field dangkal, and storytelling visual premium. Ilustrasi komersial kelas atas, ultra-realistis, detail setara 8K." },
        { id: "flatlay", label: "Flatlay Estetik", icon: "LayoutGrid", desc: "Sudut pandang dari atas.", prompt: "90 degree top-down view flatlay, neat arrangement with aesthetic props, balanced composition, trendy style." },
        { id: "neon_cyber", label: "Neon Cyberpunk", icon: "Zap", desc: "Nuansa futuristik.", prompt: "Cyberpunk style product photography, neon blue and pink lighting, futuristic vibe, dark background." },
        { id: "water_splash", label: "Splash Air", icon: "Droplets", desc: "Efek cipratan segar.", prompt: "High speed photography of product with water splash, refreshing, crystal clear water, bright lighting." },
        { id: "sunlight_shadow", label: "Cahaya & Bayangan", icon: "Sun", desc: "Bayangan artistik.", prompt: "Harsh sunlight with artistic shadows from window blinds or plants." },
        { id: "duo_tone", label: "Duo Tone", icon: "Aperture", desc: "Kontras dua warna.", prompt: "Pop art style, bold contrasting duo-tone lighting, vibrant and artistic." },
        { id: "paper_craft", label: "Paper Craft", icon: "FileText", desc: "Tekstur kertas kreatif.", prompt: "Creative paper craft background, layered torn paper textures." },
        { id: "macro_bokeh", label: "Dreamy Bokeh", icon: "Eye", desc: "Detail macro.", prompt: "Macro photography, strong bokeh, sharp product texture, dreamy look." }
      ]
    },
    {
      category: "Opsi Tambahan",
      items: [
        { id: "random", label: "Acak", icon: "Dices", desc: "Menghasilkan gambar dengan konsep kreatif secara acak sesuai rekomendasi.", prompt: "produce images from 5 product photo concepts + models that match the product type based on the results of product identification" },
        { id: "custom", label: "Kustom", icon: "PenTool", desc: "Tulis konsep sendiri.", prompt: "" }
      ]
    }
];

export const CAROUSEL_LAYOUT_MODES = [
    { 
        id: "text_top", 
        label: "Teks Atas (Produk Bawah)", 
        icon: PanelTop, 
        prompt: "Composition: Vertical layout. The product is physically sitting or placed in the BOTTOM 60% of the frame. The TOP 40% is 'negative space' (empty background) for text. IMPORTANT: The background must be one continuous environment that extends seamlessly from bottom to top (e.g. an extended wall, sky, or blurred room). Do not create a split screen or hard line. Lighting must be consistent across the whole image." 
    },
    { 
        id: "center", 
        label: "Produk Tengah (Standar)", 
        icon: LayoutTemplate, 
        prompt: "Composition: Product centered in the frame. Balanced composition with standard safe zones. Background is uniform and surrounds the product naturally with equal breathing room on all sides." 
    },
    { 
        id: "text_bottom", 
        label: "Teks Bawah (Produk Atas)", 
        icon: PanelBottom, 
        prompt: "Composition: Vertical layout. The product is physically sitting or placed in the TOP 60% of the frame. The BOTTOM 40% is 'negative space' (empty background) for text. IMPORTANT: The background must be one continuous environment that extends seamlessly from top to bottom (e.g. an extended table surface, floor, or blurred foreground). Do not create a split screen or hard line. Lighting must be consistent across the whole image." 
    },
];

export const FONT_OPTIONS = [
    { label: "Modern", value: "ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif" },
    { label: "Serif", value: "ui-serif, Georgia, Cambria, 'Times New Roman', Times, serif" },
    { label: "Mono", value: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace" },
    { label: "Bold", value: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif" },
    { label: "Cursive", value: "'Comic Sans MS', 'Chalkboard SE', 'Marker Felt', sans-serif" },
    { label: "Minimal", value: "'Helvetica Neue', 'Helvetica', 'Arial', sans-serif" },
    { label: "Slab", value: "'Rockwell', 'Courier Bold', Courier, Georgia, Times, 'Times New Roman', serif" },
    { label: "Typewriter", value: "'Courier New', Courier, monospace" },
    { label: "Wide", value: "'Arial Black', 'Arial Bold', Gadget, sans-serif" },
    { label: "Elegant", value: "'Palatino Linotype', 'Book Antiqua', Palatino, serif" },
    { label: "Brush", value: "'Brush Script MT', cursive" },
    { label: "Futura", value: "'Trebuchet MS', 'Lucida Sans Unicode', 'Lucida Grande', 'Lucida Sans', Arial, sans-serif" },
    { label: "Classic", value: "'Garamond', 'Baskerville', 'Baskerville Old Face', 'Hoefler Text', 'Times New Roman', serif" },
    { label: "Casual", value: "'Segoe Print', 'Bradley Hand', Chilanka, TS_Cu_Comic, casual, cursive" },
    { label: "Tech", value: "'Copperplate', 'Copperplate Gothic Light', fantasy" }
];

export const CAROUSEL_TEMPLATES = [
    { label: "Hook → Problem → Solution → Benefit → CTA", value: "Hook → Problem → Solution → Benefit → CTA" },
    { label: "AIDA (Attention, Interest, Desire, Action)", value: "AIDA" },
    { label: "PAS (Problem, Agitate, Solution)", value: "PAS" },
    { label: "Story Brand Journey", value: "Story Brand Journey" },
    { label: "Listicle (Top 5, 7 Alasan, dsb)", value: "Listicle" },
    { label: "Before / After", value: "Before / After" },
    { label: "Myth vs Fact", value: "Myth vs Fact" },
    { label: "Tutorial Step by Step", value: "Tutorial" },
    { label: "Comparison Table", value: "Comparison Table" }
];
