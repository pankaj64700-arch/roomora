import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const focusable = 'button, input, select, textarea, a[href], [tabindex]';

export default function DialogOverlay({ children, className = 'modal-backdrop', ...props }) {
  const overlayRef = useRef(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    const panel = overlay.firstElementChild;
    const previousFocus = document.activeElement;
    const viewport = window.visualViewport;
    const controls = () => [...panel.querySelectorAll(focusable)].filter(element =>
      element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length > 0
      && getComputedStyle(element).visibility === 'visible'
    );

    const updateViewport = () => {
      if (!viewport || viewport.scale !== 1) {
        overlay.style.removeProperty('--dialog-viewport-height');
        overlay.style.removeProperty('--dialog-viewport-top');
        return;
      }
      overlay.style.setProperty('--dialog-viewport-height', `${viewport.height}px`);
      overlay.style.setProperty('--dialog-viewport-top', `${viewport.offsetTop}px`);
    };

    const containFocus = event => {
      if (event.key !== 'Tab' || event.defaultPrevented) return;
      const overlays = document.querySelectorAll('.dialog-overlay');
      if (overlays[overlays.length - 1] !== overlay) return;
      const items = controls();
      const first = items[0] ?? panel;
      const last = items.at(-1) ?? panel;
      const active = document.activeElement;
      if (!items.includes(active) || active === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    document.addEventListener('keydown', containFocus);
    (controls()[0] ?? panel).focus({ preventScroll: true });

    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      document.removeEventListener('keydown', containFocus);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(
    <div {...props} ref={overlayRef} className={`dialog-overlay ${className}`}>
      {children}
    </div>,
    document.body
  );
}
