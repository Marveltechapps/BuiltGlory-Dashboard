import { useRef, useState, type CSSProperties, type FormEvent, type MouseEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../../../components/ui/Icon';
import { useViewport } from '../../../hooks/useViewport';
import { toast } from '../../../store/uiStore';
import { CountUp, LOGIN_KEYFRAMES, PropertyShowcase, SkylineScene } from '../components/LoginVisual';
import { useLogin, useLoginStats } from '../hooks/useAuth';
import styles from './LoginPage.module.css';

const SAFE_REDIRECT = /^\/admin(?:\/|$|\?)/;
type View = 'login' | 'forgot';

/** Staggered entrance: the global `bgl-rise` animation, delayed by `ms`. */
const rise = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

const FEATURES: Array<{ icon: string; label: string; bg: string; fg: string }> = [
  { icon: 'badge-check', label: 'Verified listings', bg: '#ecfdf5', fg: '#059669' },
  { icon: 'heart-handshake', label: 'Senior assistance', bg: '#f5f3ff', fg: '#7c3aed' },
  { icon: 'globe-2', label: 'NRI maintenance', bg: '#f0f9ff', fg: '#0284c7' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { isLg } = useViewport();
  const login = useLogin();
  const stats = useLoginStats();
  const statFallback = stats.isError ? '—' : '…';
  const [view, setView] = useState<View>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [pwError, setPwError] = useState('');
  const [authError, setAuthError] = useState('');
  const timedOut = params.get('reason') === 'timeout';

  // Gentle parallax on the skyline as the pointer moves over the visual panel.
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const parallaxFrame = useRef(0);
  const onPanelMove = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * -16;
    const y = ((e.clientY - r.top) / r.height - 0.5) * -8;
    cancelAnimationFrame(parallaxFrame.current);
    parallaxFrame.current = requestAnimationFrame(() => setParallax({ x, y }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    let ok = true;
    if (!email.trim()) { setEmailError('Email is required'); ok = false; }
    if (!password) { setPwError('Password is required'); ok = false; }
    if (!ok) return;
    login.mutate(
      { email: email.trim().toLowerCase(), password },
      {
        onSuccess: () => {
          const r = params.get('redirect');
          const safe = !!r && SAFE_REDIRECT.test(r);
          setPassword('');
          setEmail('');
          setShowPw(false);
          if (safe) toast('Welcome back! Taking you back to where you left off...', 'green');
          navigate(safe ? r! : '/admin/overview', { replace: true });
        },
        onError: () => {
          setAuthError('Could not sign in. Please try again.');
          setPassword('');
        },
      },
    );
  };

  const statTiles: Array<[string, number | undefined]> = [
    ['Properties', stats.data?.properties],
    ['Users', stats.data?.users],
    ['Deals', stats.data?.deals],
  ];

  return (
    <div className={styles.page}>
      <style>{LOGIN_KEYFRAMES}</style>
      {isLg && (
        <aside className={styles.aside} onMouseMove={onPanelMove} onMouseLeave={() => setParallax({ x: 0, y: 0 })}>
          <SkylineScene className={styles.scene} parallax={parallax} />
          <div className={styles.shadeV} />
          <div className={styles.shadeH} />

          <header className={`bgl-rise ${styles.brandRow}`}>
            <span className={styles.brandMark}><Icon name="building-2" size={24} stroke={1.75} /></span>
            <div>
              <p className={styles.brand}>BUILTGLORY</p>
              <p className={styles.brandSub}>Admin Dashboard</p>
            </div>
          </header>

          <div className={styles.hero}>
            <div className="bgl-rise" style={rise(120)}>
              <h2 className={styles.headline}>
                Every home and every deal, <span className={styles.headlineAccent}>in one place.</span>
              </h2>
              <p className={styles.tagline}>Run listings, buyer and seller journeys, senior assistance and NRI home maintenance from a single command centre.</p>
            </div>
            <div className="bgl-rise" style={rise(260)}>
              <PropertyShowcase className={styles.showcase} />
            </div>
          </div>

          <footer className={styles.asideFoot}>
            <div className={styles.stats}>
              {statTiles.map(([label, value], i) => (
                <div key={label} className={`bgl-rise ${styles.stat}`} style={rise(380 + i * 90)}>
                  <p className={styles.statValue}><CountUp value={value} fallback={statFallback} /></p>
                  <p className={styles.statLabel}>{label}</p>
                </div>
              ))}
            </div>
            <p className={styles.copy}>© 2026 Builtglory. All rights reserved.</p>
          </footer>
        </aside>
      )}

      <main className={styles.main}>
        <div className={`bgl-anim ${styles.backdrop}`} aria-hidden="true">
          <div className={styles.blobA} style={{ animation: 'bgl-blob 18s ease-in-out infinite' }} />
          <div className={styles.blobB} style={{ animation: 'bgl-blob 22s ease-in-out -6s infinite' }} />
          <div className={styles.dotGrid} />
        </div>

        <div className={styles.box}>
          {!isLg && (
            <div className={`bgl-rise ${styles.mini}`}>
              <SkylineScene className={styles.scene} />
              <div className={styles.miniShade} />
              <div className={styles.miniText}>
                <p className={styles.miniBrand}>BUILTGLORY</p>
                <p className={styles.brandSub}>Admin Dashboard</p>
              </div>
            </div>
          )}

          <div className={`bgl-rise ${styles.card}`} style={rise(80)}>
            {view === 'login' && (
              <>
                <div className="bgl-rise" style={rise(160)}>
                  <span className={styles.pill}><span className={styles.pillDot} aria-hidden="true" /> Secure admin access</span>
                  <h1 className={styles.h1}>Welcome back</h1>
                  <p className={styles.sub}>Sign in to your admin account</p>
                </div>
                {timedOut && (
                  <div className={styles.timeout}>⏱ Session expired due to inactivity.<br />Sign in to continue where you left off.</div>
                )}
                <form className={styles.form} onSubmit={submit} noValidate>
                  <div className="bgl-rise" style={rise(240)}>
                    <label htmlFor="email" className={styles.label}>Email Address</label>
                    <div className={styles.field}>
                      <span className={styles.fieldIcon}><Icon name="mail" size={16} /></span>
                      <input id="email" type="email" autoComplete="username" className={[styles.input, emailError ? styles.inputErr : ''].join(' ')} value={email} placeholder="Enter your email address" onChange={(e) => { setEmail(e.target.value); setEmailError(''); setAuthError(''); }} aria-invalid={!!emailError} />
                    </div>
                    {emailError && <p className={styles.fieldErr}>{emailError}</p>}
                  </div>
                  <div className="bgl-rise" style={rise(320)}>
                    <label htmlFor="password" className={styles.label}>Password</label>
                    <div className={styles.field}>
                      <span className={styles.fieldIcon}><Icon name="lock" size={16} /></span>
                      <input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" className={[styles.input, pwError ? styles.inputErr : ''].join(' ')} style={{ paddingRight: 40 }} value={password} placeholder="Enter your password" onChange={(e) => { setPassword(e.target.value); setPwError(''); setAuthError(''); }} aria-invalid={!!pwError} />
                      <button type="button" className={styles.eye} onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                        <Icon name={showPw ? 'eye-off' : 'eye'} size={16} />
                      </button>
                    </div>
                    {pwError && <p className={styles.fieldErr}>{pwError}</p>}
                    <div style={{ marginTop: 4, textAlign: 'right' }}>
                      <button type="button" className={styles.forgotLink} onClick={() => { setView('forgot'); setAuthError(''); }}>Forgot password?</button>
                    </div>
                  </div>
                  {authError && (
                    <div className={styles.alert} role="alert">
                      <span style={{ display: 'inline-flex', marginTop: 2, flexShrink: 0 }}><Icon name="alert-circle" size={16} /></span>
                      <p>{authError}</p>
                    </div>
                  )}
                  <div className="bgl-rise" style={rise(400)}>
                    <button type="submit" className={`bgl-shine ${styles.submit}`} disabled={login.isPending}>
                      {login.isPending ? (
                        <><Icon name="loader-2" size={16} spin />Signing in...</>
                      ) : (
                        <>Sign In<span className={styles.submitArrow}><Icon name="arrow-right" size={16} /></span></>
                      )}
                    </button>
                  </div>
                </form>

                <ul className={`bgl-rise ${styles.features}`} style={rise(480)}>
                  {FEATURES.map((f) => (
                    <li key={f.label} className={styles.feature}>
                      <span className={styles.featureIcon} style={{ background: f.bg, color: f.fg }}><Icon name={f.icon} size={16} /></span>
                      {f.label}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {view === 'forgot' && (
              <div className="bgl-rise">
                <button type="button" className={styles.back} onClick={() => setView('login')}><Icon name="chevron-left" size={16} />Back to sign in</button>
                <h1 className={styles.h1} style={{ marginTop: 0 }}>Reset Password</h1>
                <p className={styles.sub}>A Super Admin resets staff passwords from Access Control. This screen does not email a reset link.</p>
                <div className={styles.notice} role="status">
                  <span style={{ display: 'inline-flex', marginTop: 2, flexShrink: 0 }}><Icon name="alert-circle" size={16} /></span>
                  <p>Ask a Super Admin to use Access Control, or contact support@builtglory.com. Password changes stay on the admin account in the API.</p>
                </div>
                <button type="button" className={`bgl-shine ${styles.submit}`} style={{ marginTop: 24 }} onClick={() => setView('login')}>Back to Sign In</button>
              </div>
            )}
          </div>

          <p className={styles.help}>
            Having trouble? Contact <a href="mailto:support@builtglory.com">support@builtglory.com</a> · <a href="tel:+918667769670">+91 8667769670</a> ·{' '}
            <a href="https://wa.me/918667769670?text=Hi%20BuiltGlory%20team%2C%20I%20need%20support%20regarding" target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </p>
        </div>
      </main>
    </div>
  );
}
