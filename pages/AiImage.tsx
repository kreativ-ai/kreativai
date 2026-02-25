
import React from 'react';
import { Wand2 } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const AiImageTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="text-to-image" 
    promptTemplate="{prompt}" 
    inputs={[{ key: 'prompt', label: 'Deskripsi Gambar', type: 'textarea', placeholder: 'Seekor kucing astronot...' }]} 
    buttonLabel="Generate Gambar" 
    icon={<Wand2 size={20}/>} 
    hideUpload={true} 
    sampleCount={4} 
    maxCount={10} 
  />
);
