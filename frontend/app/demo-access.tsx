'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import type {FormEvent, ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import {ArrowRight,CircleCheck,Landmark,ShieldCheck,Store,Truck} from 'lucide-react';
import {api} from './lib';

export type DemoAccount = {
  id: number;
  email: string;
  role: 'merchant' | 'distributor' | 'lender';
  name: string;
  org: string;
  merchant_id: number | null;
  distributor_id: number | null;
};
type AuthValue = { account: DemoAccount; logout: () => Promise<void> };
const AuthContext = createContext<AuthValue | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('Demo session is not ready');
  return value;
}

const roleLabel: Record<string, string> = {
  merchant: 'Merchant',
  distributor: 'Distributor',
  lender: 'Lending partner',
};
function kindForRole(role: string) {
  return role === 'lender' ? 'lender' : role === 'distributor' ? 'distributor' : 'merchant';
}
function preferredKind() {
  if (typeof window === 'undefined') return 'merchant';
  const saved = localStorage.getItem('restock.role');
  return saved === 'Lending partner' ? 'lender' : saved === 'Distributor' ? 'distributor' : 'merchant';
}

const portals: Record<string, {
  label: string;
  icon: typeof Store;
  tagline: string;
  blurb: string;
  points: string[];
  email: string;
}> = {
  merchant: {
    label: 'Merchant',
    icon: Store,
    tagline: 'Credit at the right moment for your next restock.',
    blurb: 'Turn a distributor invoice into a clear, short-term credit offer and track every request from one workspace.',
    points: ['Check invoices and understand every eligibility finding', 'Compare costs and give explicit consent', 'Track lender approval and simulated repayments'],
    email: 'merchant@restock.demo',
  },
  distributor: {
    label: 'Distributor',
    icon: Truck,
    tagline: 'Every invoice, dispatch and payment in one clear view.',
    blurb: 'Create invoices for merchants, follow receivables and share dispatch or payment updates with the lending partner.',
    points: ['Upload or enter distributor invoices', 'Track payments received and outstanding balances', 'Send dispatch and payment updates to the lender'],
    email: 'distributor@restock.demo',
  },
  lender: {
    label: 'Lending partner',
    icon: Landmark,
    tagline: 'Review requests with the full merchant and distributor story.',
    blurb: 'See pending financing requests, approve or decline with a note, and follow live merchant and distributor activity.',
    points: ['Approve or decline merchant financing requests', 'See merchant checks and distributor updates as they happen', 'Monitor portfolio exposure, collections and risk alerts'],
    email: 'lender@restock.demo',
  },
};

