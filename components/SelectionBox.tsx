
import React, { useEffect } from 'react';

interface SelectionBoxProps {
    ratio: string;
    containerRef: React.RefObject<HTMLDivElement | null>;
    box: { x: number, y: number, w: number, h: number };
    setBox: (box: { x: number, y: number, w: number, h: number }) => void;
    isDragging: boolean;
    setIsDragging: (v: boolean) => void;
    activeHandle: string | null;
    setActiveHandle: (v: string | null) => void;
}

export const SelectionBox: React.FC<SelectionBoxProps> = ({ 
    ratio, 
    containerRef, 
    box, 
    setBox, 
    isDragging, 
    setIsDragging, 
    activeHandle, 
    setActiveHandle 
}) => {
    
    useEffect(() => {
        const handleMove = (e: MouseEvent | TouchEvent) => {
            if (!isDragging || !containerRef.current || !activeHandle) return;
            
            const rect = containerRef.current.getBoundingClientRect();
            const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
            const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
            
            const mouseX = clientX - rect.left;
            const mouseY = clientY - rect.top;
            
            // Hitung Rasio Target
            const rParts = ratio.split(':');
            const R = parseInt(rParts[0]) / parseInt(rParts[1]);

            if (activeHandle === 'move') {
                // Logika Geser Posisi
                setBox({ 
                    ...box, 
                    x: mouseX - box.w / 2, 
                    y: mouseY - box.h / 2 
                });
            } else {
                // Logika Resize (Menarik Pojokan)
                let newW = box.w;
                let newH = box.h;
                let newX = box.x;
                let newY = box.y;

                // Kita asumsikan penarikan dari pojok kanan bawah (se) sebagai basis paling stabil
                // Namun kita implementasikan untuk semua handle agar intuitif
                if (activeHandle === 'se') {
                    newW = Math.max(50, mouseX - box.x);
                    newH = newW / R;
                } else if (activeHandle === 'sw') {
                    const dx = box.x + box.w - mouseX;
                    newW = Math.max(50, dx);
                    newX = box.x + box.w - newW;
                    newH = newW / R;
                } else if (activeHandle === 'ne') {
                    newW = Math.max(50, mouseX - box.x);
                    newH = newW / R;
                    newY = box.y + box.h - newH;
                } else if (activeHandle === 'nw') {
                    const dx = box.x + box.w - mouseX;
                    newW = Math.max(50, dx);
                    newX = box.x + box.w - newW;
                    newH = newW / R;
                    newY = box.y + box.h - newH;
                }

                setBox({ x: newX, y: newY, w: newW, h: newH });
            }
        };

        const handleUp = () => {
            setIsDragging(false);
            setActiveHandle(null);
        };

        if (isDragging) {
            window.addEventListener('mousemove', handleMove);
            window.addEventListener('mouseup', handleUp);
            window.addEventListener('touchmove', handleMove, { passive: false });
            window.addEventListener('touchend', handleUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMove);
            window.removeEventListener('mouseup', handleUp);
            window.removeEventListener('touchmove', handleMove);
            window.removeEventListener('touchend', handleUp);
        };
    }, [isDragging, activeHandle, box, setBox, containerRef, ratio]);

    const handleStart = (handle: string, e: React.MouseEvent | React.TouchEvent) => {
        e.stopPropagation();
        // Prevent default only for touch to stop scrolling while dragging
        if ('touches' in e) {
            // e.preventDefault(); 
        }
        setIsDragging(true);
        setActiveHandle(handle);
    };

    return (
        <div 
            className="absolute z-20 border-2 border-emerald-500 shadow-[0_0_20px_rgba(16,185,129,0.3)] cursor-move transition-shadow"
            style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
            onMouseDown={(e) => handleStart('move', e)}
            onTouchStart={(e) => handleStart('move', e)}
        >
            {/* Corner Handles (Dots) */}
            <div 
                className="absolute -top-2 -left-2 w-4 h-4 bg-white border-2 border-emerald-500 rounded-full cursor-nw-resize z-30" 
                onMouseDown={(e) => handleStart('nw', e)}
                onTouchStart={(e) => handleStart('nw', e)}
            />
            <div 
                className="absolute -top-2 -right-2 w-4 h-4 bg-white border-2 border-emerald-500 rounded-full cursor-ne-resize z-30" 
                onMouseDown={(e) => handleStart('ne', e)}
                onTouchStart={(e) => handleStart('ne', e)}
            />
            <div 
                className="absolute -bottom-2 -left-2 w-4 h-4 bg-white border-2 border-emerald-500 rounded-full cursor-sw-resize z-30" 
                onMouseDown={(e) => handleStart('sw', e)}
                onTouchStart={(e) => handleStart('sw', e)}
            />
            <div 
                className="absolute -bottom-2 -right-2 w-4 h-4 bg-white border-2 border-emerald-500 rounded-full cursor-se-resize z-30" 
                onMouseDown={(e) => handleStart('se', e)}
                onTouchStart={(e) => handleStart('se', e)}
            />
            
            {/* Aspect Ratio Label */}
            <div className="absolute top-2 left-2 bg-emerald-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter shadow-md select-none pointer-events-none">
                {ratio} TARGET
            </div>
            
            {/* Helpful Grid Lines */}
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-30">
                <div className="border-r border-b border-emerald-500" />
                <div className="border-r border-b border-emerald-500" />
                <div className="border-b border-emerald-500" />
                <div className="border-r border-b border-emerald-500" />
                <div className="border-r border-b border-emerald-500" />
                <div className="border-b border-emerald-500" />
                <div className="border-r border-emerald-500" />
                <div className="border-r border-emerald-500" />
                <div />
            </div>
        </div>
    );
};
