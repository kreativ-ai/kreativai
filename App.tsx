
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Home, Camera, ImageIcon, Monitor, Layout as LayoutIcon, ShoppingCart, 
  Clapperboard, Mic, Palette, Sun, Moon, Menu, User, Settings, Pencil, Eraser, Layers, ShoppingBag, Users, Shirt, 
  Video, Scroll, Tag, Sticker, Scissors, Laugh, UserCheck, History, 
  MonitorPlay, PenTool, Bot, Heart, Baby, FolderOpen, Wand2, LayoutTemplate, Sparkles, Maximize, Minimize, LogOut, ShieldCheck, ChevronRight, Box, ToyBrick, Crop, Maximize2, Plane, GraduationCap, Ghost, UserRound, ChevronDown, ChevronUp, Columns,
  Zap, Grid2X2, Move, RotateCcw, Smartphone, Sofa, Building2, HeartHandshake, Instagram, LayoutGrid, Brush
} from 'lucide-react';
import { Toast, MobileCoachmark } from './components/UI';
import { triggerMobileFullscreen } from './utils';

// Import Pages
import { HomePage } from './pages/Home';
import { StoryboardVideoTool } from './pages/Storyboard';
import { VoiceoverTool } from './pages/Voiceover';
import { LogoGenTool } from './pages/LogoGenerator';
import { LibraryTool } from './pages/Library';
import { FotoMiniaturTool } from './pages/MiniatureWorld';
import { SketchToImageTool } from './pages/SketchToImage';
import { KidsPhotoTool } from './pages/KidsPhoto';
// Added missing import for CreateVideoTool
import { CreateVideoTool } from './pages/CreateVideo';

// Photo Studio
import { AiImageTool } from './pages/AiImage';
import { MagicEditTool } from './pages/MagicEdit';
import { FixFotoTool } from './pages/FixFoto';
import { PerluasFotoTool } from './pages/PerluasFoto';
import { CropTool } from './pages/Crop';
import { CombineTool } from './pages/Combine';
import { HapusBackgroundTool } from './pages/HapusBackground';
import { UbahBackgroundTool } from './pages/UbahBackground';
import { ModelStudioTool } from './pages/ModelStudio';

// Content Mastery
import { ProductPhotoTool } from './pages/ProductPhoto';
import { PosterTool } from './pages/Poster';
import { VirtualTryOnTool } from './pages/VirtualTryOn';
import { MockupTool } from './pages/Mockup';
import { ThumbnailTool } from './pages/Thumbnail';
import { CarouselGeneratorTool } from './pages/CarouselGenerator';
import { ContentIdeasTool } from './pages/ContentIdeas';
import { StoryScriptTool } from './pages/StoryScript';
import { HashtagsTool } from './pages/Hashtags';

// Visual Effects
import { ArtAiTool } from './pages/ArtAi';
import { CaricatureAiTool } from './pages/CaricatureAi';
import { MascotGenTool } from './pages/MascotGen';
import { HomeDesignTool } from './pages/HomeDesign';

// Family & Life
import { FamilyPhotoTool } from './pages/FamilyPhoto';
import { WeddingPhotoTool } from './pages/WeddingPhoto';
import { NewbornPhotoTool } from './pages/NewbornPhoto';
import { UmrahHajiTool } from './pages/UmrahHaji';
import { PasFotoTool } from './pages/PasFoto';
import { MaternityTool } from './pages/Maternity';
import { GraduationPhotoTool } from './pages/GraduationPhoto';
import { FotoPasanganTool } from './pages/FotoPasangan';

