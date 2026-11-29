import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Menu, ShieldCheck, UserRound, LogOut, X, Eye, EyeOff, Download } from 'lucide-react';
import { animate, stagger } from 'animejs';
import { supabase } from './lib/supabase';
import Dashboard from './Dashboard';
import { getRoommateInvite } from './lib/roommateExpenses';
import MarketplaceLanding from './MarketplaceLanding';
import TrustPage from './TrustPage';
import './styles.css';
import './auth.css';
import './mobile-commerce.css';
import './usability-fixes.css';
import './glassmorphism.css';

const roleOptions = [
  { key: 'tenant', label: 'Tenant', note: 'Find rooms and sell used belongings when moving.' },
  { key: 'owner', label: 'Owner', note: 'List rooms for rent.' },
  { key: 'shop', label: 'Shop', note: 'Sell new products; shops can also list rooms.' }
];

async function initializeProfile(user, roleOverride) {
  if (!supabase || !user) return null;
  const meta = user.user_metadata || {};
  const role = roleOverride || meta.roomora_role;
  if (!role) return null;
  const { data, error } = await supabase.rpc('set_initial_profile', { requested_tenant: role === 'tenant', requested_owner: role === 'owner' || (role === 'shop' && Boolean(meta.shop_owner)), requested_shop: role === 'shop' });
  if (error) throw error;
  return data;
}

function AuthModal({ open, onClose, onSignedIn, onOpenPolicy, policyOpen }) {
  const [mode, setMode] = useState('signin'); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [displayName, setDisplayName] = useState(''); const [role, setRole] = useState('tenant'); const [shopOwner, setShopOwner] = useState(false); const [showPassword, setShowPassword] = useState(false); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [messageType, setMessageType] = useState('error'); const [termsAccepted, setTermsAccepted] = useState(false);
  useEffect(() => { if (open) { setMessage(''); setMessageType('error'); setBusy(false); setTermsAccepted(false); } }, [open]);
  const closeButton = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement;
    closeButton.current?.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [open]);
  useEffect(() => {
    if (!open || policyOpen) return;
    const dismissOnEscape = event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener('keydown', dismissOnEscape);
    return () => document.removeEventListener('keydown', dismissOnEscape);
  }, [open, policyOpen, onClose]);
  if (!open) return null;
  const submit = async e => { e.preventDefault(); setMessage(''); if (!supabase) { setMessage('Supabase is not configured yet.'); return; } setBusy(true); try { if (mode === 'signin') { const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password }); if (error) { if (/email not confirmed|confirm your email|not verified/i.test(error.message || '')) { setMessageType('warning'); setMessage('Your email is not verified yet. Open the verification link sent to your inbox, then sign in. If you cannot find it, check spam or request a new confirmation email.'); return; } throw error; } try { await initializeProfile(data.user); } catch {} onSignedIn(data.user); onClose(); } else { const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: getRoommateInvite() ? window.location.origin : undefined, data: { display_name: displayName.trim(), roomora_role: role, shop_owner: role === 'shop' && shopOwner, roomora_terms_accepted: true, roomora_terms_version: '2026-10-19', roomora_terms_accepted_at: new Date().toISOString() } } }); if (error) throw error; if (data.session && data.user?.email_confirmed_at) { await initializeProfile(data.user, role); onSignedIn(data.user); onClose(); } else { setMessageType('success'); setMessage('Account created successfully. We sent a verification link to ' + email.trim() + '. Please check your inbox and spam folder, open the link to verify your email, then return here to sign in.'); setMode('signin'); } } } catch (error) { setMessageType('error'); const raw = error?.message || ''; setMessage(/invalid login credentials/i.test(raw) ? 'Email or password is incorrect. Please check your details and try again.' : /already registered|already been registered|user already exists/i.test(raw) ? 'An account with this email may already exist. Try signing in or use password recovery.' : raw || 'Something went wrong. Please try again.'); } finally { setBusy(false); } };
  return <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}><section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title"><button ref={closeButton} type="button" className="modal-close" onClick={onClose} aria-label="Close"><X size={19}/></button><div className="eyebrow"><ShieldCheck size={14}/> ROOMORA ACCOUNT</div><h2 id="auth-dialog-title">{mode === 'signin' ? 'Welcome back.' : 'Create your RoomOra account.'}</h2><p className="modal-copy">{mode === 'signin' ? 'Sign in to manage your rooms, listings and contact access.' : 'Choose your starting role.'}</p><form onSubmit={submit}>{mode === 'signup' && <label className="form-label">Your name<input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Full name" required/></label>}<label className="form-label">Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required/></label><label className="form-label">Password<div className="password-wrap"><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required/><button type="button" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>{mode === 'signup' && <><div className="form-label">I am joining as</div><div className="role-grid">{roleOptions.map(o => <button key={o.key} type="button" className={role === o.key ? 'role-option active' : 'role-option'} onClick={() => setRole(o.key)}><strong>{o.label}</strong><span>{o.note}</span></button>)}</div>{role === 'shop' && <label className="check-row"><input type="checkbox" checked={shopOwner} onChange={e => setShopOwner(e.target.checked)}/><span>My shop also has rooms for rent</span></label>}<div className="terms-consent"><input id="roomora-terms-consent" type="checkbox" checked={termsAccepted} onChange={e => setTermsAccepted(e.target.checked)} required/><span><label htmlFor="roomora-terms-consent" className="terms-checkbox-copy">I have read and agree to the </label><button type="button" className="inline-policy-link" onClick={() => onOpenPolicy('terms')}>Terms &amp; Conditions</button> and <button type="button" className="inline-policy-link" onClick={() => onOpenPolicy('privacy')}>Privacy Notice</button>. I understand RoomOra is a listing platform and I should verify listings and users independently.</span></div></>}{message && <div className={'auth-message auth-message-' + messageType} role={messageType === 'error' ? 'alert' : 'status'} aria-live="polite">{message}</div>}<button className="auth-submit" disabled={busy || (mode === 'signup' && !termsAccepted)}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button></form><button className="auth-switch" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setMessage(''); setMessageType('error'); setTermsAccepted(false); }}>{mode === 'signin' ? 'New to RoomOra? Create an account' : 'Already have an account? Sign in'}</button></section></div>;
}

