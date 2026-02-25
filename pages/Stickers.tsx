
import React from 'react';
import { Sticker } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const StickersTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="sticker" 
    promptTemplate="Die-cut sticker of {prompt}. White border, vector style, cute." 
    inputs={[{ key: 'prompt', label: 'Deskripsi Stiker', type: 'text' }]} 
    buttonLabel="Buat Stiker" 
    icon={<Sticker size={20}/>} 
  />
);