const menuGroups = [
    {
      title: "",
      icon: null,
      items: [
        { id: 'home', label: 'Beranda', icon: <Home size={20} />, component: HomePage }
      ]
    },
    {
      title: "PHOTO STUDIO",
      icon: <Camera size={18} />,
      items: [
        { id: 'ai-image', label: 'Buat Gambar AI', icon: <Wand2 size={20} />, component: AiImageTool },
        { 
          id: 'edit-ai-group', 
          label: 'Edit Gambar AI', 
          icon: <Pencil size={20} />,
          isFolder: true,
          subItems: [
            { id: 'magic-edit', label: 'Magic Edit', icon: <Sparkles size={16} />, component: MagicEditTool },
            { id: 'fix-foto', label: 'Perbaiki Foto', icon: <Zap size={16} />, component: FixFotoTool },
          ]
        },
        { id: 'perluas-foto', label: 'Perluas Foto', icon: <Maximize2 size={20} />, component: PerluasFotoTool },
        { id: 'crop-foto', label: 'Crop Foto', icon: <Crop size={20} />, component: CropTool },
        { id: 'gabung-foto', label: 'Gabung Foto', icon: <Grid2X2 size={20} />, component: CombineTool },
        { 
          id: 'edit-bg-group', 
          label: 'Edit Background', 
          icon: <Layers size={20} />,
          isFolder: true,
          subItems: [
            { id: 'hapus-bg', label: 'Hapus Background', icon: <Eraser size={16} />, component: HapusBackgroundTool },
            { id: 'ubah-bg', label: 'Ubah Background', icon: <ImageIcon size={16} />, component: UbahBackgroundTool },
          ]
        },
        { 
          id: 'foto-model', 
          label: 'Foto Model', 
          icon: <UserRound size={20} />, 
          isFolder: true,
          component: ModelStudioTool,
          subItems: [
            { id: 'create', label: 'Buat Model', icon: <Sparkles size={16} /> },
            { id: 'repose', label: 'Ubah Pose', icon: <Move size={16} /> },
            { id: 'angle', label: 'Ubah Angle', icon: <RotateCcw size={16} /> },
            { id: 'expression', label: 'Ubah Ekspresi', icon: <Laugh size={16} /> },
            { id: 'hair', label: 'Ubah Rambut', icon: <Scissors size={16} /> }
          ]
        }
      ]
    },
    {
      title: "CONTENT MASTERY",
      icon: <ShoppingCart size={18} />,
      items: [
        { id: 'produk-model', label: 'Foto Produk', icon: <Camera size={20} />, component: ProductPhotoTool },
        { id: 'poster', label: 'Poster/Banner', icon: <LayoutGrid size={20} />, component: PosterTool },
        { id: 'storyboard', label: 'Storyboard Video', icon: <Clapperboard size={20} />, component: StoryboardVideoTool },
        { id: 'voiceover', label: 'Voiceover Studio', icon: <Mic size={20} />, component: VoiceoverTool },
        { id: 'script-story', label: 'Story Skrip', icon: <Scroll size={20} />, component: StoryScriptTool },
        { id: 'create-video', label: 'Buat Video AI', icon: <Video size={20} />, component: CreateVideoTool },
        { id: 'virtual-tryon', label: 'Virtual Try-On', icon: <Shirt size={20} />, component: VirtualTryOnTool },
        { id: 'mockup-studio', label: 'Mock-up Produk', icon: <Smartphone size={20} />, component: MockupTool },
        { id: 'thumbnail', label: 'Thumbnail', icon: <MonitorPlay size={20} />, component: ThumbnailTool }, 
        { id: 'carousel-gen', label: 'Carousel Produk', icon: <Columns size={20} />, component: CarouselGeneratorTool }, 
        { id: 'hashtags', label: 'Caption & Hashtag', icon: <Tag size={20} />, component: HashtagsTool },
        { id: 'ide-tiktok', label: 'Ide Konten', icon: <Video size={20} />, component: ContentIdeasTool },
      ]
    },
    {
      title: "VISUAL EFFECTS",
      icon: <Sparkles size={18} />,
      items: [
        { id: 'logo-gen', label: 'Bikin Logo', icon: <PenTool size={20} />, component: LogoGenTool },
        { id: 'mascot-gen', label: 'Bikin Maskot', icon: <Bot size={20} />, component: MascotGenTool },
        { id: 'art-ai', label: 'Seni Lukis AI', icon: <Palette size={20} />, component: ArtAiTool },
        { id: 'caricature-ai', label: 'Karikatur AI', icon: <Laugh size={20} />, component: CaricatureAiTool },
        { id: 'foto-miniatur', label: 'Foto Miniatur', icon: <Box size={20} />, component: FotoMiniaturTool },
        { id: 'sketch-to-image', label: 'Sketsa Gambar', icon: <Brush size={20} />, component: SketchToImageTool },
        { 
          id: 'home-design', 
          label: 'Desain Rumah', 
          icon: <Home size={20} />, 
          isFolder: true,
          component: HomeDesignTool,
          subItems: [
            { id: 'interior', label: 'Interior', icon: <Sofa size={16} /> },
            { id: 'eksterior', label: 'Eksterior', icon: <Building2 size={16} /> }
          ]
        }
      ]
    },
    {
      title: "FAMILY & LIFE",
      icon: <Home size={18} />,
      items: [
        { id: 'family', label: 'Foto Keluarga', icon: <Home size={20} />, component: FamilyPhotoTool },
        { id: 'couple', label: 'Foto Pasangan', icon: <HeartHandshake size={20} />, component: FotoPasanganTool },
        { id: 'wedding', label: 'Foto Nikah', icon: <Heart size={20} />, component: WeddingPhotoTool },
        { id: 'umrah', label: 'Umrah/Haji', icon: <Plane size={20} />, component: UmrahHajiTool },
        { id: 'maternity', label: 'Maternity', icon: <Heart size={20} />, component: MaternityTool },
        { id: 'kids-photo', label: 'Foto Anak', icon: <ToyBrick size={20} />, component: KidsPhotoTool },
        { id: 'newborn', label: 'Foto Newborn', icon: <Baby size={20} />, component: NewbornPhotoTool },
        { id: 'graduation', label: 'Foto Wisuda', icon: <GraduationCap size={20} />, component: GraduationPhotoTool },
        { id: 'pas-foto', label: 'Pas Foto', icon: <User size={20} />, component: PasFotoTool }
      ]
    },
    {
      title: "UTILITY",
      icon: <Settings size={18} />,
      items: [
        { id: 'library', label: 'Pustaka Aset', icon: <FolderOpen size={20} />, component: LibraryTool }
      ]
    }
  ];