function RoomoraToastHost() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    const show = event => {
      const detail = event?.detail || {};
      setToast({ type: ['success','error','warning','info'].includes(detail.type) ? detail.type : 'info', title: detail.title || '', message: detail.message || 'Please try again.' });
      window.clearTimeout(window.__roomoraToastTimer);
      window.__roomoraToastTimer = window.setTimeout(() => setToast(null), 5200);
    };
    window.addEventListener('roomora:toast', show);
    return () => { window.removeEventListener('roomora:toast', show); window.clearTimeout(window.__roomoraToastTimer); };
  }, []);
  if (!toast) return null;
  return <div className={'roomora-toast roomora-toast-' + toast.type} role={toast.type === 'error' ? 'alert' : 'status'} aria-live="polite"><span className="roomora-toast-symbol">{toast.type === 'success' ? '✓' : toast.type === 'error' ? '!' : toast.type === 'warning' ? '⚠' : 'i'}</span><div><strong>{toast.title || (toast.type === 'success' ? 'Success' : toast.type === 'error' ? 'Something went wrong' : toast.type === 'warning' ? 'Please note' : 'RoomOra')}</strong><p>{toast.message}</p></div><button type="button" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button></div>;
}

function RoomoraStatusPage({kind='404'}) {
 const config = kind === 'error' ? {code:'Something went wrong',title:'We hit a little snag.',body:'The page could not be loaded as expected. Return to RoomOra and try again.',action:'Back to RoomOra'} : kind === 'success' ? {code:'Thank you',title:'You’re all set!',body:'Thanks for using RoomOra. If you were completing an action, check your account for its latest status.',action:'Continue to RoomOra'} : {code:'404 · PAGE NOT FOUND',title:'This page wandered off.',body:'The link may be outdated or the page may have moved. You can return to the RoomOra marketplace.',action:'Go to RoomOra'};
 return <main className="roomora-status-page"><div className="roomora-status-card"><div className="roomora-status-mark">{kind==='success'?'✓':kind==='error'?'!':'404'}</div><span className="eyebrow">ROOMORA · {config.code.toUpperCase()}</span><h1>{config.title}</h1><p>{config.body}</p><a className="auth-submit roomora-status-link" href="/"> {config.action} </a><button className="auth-switch" onClick={()=>window.history.length>1?window.history.back():window.location.assign('/')}>Go back</button></div></main>;
}

