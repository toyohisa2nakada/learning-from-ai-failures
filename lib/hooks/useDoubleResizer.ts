import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * 左・中央・右の3パネルの幅(%)を管理する。
 * 右パネルの表示時や幅の変更時は、左と中央の比率を保ったまま両方を同じ割合で伸縮する。
 * initialLeftは、右パネルが非表示のときの左パネルの幅。
 */
export function useDoubleResizer({
    initialLeft = 33,
    initialRight = 33,
    minLeft = 10,
    minRight = 10,
    minCenter = 10,
    isRightVisible = true
}: {
    initialLeft?: number;
    initialRight?: number;
    minLeft?: number;
    minRight?: number;
    minCenter?: number;
    isRightVisible?: boolean;
}) {
    const [leftRatio, setLeftRatio] = useState<number>(initialLeft); // 右パネルを除いた幅に対する左パネルの割合(%)
    const [rightWidth, setRightWidth] = useState<number>(initialRight);
    const sharedWidth = 100 - (isRightVisible ? rightWidth : 0); // 左と中央で分け合う幅(%)
    const leftWidth = sharedWidth * leftRatio / 100;
    const isResizingLeft = useRef(false);
    const isResizingRight = useRef(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const handleLeftMouseDown = useCallback(() => {
        isResizingLeft.current = true;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    }, []);

    const handleRightMouseDown = useCallback(() => {
        isResizingRight.current = true;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    }, []);

    const handleMouseMove = useCallback((e: MouseEvent) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();

        if (isResizingLeft.current) {
            const newLeft = ((e.clientX - rect.left) / rect.width) * 100;
            const maxLeft = sharedWidth - minCenter;
            setLeftRatio(Math.min(maxLeft, Math.max(minLeft, newLeft)) / sharedWidth * 100);
        } else if (isResizingRight.current) {
            const newRight = ((rect.right - e.clientX) / rect.width) * 100;
            const maxRight = 100 - minLeft - minCenter;
            setRightWidth(Math.min(maxRight, Math.max(minRight, newRight)));
        }
    }, [sharedWidth, minLeft, minRight, minCenter]);

    const handleMouseUp = useCallback(() => {
        if (isResizingLeft.current || isResizingRight.current) {
            isResizingLeft.current = false;
            isResizingRight.current = false;
            document.body.style.cursor = '';
            document.body.style.userSelect = '';
        }
    }, []);

    useEffect(() => {
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', handleMouseUp);
        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
        };
    }, [handleMouseMove, handleMouseUp]);

    return {
        leftWidth,
        rightWidth,
        containerRef,
        handleLeftMouseDown,
        handleRightMouseDown
    };
}
