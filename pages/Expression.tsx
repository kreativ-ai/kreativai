
import React from 'react';
import { Laugh } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const ExpressionTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="expression" 
    fileRequired={true} 
    promptTemplate="Change facial expression to {expr}. Keep identity." 
    inputs={[{ key: 'expr', label: 'Ekspresi', type: 'text' }]} 
    buttonLabel="Ubah Ekspresi" 
    icon={<Laugh size={20}/>} 
  />
);
