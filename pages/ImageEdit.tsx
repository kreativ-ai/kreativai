
import React from 'react';
import { Pencil } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const ImageEditTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="image-to-image" 
    fileRequired={true} 
    promptTemplate="Edit this image: {prompt}" 
    inputs={[{ key: 'prompt', label: 'Instruksi Edit', type: 'textarea', placeholder: 'Ubah warna baju jadi merah...' }]} 
    buttonLabel="Edit Gambar" 
    icon={<Pencil size={20}/>} 
  />
);
