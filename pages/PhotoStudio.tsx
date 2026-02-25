
import React from 'react';
import { ImageIcon, Pencil, Eraser, Layers, MonitorPlay, LayoutTemplate } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';
import { THUMBNAIL_STYLES, POSTER_STYLES } from '../utils';

export const TextToImageTool = (props: any) => <GenericImageTool {...props} featureName="text-to-image" promptTemplate="{prompt}" inputs={[{ key: 'prompt', label: 'Deskripsi Gambar', type: 'textarea', placeholder: 'Seekor kucing astronot...' }]} buttonLabel="Generate Gambar" icon={<ImageIcon size={20}/>} hideUpload={true} sampleCount={4} maxCount={10} />;
export const AiImageTool = TextToImageTool;
export const ImageEditTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="image-to-image" 
    fileRequired={true} 
    promptTemplate="Edit this image: {prompt}" 
    inputs={[
        { key: 'prompt', label: 'Instruksi Edit', type: 'textarea', placeholder: 'Ubah warna baju jadi merah...' },
        { 
            key: 'improve', 
            label: 'Perbaiki Gambar (Cahaya, Warna, Detail)', 
            type: 'checkbox', 
            promptAddition: 'Enhance image quality, lighting, composition, color balance, and texture details. Make it look like a high-end professional 8k photo. Do not change the subject pose or main structure.' 
        }
    ]} 
    buttonLabel="Edit Gambar" 
    icon={<Pencil size={20}/>} 
  />
);
export const RemoveBgTool = (props: any) => <GenericImageTool {...props} featureName="remove-bg" fileRequired={true} promptTemplate="Remove background, isolate subject on solid white background." hideRatio={true} buttonLabel="Hapus Background" icon={<Eraser size={20}/>} />;
export const ImageMixerTool = (props: any) => <GenericImageTool {...props} featureName="image-mixer" fileRequired={true} promptTemplate="Mix this image with {prompt} style." inputs={[{ key: 'prompt', label: 'Instruksi Mix', type: 'textarea', placeholder: 'Gabungkan dengan gaya cyberpunk...' }]} buttonLabel="Mix Gambar" icon={<Layers size={20}/>} />;

export const ThumbnailTool = (props: any) => {
    // Pass description as 'desc' so selection-grid can pick it up
    const styleOptions = THUMBNAIL_STYLES.map(s => ({ value: s.desc, label: s.label, desc: s.desc }));
    return <GenericImageTool {...props} featureName="thumbnail" ratioStr="16:9" promptTemplate="YouTube Thumbnail. Title: '{title}'. Style: {style}. High quality, catchy, 4k." inputs={[{ key: 'title', label: 'Judul Video', type: 'text', placeholder: 'Cara Cepat Kaya...' }, { key: 'style', label: 'Gaya Visual', type: 'selection-grid', options: styleOptions }]} buttonLabel="Buat Thumbnail" icon={<MonitorPlay size={20}/>} />;
};

export const PosterTool = (props: any) => {
    const styleOptions = POSTER_STYLES.map(s => ({ value: s.desc, label: s.label }));
    return <GenericImageTool {...props} featureName="poster" ratioStr="3:4" promptTemplate="Professional Poster Design. Title: '{title}'. Style: {style}. High quality." inputs={[{ key: 'title', label: 'Judul Poster', type: 'text', placeholder: 'Grand Opening...' }, { key: 'style', label: 'Gaya Desain', type: 'select', options: styleOptions }]} buttonLabel="Buat Poster" icon={<LayoutTemplate size={20}/>} />;
};
