import React from 'react';
import { Trash2, Download } from 'lucide-react';
import { useAssetLibrary } from '../components/UI';

export const LibraryTool = ({ showToast, isDarkMode }: any) => {
    const { assets, deleteAsset, refresh } = useAssetLibrary();
    return (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {assets.map((asset: any) => (
                <div key={asset.id} className="relative group aspect-square rounded-xl overflow-hidden border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                    <img src={`data:${asset.type};base64,${asset.base64}`} className="w-full h-full object-cover"/>
                    <button onClick={() => { if(confirm('Hapus?')) deleteAsset(asset.id); }} className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={14}/></button>
                    <a href={`data:${asset.type};base64,${asset.base64}`} download={`asset-${asset.id}`} className="absolute bottom-2 right-2 p-1.5 bg-white text-black rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"><Download size={14}/></a>
                </div>
            ))}
            {assets.length === 0 && <div className="col-span-full py-20 text-center opacity-50">Belum ada aset tersimpan.</div>}
        </div>
    );
};