export function DemoLogin({kind}: {kind: string}) {
  const portal = portals[kind] || portals.merchant;
  const Icon = portal.icon;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api('/auth/login', {email: email.trim(), password});
      sessionStorage.setItem('restock.session', result.token);
      localStorage.setItem('restock.role', roleLabel[result.account.role]);
      localStorage.removeItem('restock.screen');
      localStorage.setItem('restock.merchant', String(result.account.merchant_id || 1));
      localStorage.setItem('restock.distributor', String(result.account.distributor_id || 1));
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="prototype">Unofficial hackathon prototype · Simulated · Synthetic data only</div>
      <main className="loginpage">
        <section className="loginintro" aria-label={`${portal.label} demo workspace`}>
          <div className="brand loginbrand">
            <div className="logo">pay<span>tm</span></div>
            <b>Restock</b>
          </div>
          <span className="loginpill"><Icon size={14} /> {portal.label} workspace</span>
          <h1>{portal.tagline}</h1>
          <p>{portal.blurb}</p>
          <ul className="loginpoints">
            {portal.points.map((point) => (
              <li key={point}><CircleCheck size={17} /> <span>{point}</span></li>
            ))}
          </ul>
          <div className="loginsafety">
            <ShieldCheck size={16} />
            <span>Demo access only. Every record, payment and approval is simulated with synthetic data.</span>
          </div>
        </section>

        <section className="card logincard">
          <div className="loginhead">
            <span className="loginicon"><Icon size={22} /></span>
            <div>
              <h2>{portal.label} login</h2>
              <p className="small muted">Sign in to open the {portal.label.toLowerCase()} workspace.</p>
            </div>
          </div>
          <form className="stack loginform" onSubmit={signIn}>
            <label className="formfield">
              Email
              <input
                type="email"
                required
                autoComplete="username"
                placeholder={`${kind}@restock.demo`}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <div className="formfield">
              <label htmlFor="demo-password">Password</label>
              <div className="passwordrow">
                <input
                  id="demo-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter demo password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="linkbtn"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="notice error loginerror">{error}</p>}
            <button className="button loginbtn" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'} {!busy && <ArrowRight size={16} />}
            </button>
          </form>

          <div className="demoaccount">
            <div>
              <span className="tag amber">DEMO ACCOUNT</span>
              <strong>{portal.email}</strong>
              <span className="small muted">Password: Restock@123</span>
            </div>
            <button
              type="button"
              className="button secondary smallbtn"
              onClick={() => {
                setEmail(portal.email);
                setPassword('Restock@123');
                setError('');
              }}
            >
              Fill demo credentials
            </button>
          </div>

          {kind === "merchant" && <div className="demoaccount">
            <div><span className="tag amber">SECOND MERCHANT</span><strong>merchant2@restock.demo</strong><span className="small muted">Password: Restock@123</span></div>
            <button type="button" className="button secondary smallbtn" onClick={() => {
              setEmail("merchant2@restock.demo"); setPassword("Restock@123"); setError("");
            }}>Fill credentials</button>
          </div>}

          <nav className="portalnav" aria-label="Login portals">
            <span className="small muted">Other portals</span>
            <div className="portallinks">
              {Object.entries(portals).filter(([key]) => key !== kind).map(([key, item]) => {
                const PortalIcon = item.icon;
                return (
                  <a key={key} className="portallink" href={`/login/${key}`}>
                    <PortalIcon size={15} /> {item.label}
                  </a>
                );
              })}
            </div>
          </nav>
        </section>
      </main>
    </>
  );
}

export default function DemoAccess({children}: {children: ReactNode}) {
  const pathname = usePathname();
  const isLogin = pathname.startsWith('/login');
  const [account, setAccount] = useState<DemoAccount | null>(null);
  const [checking, setChecking] = useState(!isLogin);

  useEffect(() => {
    if (isLogin) {
      setChecking(false);
      return;
    }
    let active = true;
    const token = sessionStorage.getItem('restock.session');
    if (!token) {
      window.location.replace(`/login/${preferredKind()}`);
      return;
    }
    setChecking(true);
    api('/auth/me')
      .then((me: DemoAccount) => {
        if (!active) return;
        localStorage.setItem('restock.role', roleLabel[me.role] || 'Merchant');
        setAccount(me);
        setChecking(false);
      })
      .catch(() => {
        if (!active) return;
        const kind = kindForRole(localStorage.getItem('restock.role') === 'Lending partner' ? 'lender' : preferredKind());
        sessionStorage.removeItem('restock.session');
        window.location.replace(`/login/${kind}`);
      });
    return () => {
      active = false;
    };
  }, [isLogin, pathname]);

  const logout = async () => {
    try {
      await api('/auth/logout', {});
    } catch {
      // The local session is still cleared if the service is unavailable.
    }
    sessionStorage.removeItem('restock.session');
    localStorage.removeItem('restock.role');
    localStorage.removeItem('restock.screen');
    window.location.assign(`/login/${account ? kindForRole(account.role) : preferredKind()}`);
  };

  if (isLogin) return <>{children}</>;
  if (checking || !account) {
    return (
      <>
        <div className="prototype">Unofficial hackathon prototype · Simulated · Synthetic data only</div>
        <div className="authloading" role="status">
          <div className="brand">
            <div className="logo">pay<span>tm</span></div>
            <b>Restock</b>
          </div>
          <p className="small muted">Opening your secure demo workspace…</p>
        </div>
      </>
    );
  }
  return <AuthContext.Provider value={{account, logout}}>{children}</AuthContext.Provider>;
}