function App() {
  const [menuOpen, setMenuOpen] = useState(false), [authOpen, setAuthOpen] = useState(false), [sessionUser, setSessionUser] = useState(null), [profile, setProfile] = useState(null), [trustPage, setTrustPage] = useState(null), [installPrompt, setInstallPrompt] = useState(null), [installHelpOpen, setInstallHelpOpen] = useState(false), [isInstalled, setIsInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const roommateInvite = getRoommateInvite();
  const heroRef = useRef(null); const routePath = window.location.pathname.replace(/\/+$/, '') || '/';
  useEffect(() => { if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(error => console.error('RoomOra service worker registration failed:', error)); }, []);
  useEffect(() => { const onBeforeInstall = event => { event.preventDefault(); setInstallPrompt(event); }; const onInstalled = () => { setIsInstalled(true); setInstallPrompt(null); setInstallHelpOpen(false); }; window.addEventListener('beforeinstallprompt', onBeforeInstall); window.addEventListener('appinstalled', onInstalled); return () => { window.removeEventListener('beforeinstallprompt', onBeforeInstall); window.removeEventListener('appinstalled', onInstalled); }; }, []);
  const installApp = async () => { if (isInstalled) return; if (installPrompt) { const promptEvent = installPrompt; setInstallPrompt(null); await promptEvent.prompt(); return; } setInstallHelpOpen(true); };
  useEffect(() => { if (!supabase) return; let active = true; supabase.auth.getSession().then(({ data }) => { if (!active) return; const user = data.session?.user || null; setSessionUser(user); }); const { data: listener } = supabase.auth.onAuthStateChange((event, session) => { const user = session?.user || null; setSessionUser(user); if (event === 'SIGNED_IN' && user?.email_confirmed_at) window.dispatchEvent(new CustomEvent('roomora:toast',{detail:{type:'success',title:'You are verified and signed in',message:'Your email is confirmed. Welcome to RoomOra.'}})); else if (event === 'PASSWORD_RECOVERY') window.dispatchEvent(new CustomEvent('roomora:toast',{detail:{type:'success',title:'Password recovery verified',message:'You can now complete your password reset.'}})); else if (event === 'USER_UPDATED') window.dispatchEvent(new CustomEvent('roomora:toast',{detail:{type:'success',title:'Account updated',message:'Your account details were updated successfully.'}})); }); return () => { active = false; listener.subscription.unsubscribe(); }; }, []);
  useEffect(() => {
    if (!sessionUser || !supabase) {
      setProfile(null);
      return undefined;
    }
    let active = true;
    async function loadProfile() {
      try { await initializeProfile(sessionUser); } catch {}
      const { data } = await supabase.from('profiles').select('*').eq('id', sessionUser.id).maybeSingle();
      if (active) setProfile(data || null);
    }
    loadProfile();
    return () => { active = false; };
  }, [sessionUser?.id]);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; if (!heroRef.current) return; animate(heroRef.current.querySelectorAll('[data-animate]'), { opacity: [0, 1], translateY: [18, 0], delay: stagger(90), duration: 650, ease: 'out(3)' }); }, []);
  const openAuth = () => { setMenuOpen(false); setAuthOpen(true); }, signOut = async () => { if (supabase) await supabase.auth.signOut(); setSessionUser(null); setProfile(null); };
  if (routePath === '/thank-you' || routePath === '/success') return <RoomoraStatusPage kind="success"/>; if (routePath === '/error') return <RoomoraStatusPage kind="error"/>; if (routePath === '/404' || routePath === '/not-found') return <RoomoraStatusPage kind="404"/>; if (routePath !== '/' && routePath !== '/index.html' && routePath !== '/auth/callback' && routePath !== '/email-verified') return <RoomoraStatusPage kind="404"/>; if (sessionUser && profile?.id === sessionUser.id) return <Dashboard user={sessionUser} profile={profile} onSignOut={signOut}/>
  return <div className="app"><RoomoraToastHost/><header className="topbar"><a className="brand" href="#top"><span className="brand-mark">R</span><span>Room<span className="brand-accent">Ora</span></span></a><nav className={menuOpen ? 'nav open' : 'nav'}><a href="#marketplace" onClick={() => setMenuOpen(false)}>Marketplace</a><a href="#how" onClick={() => setMenuOpen(false)}>How it works</a><button className="nav-login" onClick={() => { setMenuOpen(false); setTrustPage('about'); }}>About</button>{sessionUser ? <><span className="signed-user"><UserRound size={15}/>{profile?.display_name || sessionUser.email}</span><button className="nav-login" onClick={signOut}><LogOut size={15}/> Sign out</button></> : <><button className="nav-login" onClick={openAuth}>Sign in</button><button className="nav-cta install-nav-cta" onClick={installApp}><Download size={15}/> Install app</button><button className="nav-cta" onClick={openAuth}>Get started</button></>}</nav><button className="menu-btn" aria-label="Toggle menu" onClick={() => setMenuOpen(v => !v)}>{menuOpen ? <X/> : <Menu/>}</button></header>
    <main id="top">{roommateInvite && <section className="feature-band">
      <div><h2>Roommate expense invitation</h2><p>{sessionUser ? 'Opening your RoomOra dashboard…' : 'Sign in to accept your roommate’s invitation.'}</p></div>
      {!sessionUser && <button className="nav-cta" onClick={openAuth}>Sign in to join</button>}
    </section>}<section className="hero" ref={heroRef}><div className="hero-art" aria-hidden="true" data-animate><div className="art-card art-main"><img src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85" alt=""/></div><div className="hero-art-shade"/></div><div className="hero-copy"><div className="eyebrow" data-animate><ShieldCheck size={15}/> Simple, local &amp; human</div><h1 data-animate>Find a room that<br/><em>feels like home.</em></h1><p data-animate>Find rooms, furniture, stationery and useful second-hand items in one place. Listing details stay private until you sign in.</p><div className="hero-actions"><button className="search-btn" data-animate onClick={() => document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' })}><ArrowRight size={18}/> Browse marketplace</button>{!isInstalled && <button className="install-app-btn" onClick={installApp}><Download size={16}/> Install RoomOra</button>}</div><div className="hero-notes" data-animate><span>✓ Image-first browsing</span><span>✓ Four clear categories</span><span>✓ Details after sign-in</span></div></div></section>
      <section className="trust-row"><span>Rooms</span><span>•</span><span>Furniture</span><span>•</span><span>Stationery</span><span>•</span><span>Other second-hand items</span></section><MarketplaceLanding onOpenAuth={openAuth}/><section className="feature-band" id="how"><div className="feature-icon"><ArrowRight/></div><div><div className="eyebrow">DESIGNED AROUND YOU</div><h2>See it first. Sign in for the details.</h2><p>RoomOra keeps the public landing page visual and simple. Authenticated users get the full listing information and their own workspace.</p></div><div className="feature-points"><span><b>01</b> Browse images</span><span><b>02</b> Choose a category</span><span><b>03</b> Sign in for details</span></div></section></main><footer className="site-footer"><div className="brand"><span className="brand-mark">R</span><span>Room<span className="brand-accent">Ora</span></span></div><nav className="site-footer-links" aria-label="Company and legal"><button onClick={() => setTrustPage('about')}>About RoomOra</button><button onClick={() => setTrustPage('owner')}>Owner &amp; responsibility</button><button onClick={() => setTrustPage('developer')}>Developer</button><button onClick={() => setTrustPage('terms')}>Terms &amp; Conditions</button><button onClick={() => setTrustPage('privacy')}>Privacy notice</button></nav><span>© 2026 RoomOra</span></footer><AuthModal open={authOpen} policyOpen={Boolean(trustPage)} onClose={() => setAuthOpen(false)} onSignedIn={setSessionUser} onOpenPolicy={setTrustPage}/>{installHelpOpen && <div className="modal-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && setInstallHelpOpen(false)}><section className="auth-modal install-help-modal" role="dialog" aria-modal="true" aria-labelledby="install-help-title"><button className="modal-close" onClick={() => setInstallHelpOpen(false)} aria-label="Close installation help"><X size={19}/></button><div className="eyebrow"><Download size={14}/> INSTALL ROOMORA</div><h2 id="install-help-title">Add RoomOra to your device</h2><p className="modal-copy">Your browser does not offer a direct install prompt right now. You can still add RoomOra to your home screen:</p><ul className="install-help-list"><li><b>Android (Chrome):</b> open the ⋮ menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</li><li><b>iPhone/iPad (Safari):</b> tap <b>Share</b>, then <b>Add to Home Screen</b>.</li><li><b>Computer (Chrome/Edge):</b> look for the install icon in the address bar, or open the browser menu and choose <b>Install RoomOra</b>.</li></ul><button className="auth-submit" onClick={() => setInstallHelpOpen(false)}>Got it</button></section></div>}{trustPage && <TrustPage page={trustPage} onClose={() => setTrustPage(null)}/>}</div>;
}

createRoot(document.getElementById('root')).render(<App />);
