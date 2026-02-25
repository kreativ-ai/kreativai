
import React from 'react';
import { Scissors } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const HairStyleTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="hair" 
    fileRequired={true} 
    promptTemplate="Change hair style to {style}. Keep face same." 
    inputs={[{ key: 'style', label: 'Gaya Rambut', type: 'text' }]} 
    buttonLabel="Ubah Rambut" 
    icon={<Scissors size={20}/>} 
  />
);
