
import React from 'react';
import { MonitorPlay } from 'lucide-react';
import { GenericImageTool } from '../components/Tools';
import { THUMBNAIL_STYLES } from '../utils';

export const ThumbnailTool = (props: any) => {
    const styleOptions = THUMBNAIL_STYLES.map(s => ({ value: s.desc, label: s.label, desc: s.desc }));
    return <GenericImageTool {...props} featureName="thumbnail" ratioStr="16:9" promptTemplate="YouTube Thumbnail. Title: '{title}'. Style: {style}. High quality, catchy, 4k." inputs={[{ key: 'title', label: 'Judul Video', type: 'text', placeholder: 'Cara Cepat Kaya...' }, { key: 'style', label: 'Gaya Visual', type: 'selection-grid', options: styleOptions }]} buttonLabel="Buat Thumbnail" icon={<MonitorPlay size={20}/>} />;
};
