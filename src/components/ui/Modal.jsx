import Button from './Button';
import DialogOverlay from './DialogOverlay';
import React,{useEffect} from 'react';
import {X} from 'lucide-react';
export default function Modal({open,onClose,title,children,className=''}){useEffect(()=>{if(!open)return;const onKey=e=>e.key==='Escape'&&onClose?.();document.addEventListener('keydown',onKey);return()=>{document.removeEventListener('keydown',onKey)}},[open,onClose]);if(!open)return null;return <DialogOverlay role="presentation" onMouseDown={e=>e.target===e.currentTarget&&onClose?.()}><section className={`auth-modal ui-card ${className}`} role="dialog" aria-modal="true" aria-label={title||'Dialog'}><Button variant="secondary" iconOnly className="modal-close" onClick={onClose} aria-label="Close"><X size={18}/></Button>{title&&<h2>{title}</h2>}{children}</section></DialogOverlay>}
