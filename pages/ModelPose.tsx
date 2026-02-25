
import React from 'react';
import { UserCheck } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';

export const ModelPoseTool = (props: any) => (
  <GenericImageTool 
    {...props} 
    featureName="pose" 
    fileRequired={true} 
    promptTemplate="Change pose to {pose}. Keep outfit." 
    inputs={[{ key: 'pose', label: 'Gaya Pose', type: 'text' }]} 
    buttonLabel="Ubah Pose" 
    icon={<UserCheck size={20}/>} 
  />
);
