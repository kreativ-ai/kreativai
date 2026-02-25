import React from 'react';
import { Instagram } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const InstagramContentTool = (props: any) => {
    const styleOptions = [
        { value: 'Minimalist Aesthetic, soft natural lighting, clean composition, beige and earth tones', label: 'Minimalist Aesthetic', desc: 'Bersih, tenang, nada warna bumi.' },
        { value: 'Vibrant & Pop, high saturation, energetic colors, bold contrast, trending style', label: 'Vibrant Pop', desc: 'Warna-warni cerah dan energik.' },
        { value: 'Dark Moody, cinematic lighting, shadow play, elegant atmosphere, luxury feel', label: 'Dark Moody', desc: 'Gelap, elegan, dan sinematik.' },
        { value: 'Pastel Dream, soft cotton candy colors, dreamy atmosphere, cute aesthetic', label: 'Pastel Dream', desc: 'Warna lembut dan imut.' },
        { value: 'Professional Corporate, clean lines, blue and white tones, trustworthy, business look', label: 'Professional Biz', desc: 'Gaya bisnis profesional.' },
        { value: 'Flatlay Creative, organized composition, top-down view, aesthetic props', label: 'Creative Flatlay', desc: 'Foto tata letak dari atas.' }
    ];

    return (
        <GenericImageTool 
            {...props} 
            featureName="instagram-feed" 
            ratioStr="4:5" 
            promptTemplate="Instagram Feed Post Visual for topic: '{topic}'. Style: {style}. Create a highly engaging, aesthetic, and trending visual. High quality photography, 8k resolution, detailed texture." 
            inputs={[
                { key: 'topic', label: 'Topik Postingan', type: 'textarea', placeholder: 'Tips produktivitas kerja WFH...' }, 
                { key: 'style', label: 'Gaya Visual', type: 'selection-grid', options: styleOptions }
            ]} 
            buttonLabel="Buat Konten IG" 
            icon={<Instagram size={20}/>} 
            sampleCount={4}
            maxCount={8}
        />
    );
};
