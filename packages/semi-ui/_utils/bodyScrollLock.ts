import { getScrollbarWidth } from './index';

let bodyScrollLockCount = 0;
let originalBodyOverflow = '';
let originalBodyWidth = '';

export function acquireBodyScrollLock(): void {
    if (typeof document === 'undefined' || !document.body) {
        return;
    }
    if (bodyScrollLockCount === 0) {
        originalBodyOverflow = document.body.style.overflow;
        originalBodyWidth = document.body.style.width;
        if (originalBodyOverflow !== 'hidden') {
            const scrollBarWidth = getScrollbarWidth();
            document.body.style.overflow = 'hidden';
            document.body.style.width = `calc(${originalBodyWidth || '100%'} - ${scrollBarWidth}px)`;
        }
    }
    bodyScrollLockCount++;
}

export function releaseBodyScrollLock(): void {
    if (bodyScrollLockCount <= 0) {
        return;
    }
    bodyScrollLockCount--;
    // A pre-existing hidden style belongs to another owner and must not be restored here.
    if (bodyScrollLockCount === 0 && originalBodyOverflow !== 'hidden' && typeof document !== 'undefined' && document.body) {
        document.body.style.overflow = originalBodyOverflow;
        document.body.style.width = originalBodyWidth;
    }
}