export default function App() {
  const [activeMenu, setActiveMenu] = useState('home'); 
  const [activeSubMenu, setActiveSubMenu] = useState<string | null>(null);
  
  // FIX: Seluruh submenu default hidden/tertutup
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth >= 1024); 
  const [isDarkMode, setIsDarkMode] = useState(true); 
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  // Auto Fullscreen State
  const [isAutoFsEnabled, setIsAutoFsEnabled] = useState(true);
  
  const [toast, setToast] = useState<{message: string, isError?: boolean} | null>(null);
  const [showCoachmark, setShowCoachmark] = useState(true);
  const [themeColor, setThemeColor] = useState('emerald'); 
  const [toolStates, setToolStates] = useState<any>({});
  const prevWidth = useRef(window.innerWidth);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  };

  useEffect(() => {
    const handleResize = () => {
        const currWidth = window.innerWidth;
        if (currWidth < 1024 && prevWidth.current >= 1024) setIsSidebarOpen(false); 
        else if (currWidth >= 1024 && prevWidth.current < 1024) setIsSidebarOpen(true); 
        prevWidth.current = currWidth;
    };
    const handleFSChange = () => setIsFullscreen(!!document.fullscreenElement);
    const handleGlobalClick = () => { 
      if (isAutoFsEnabled) triggerMobileFullscreen(); 
    };
    window.addEventListener('resize', handleResize);
    document.addEventListener('fullscreenchange', handleFSChange);
    window.addEventListener('click', handleGlobalClick);
    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('fullscreenchange', handleFSChange);
      window.removeEventListener('click', handleGlobalClick);
    };
  }, [isAutoFsEnabled]);

  const updateToolState = useCallback((id: string, state: any) => {
      setToolStates((prev: any) => ({ ...prev, [id]: { ...prev[id], ...state } }));
  }, []);

  const toggleMenuExpansion = (id: string) => {
    setExpandedMenus(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const activeTool = React.useMemo(() => {
    for (const group of menuGroups) {
      for (const item of group.items) {
        if (item.id === activeMenu) return item;
        const itemAny = item as any;
        if (itemAny.subItems) {
          const sub = itemAny.subItems.find((s: any) => s.id === activeMenu);
          if (sub) return itemAny.component ? itemAny : sub;
        }
      }
    }
    return null;
  }, [activeMenu]);

  const handleSaveState = useCallback((state: any) => {
    if (activeTool) {
      updateToolState(activeTool.id, state);
    }
  }, [activeTool?.id, updateToolState]);
  const sidebarClass = isDarkMode ? 'bg-black' : 'bg-zinc-900';

  return (
    <div className={`fixed inset-0 w-full h-full overflow-hidden ${isDarkMode ? 'bg-black' : 'bg-gray-50'}`}>
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
          <div className={`absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] opacity-10 bg-emerald-600`}></div>
          <div className={`absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] opacity-10 bg-emerald-700`}></div>
      </div>

      {toast && <Toast message={toast.message} isError={toast.isError} onClose={() => setToast(null)} themeColor={themeColor} />}
      {window.innerWidth < 1024 && activeMenu === 'home' && showCoachmark && (<MobileCoachmark onClose={() => setShowCoachmark(false)} themeColor={themeColor} />)}

      <div className={`relative z-10 flex h-full w-full font-sans transition-colors duration-300 ${isDarkMode ? 'text-gray-100' : 'text-gray-900'}`}>
        <aside className={`fixed lg:static inset-y-0 left-0 z-50 transform transition-all duration-300 ease-in-out ${isSidebarOpen ? 'w-72 translate-x-0' : 'w-20 lg:translate-x-0 -translate-x-full'} ${sidebarClass} text-white flex flex-col shadow-2xl`}>
          <div className={`h-20 flex items-center justify-between px-6 border-b border-zinc-800 flex-shrink-0`}>
            <div className="flex flex-col justify-center gap-1 overflow-hidden whitespace-nowrap">
              <div className="flex items-center gap-3 group cursor-pointer" onClick={() => setActiveMenu('home')}>
                  <div className={`w-10 h-10 flex items-center justify-center flex-shrink-0 group-hover:rotate-12 transition-transform duration-300`}>
                    <img src="https://onepieceberwarna.com/kreativai.png" alt="Kreativ.ai Logo" className="w-full h-full object-contain" />
                  </div>
                  <span className={`font-bold text-xl tracking-wide transition-opacity duration-300 ${!isSidebarOpen && 'lg:opacity-0 lg:hidden'}`}>Kreativ.ai</span>
              </div>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {/* PANEL KONTROL */}
            <div className={`px-4 py-6 flex flex-col gap-4 ${!isSidebarOpen ? 'lg:items-center' : ''}`}>
                {/* BUTTONS ROW */}
                <div className={`flex gap-2 w-full ${!isSidebarOpen ? 'lg:flex-col lg:items-center' : 'flex-row'}`}>
                    {/* TOMBOL DARK MODE */}
                    <button 
                      onClick={(e) => { e.stopPropagation(); setIsDarkMode(!isDarkMode); }} 
                      className={`h-11 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg bg-[#1e1e21] border border-zinc-800 text-yellow-300 hover:bg-zinc-700 active:scale-90 ${!isSidebarOpen ? 'w-11' : 'flex-1'}`}
                      title={!isSidebarOpen ? (isDarkMode ? 'Dark Mode' : 'Light Mode') : ''}
                    >
                      {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
                      {isSidebarOpen && <span className="text-[9px] font-black uppercase tracking-tight text-white">{isDarkMode ? 'Dark' : 'Light'}</span>}
                    </button>

                    {/* TOMBOL FULLSCREEN */}
                    <button 
                      onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }} 
                      className={`h-11 rounded-2xl transition-all flex items-center justify-center gap-2 shadow-lg bg-[#1e1e21] border border-zinc-800 text-emerald-500 hover:bg-zinc-700 active:scale-90 ${!isSidebarOpen ? 'w-11' : 'flex-1'}`}
                      title={!isSidebarOpen ? 'Toggle Fullscreen' : ''}
                    >
                      {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
                      {isSidebarOpen && <span className="text-[9px] font-black uppercase tracking-tighter">Fullscreen</span>}
                    </button>
                </div>
                
                {/* TOGGLE AUTO FULLSCREEN */}
                {isSidebarOpen && (
                  <div className="flex flex-col gap-1.5 mt-1 px-1">
                    <label className="flex items-center gap-3 cursor-pointer group/check" title="Auto Fullscreen Toggle">
                        <div className="relative">
                          <input 
                              type="checkbox" 
                              className="sr-only peer" 
                              checked={isAutoFsEnabled}
                              onChange={(e) => { e.stopPropagation(); setIsAutoFsEnabled(e.target.checked); }}
                          />
                          <div className="w-5 h-5 rounded-lg border border-zinc-700 bg-black flex items-center justify-center transition-all peer-checked:border-emerald-500 peer-checked:bg-emerald-500/20 group-active/check:scale-90">
                              <div className={`w-2 h-2 bg-emerald-500 rounded-full transition-opacity ${isAutoFsEnabled ? 'opacity-100' : 'opacity-0 shadow-[0_0_8px_#10b981]'}`} />
                          </div>
                        </div>
                        <span className={`text-[9px] font-black uppercase tracking-widest transition-colors ${isAutoFsEnabled ? 'text-emerald-500' : 'text-zinc-500'}`}>Auto Fullscreen on Mobile</span>
                    </label>
                  </div>
                )}
            </div>

            <div className="py-2 px-3 space-y-8">
            {menuGroups.map((group, groupIndex) => (
              <div key={groupIndex}>
                {group.title && (
                  <div className={`px-3 mb-3 text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2 ${!isSidebarOpen && 'lg:justify-center'}`}>
                    {(isSidebarOpen || window.innerWidth < 1024) ? <>{group.icon}<span>{group.title}</span></> : <span className={`border-b border-zinc-700 w-full pb-2 text-center`}>●</span>}
                  </div>
                )}
                <ul className="space-y-1">
                  {group.items.map((item) => {
                    const isFolder = item.isFolder;
                    const hasSubItems = item.subItems && item.subItems.length > 0;
                    const isExpanded = expandedMenus[item.id];
                    const isItemActive = activeMenu === item.id;
                    const isChildActive = (isFolder || hasSubItems) && item.subItems?.some((sub: any) => sub.id === activeMenu);
                    const isActive = isItemActive || isChildActive;

                    const activeClass = 'bg-emerald-500/10 text-emerald-400 shadow-sm';
                    const folderActiveClass = 'text-emerald-400 font-bold';
                    const hoverClass = 'hover:bg-neutral-800 hover:text-white';
                    
                    return (
                      <li key={item.id} className="space-y-1">
                          <button 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              if (isFolder || hasSubItems) {
                                toggleMenuExpansion(item.id);
                                if (!isFolder && !isItemActive && hasSubItems) {
                                    setActiveMenu(item.id);
                                    setActiveSubMenu(item.subItems![0].id);
                                }
                              } else {
                                setActiveMenu(item.id); 
                                setActiveSubMenu(null);
                                if(window.innerWidth < 1024) setIsSidebarOpen(false); 
                              }
                            }} 
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group relative ${isActive ? activeClass : `text-gray-400 ${hoverClass} hover:translate-x-1`} ${!isSidebarOpen && 'lg:justify-center'}`} 
                            title={!isSidebarOpen ? item.label : ''}
                          >
                              <div className={`flex-shrink-0 transition-all duration-300 group-hover:scale-110 ${isActive ? 'text-emerald-500 scale-110' : ''}`}>{item.icon}</div>
                              {(isSidebarOpen || window.innerWidth < 1024) && <span className={`text-sm font-medium whitespace-nowrap flex-1 text-left ${isActive ? folderActiveClass : ''}`}>{item.label}</span>}
                              
                              {((isFolder || hasSubItems) && (isSidebarOpen || window.innerWidth < 1024)) && (
                                isExpanded ? <ChevronUp size={14} className="opacity-50" /> : <ChevronDown size={14} className="opacity-50" />
                              )}

                              {!isSidebarOpen && window.innerWidth >= 1024 && (<div className="absolute left-full ml-4 px-2 py-1 bg-gray-900 text-white text-[10px] rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-lg">{item.label}</div>)}
                          </button>

                          {( (isFolder || (hasSubItems && isItemActive)) && isExpanded && (isSidebarOpen || window.innerWidth < 1024)) && (
                            <ul className="ml-9 border-l border-zinc-800 pl-2 space-y-1 py-1">
                                {item.subItems!.map((sub: any) => {
                                  const isSubActive = activeMenu === sub.id || (activeMenu === item.id && activeSubMenu === sub.id);
                                  return (
                                    <li key={sub.id}>
                                      <button 
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          if (isFolder && !item.component) {
                                            setActiveMenu(sub.id);
                                            setActiveSubMenu(null);
                                          } else {
                                            setActiveMenu(item.id); 
                                            setActiveSubMenu(sub.id); 
                                          }
                                          if(window.innerWidth < 1024) setIsSidebarOpen(false); 
                                        }}
                                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${isSubActive ? 'text-emerald-400 bg-emerald-500/10 shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
                                      >
                                        {sub.icon && <span className={`transition-all flex-shrink-0 ${isSubActive ? 'text-emerald-500 scale-110' : 'opacity-40'}`}>{sub.icon}</span>}
                                        <span className={`truncate ${isSubActive ? 'text-emerald-400' : ''}`}>{sub.label}</span>
                                      </button>
                                    </li>
                                  );
                                })}
                            </ul>
                          )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            </div>

            <div className={`p-4 border-t border-zinc-800 flex-shrink-0`}>
              <button className={`flex items-center gap-3 w-full p-3 rounded-xl transition-all group bg-white text-gray-900 hover:bg-gray-100 shadow-lg shadow-white/5 ${!isSidebarOpen && 'lg:justify-center'}`}><div className="w-5 h-5 flex items-center justify-center flex-shrink-0"><svg viewBox="0 0 24 24" className="w-5 h-5"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg></div>{(isSidebarOpen || window.innerWidth < 1024) && (<span className="text-xs font-bold whitespace-nowrap flex-1 text-left">Login Google</span>)}{(isSidebarOpen || window.innerWidth < 1024) && <ChevronRight size={14} className="opacity-50"/>}</button>
              {(isSidebarOpen || window.innerWidth < 1024) && (<div className="mt-4 text-center"><p className={`text-[10px] font-mono tracking-widest uppercase opacity-80 ${isDarkMode ? 'text-white' : 'text-zinc-900'}`}>Kreativ.ai Studio v.2.411</p></div>)}
            </div>
          </div>
        </aside>

        {isSidebarOpen && (<div className="fixed inset-0 bg-black/50 z-20 lg:hidden backdrop-blur-sm transition-opacity" onClick={() => setIsSidebarOpen(false)}></div>)}
        
        <main className={`flex-1 flex flex-col min-w-0 overflow-hidden relative bg-transparent`}>
          <header className={`h-16 flex items-center justify-between px-4 md:px-8 z-40 flex-shrink-0 absolute top-0 left-0 right-0 bg-transparent border-none pointer-events-none`}>
            <div className="flex items-center gap-4 pointer-events-auto">
              <button 
                onClick={(e) => { e.stopPropagation(); setIsSidebarOpen(!isSidebarOpen); setShowCoachmark(false); }} 
                className={`transition-all backdrop-blur-md shadow-sm border p-2 rounded-xl ${isDarkMode ? 'bg-black/40 text-gray-200 hover:bg-black/60 hover:text-white border-white/10' : 'bg-white/60 text-gray-700 hover:bg-white hover:text-black border-gray-200/50'} ${isSidebarOpen ? 'hidden lg:block' : ''}`} 
                title={isSidebarOpen ? "Minimize Sidebar" : "Expand Sidebar"}
              >
                <div className="w-6 h-6 lg:hidden flex items-center justify-center">
                    <img src="https://onepieceberwarna.com/kreativai.png" alt="Menu" className="w-full h-full object-contain" />
                </div>
                <div className="hidden lg:block">
                    <Menu size={20} />
                </div>
              </button>
              <h2 className={`font-bold text-sm hidden md:block drop-shadow-md ${isDarkMode ? 'text-white' : 'text-gray-900'} animate-in fade-in slide-in-from-left-2`}>{activeTool?.label || 'Kreativ.ai'}</h2>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4 md:p-8 pt-5 lg:pt-20 pb-20 scroll-smooth custom-scrollbar">
            {/* MOBILE PAGE HEADER (Scrollable, centered) */}
            {activeMenu !== 'home' && (
                <div className="lg:hidden flex flex-row items-center justify-center mb-10 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-500 w-full">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center border shadow-sm ${isDarkMode ? 'bg-zinc-900 border-zinc-800 text-emerald-500' : 'bg-white border-gray-100 text-emerald-600'}`}>
                        {activeTool?.icon && React.cloneElement(activeTool.icon as React.ReactElement, { size: 20 })}
                    </div>
                    <h2 className={`text-xs font-black uppercase tracking-[0.15em] ${isDarkMode ? 'text-white' : 'text-gray-900'}`}>
                        {activeTool?.label}
                    </h2>
                </div>
            )}

            <div className="w-full h-full">
                {activeTool && (activeTool as any).component && (
                    <div key={activeTool.id} className="animate-in fade-in slide-in-from-bottom-2 duration-500 w-full h-full">
                        {/* @ts-ignore */}
                        <activeTool.component isDarkMode={isDarkMode} themeColor={themeColor} onNavigate={setActiveMenu} showToast={(msg: string, err: boolean) => setToast({message: msg, isError: err})} savedState={toolStates[activeTool.id] || {}} onSaveState={handleSaveState} activeSubMenu={activeSubMenu} allStates={toolStates} />
                    </div>
                )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
