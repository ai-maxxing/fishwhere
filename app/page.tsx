'use client';
import {useEffect,useId,useState,FormEvent} from 'react';
import {Eye,EyeOff,ArrowLeft,ArrowRight,KeyRound,Check,Copy,LogOut,LoaderCircle,Printer} from 'lucide-react';
import {Button} from '@/components/ui/button';
import WaterScene from '@/components/water-scene';
import ReactorAlley from '@/components/reactor-alley';
import Abyss from '@/components/abyss';
import Dreamcore from '@/components/dreamcore';
import ZenGarden from '@/components/zen-garden';
import DarkAcademia from '@/components/dark-academia';
import TodoList, { type Task } from '@/components/todo-list';
import { PrintableTemplate, WorldGallery } from '@/components/world-gallery';
import { findWorld, type World } from '@/lib/worlds';
type ApiResult={user:User|null;sessionToken?:string;tasks?:Task[];previousTasks?:Task[];task?:Task;error?:string;code?:'username_taken';recoveryKey?:string};
type User = {id: string; username: string; worldId: string | null};
type Screen = 'home' | 'signup' | 'login' | 'reset' | 'tasks' | 'worlds' | 'world' | 'printable';
const protectedScreens: Screen[] = ['tasks', 'worlds', 'world'];
const screens: Screen[] = ['home', 'signup', 'login', 'reset', 'tasks', 'worlds', 'world', 'printable'];
const sessionKey = 'fishwhere.session';
let inMemorySession: string | null = null;

function saveSessionFallback(token: string | null) {
  inMemorySession = token;
  try {
    if (token) sessionStorage.setItem(sessionKey, token);
    else sessionStorage.removeItem(sessionKey);
  } catch {
    // Keep the current page usable when browser storage is disabled.
  }
}

function sessionHeaders(useFallback = true): Record<string, string> {
  if (useFallback) {
    let token = inMemorySession;
    try {
      token ??= sessionStorage.getItem(sessionKey);
    } catch {
      // Storage can be unavailable in restricted browser contexts.
    }
    if (token) return {Authorization: `Bearer ${token}`};
  }
  return {};
}

async function readAccount(useFallback = true) {
  const response = await fetch('/api/auth', {cache: 'no-store', headers: sessionHeaders(useFallback)});
  if (!response.ok) throw new Error('Could not load your account.');
  return response.json() as Promise<ApiResult>;
}

async function api(data: Record<string,unknown>, onError?: (result:ApiResult, status: number) => void) {
  const r = await fetch('/api/auth', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...sessionHeaders()},
    body: JSON.stringify(data),
  });
  const b = await r.json().catch((): ApiResult => ({user: null, error: 'Fishwhere could not finish that request. Please try again.'})) as ApiResult;
  if (!r.ok) {
    onError?.(b, r.status);
    throw new Error(b.error || 'Something went wrong. Please try again.');
  }
  return b;
}
function Brand(){return <a href="/" className="brand" aria-label="Fishwhere home"><img src="/assets/logo.svg" alt="" width="50" height="29"/><span>Fishwhere</span></a>}
function Password({label='Password',name='password',signup=false}:{label?:string;name?:string;signup?:boolean}){const [show,setShow]=useState(false);const id=useId();return <div className="field"><label htmlFor={id}>{label}</label><div className="password-wrap"><input id={id} name={name} type={show?'text':'password'} autoComplete={signup?'new-password':'current-password'} required minLength={signup?12:undefined} maxLength={128} placeholder={signup?'At least 12 characters':'Enter your password'}/><button type="button" className="eye" aria-label={show?'Hide password':'Show password'} aria-pressed={show} onClick={()=>setShow(!show)}>{show?<EyeOff size={20}/>:<Eye size={20}/>}</button></div></div>}
export default function Home(){const [screen,setScreen]=useState<Screen>('home');const [user,setUser]=useState<User|null>(null);const [tasks,setTasks]=useState<Task[]>([]);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [recovery,setRecovery]=useState('');const [copied,setCopied]=useState(false);const [loading,setLoading]=useState(true);
 const [previousTasks, setPreviousTasks] = useState<Task[]>([]);
 const [template, setTemplate] = useState<World | null>(null);
 const [username, setUsername] = useState('');
 const [usernameTaken, setUsernameTaken] = useState(false);

 const go = (next: Screen, replace = false) => {
   setScreen(next);
   setTemplate(null);
   setError('');
   setUsernameTaken(false);
   const url = next === 'home' ? '/' : `/?screen=${next}`;
   if (replace) history.replaceState({}, '', url);
   else history.pushState({}, '', url);
   window.scrollTo(0, 0);
 };

 useEffect(() => {
   const fromUrl = () => {
     const requested = new URLSearchParams(location.search).get('screen');
     setScreen(screens.includes(requested as Screen) ? requested as Screen : 'home');
     setTemplate(null);
     setError('');
     setUsernameTaken(false);
   };

   fromUrl();
   const init = async () => {
     try {
       let result = await readAccount();
       if (!result.user && sessionHeaders().Authorization) {
         saveSessionFallback(null);
         result = await readAccount(false);
       }
       setUser(result.user);
       setTasks(result.tasks || []);
       setPreviousTasks(result.previousTasks || []);
       const requested = new URLSearchParams(location.search).get('screen');
       if (result.user && (!requested || requested === 'signup' || requested === 'login')) {
         go('tasks', true);
       } else if (result.user && requested === 'world' && !findWorld(result.user.worldId)) {
         go(result.tasks?.length ? 'worlds' : 'tasks', true);
       } else if (!result.user && (requested === 'tasks' || requested === 'worlds' || requested === 'world')) {
         go('login', true);
       }
     } catch {
       setError('We could not connect. Please refresh to try again.');
     } finally {
       setLoading(false);
     }
   };
   void init();
   window.addEventListener('popstate', fromUrl);
   return () => window.removeEventListener('popstate', fromUrl);
 }, []);

 const submit = async (event: FormEvent<HTMLFormElement>) => {
   event.preventDefault();
   setError('');
   setUsernameTaken(false);
   setBusy(true);
   const fields = Object.fromEntries(new FormData(event.currentTarget));
   try {
     if (screen === 'signup' && fields.password !== fields.confirmPassword) {
       throw new Error('Your passwords do not match.');
     }
     const action = screen === 'signup' || screen === 'reset' ? screen : 'login';
     const result = await api({...fields, action, allowTokenFallback: window.self !== window.top}, response => {
       setUsernameTaken(response.code === 'username_taken');
     });
     if (!result.user) throw new Error('Could not start your session. Please log in again.');
     const cookieSession = await readAccount(false).catch(() => null);
     if (cookieSession?.user?.id === result.user.id) saveSessionFallback(null);
     else if (result.sessionToken) saveSessionFallback(result.sessionToken);
     else throw new Error('Could not save your session. Enable cookies for Fishwhere and log in again.');
     setUser(result.user);
     setTasks(result.tasks || []);
     setPreviousTasks(result.previousTasks || []);
     setRecovery(result.recoveryKey || '');
     setCopied(false);
     go('tasks', true);
   } catch (error) {
     setError((error as Error).message);
   } finally {
     setBusy(false);
   }
 };

 function clearAccount() {
   saveSessionFallback(null);
   setUser(null);
   setTasks([]);
   setPreviousTasks([]);
   setRecovery('');
 }

 function sessionExpired(_response: ApiResult, status: number) {
   if (status !== 401) return;
   clearAccount();
   go('login', true);
   setError('Your session has ended. Log in to access your saved tasks.');
 }

 const logout = async () => {
   setBusy(true);
   setError('');
   try {
     await api({action:'logout'});
     clearAccount();
     go('home');
   } catch (cause) {
     setError((cause as Error).message);
   } finally {
     setBusy(false);
   }
 };
 const mutateTasks = async (data: Record<string, unknown>) => {
   const update = (response: ApiResult) => {
     if (response.tasks) setTasks(response.tasks);
     if (response.previousTasks) setPreviousTasks(response.previousTasks);
   };
   update(await api({...data, expectedUserId: user?.id}, (response, status) => {
     if (status === 401) sessionExpired(response, status);
     else update(response);
   }));
 };
 const chooseWorld = async (world: World) => {
   setBusy(true);
   setError('');
   try {
     const result = await api({action: 'chooseWorld', worldId: world.id, expectedUserId: user?.id}, sessionExpired);
     setUser(result.user);
     go('world');
   } catch (cause) {
     setError((cause as Error).message);
   } finally {
     setBusy(false);
   }
 };
 const activeWorld = findWorld(user?.worldId);
 const printableButton = (
   <Button className="outline" type="button" onClick={() => go('printable')}>
     <Printer size={16} aria-hidden="true" /> Printable
   </Button>
 );
 if (loading && protectedScreens.includes(screen)) {
   return <main className="tasks-page"><header className="topbar"><Brand /></header>
     <p className="todo-session-error" role="status">Loading your journey…</p>
   </main>;
 }
 const primary=(label:string)=> <Button className="primary" disabled={busy||loading} type="submit">{busy?<LoaderCircle className="spin" size={18}/>:null}{label}<ArrowRight size={18}/></Button>;
 if(screen==='home')return <main className="landing"><WaterScene/><div className="hero-art"><img className="archway-backdrop cohesive-artwork" src="/assets/hero-cohesive-small.webp" alt="A stationary pearlescent fish framed by a translucent ribbon inside a lavender glass archway"/></div><header className="topbar"><Brand/><nav><a className="how-link" href="#how-it-works">How it works</a><Button className="outline" onClick={()=>go(user?(activeWorld?'world':'tasks'):'login')}>{user?'My journey':'Log in'}</Button></nav></header><section className="hero-copy"><p className="eyebrow"><img src="/assets/dot.svg" width="6" height="6" alt=""/> A LITTLE PROGRESS. A LITTLE FREEDOM.</p><h1 className="journey-headline"><span className="headline-top">Your next task</span><span className="headline-bottom">opens a <em>world.</em></span></h1><Button className="primary begin" onClick={()=>go(user?(activeWorld?'world':'tasks'):'signup')} disabled={loading}>{loading?'Loading…':'Begin your journey'}</Button><p className="quiet">Your world will be waiting when you return.</p>{error&&<p className="error" role="alert">{error}</p>}</section><section className="steps" id="how-it-works" aria-label="How Fishwhere works">{[['account','01','Create account','A username. A fresh start.'],['tasks','02','Add tasks','Make room for what matters.'],['world','03','Choose a world','Find your place to begin.']].map(([icon,n,title,desc])=><div className="step glass" key={n}><img src={`/assets/${icon}.svg`} width="28" height="28" alt=""/><div><div className="step-heading"><span>{n}</span><h2>{title}</h2></div><p>{desc}</p></div></div>)}</section><footer><a href="/?screen=printable" onClick={event => { event.preventDefault(); go('printable'); }}>Printable</a><span>A fish. Five worlds. One journey to freedom.</span></footer></main>;
 if (screen === 'printable' || (screen === 'worlds' && user)) {
   const printable = screen === 'printable';
   return (
     <main className={template ? 'world-page print-mode' : 'world-page'}>
       <header className="topbar">
         <Brand />
         <nav className="journey-nav">
           {!printable && printableButton}
           <Button className="outline" onClick={() => template ? setTemplate(null) : go(user ? 'tasks' : 'home')}>
             <ArrowLeft size={16} aria-hidden="true" /> {template ? 'All templates' : user ? 'Back to tasks' : 'Back home'}
           </Button>
         </nav>
       </header>
       {error && <p className="error todo-session-error" role="alert">{error}</p>}
       {template ? <PrintableTemplate world={template} tasks={tasks} /> : (
         <WorldGallery printable={printable} selected={user?.worldId} busy={busy}
           onChoose={printable ? world => { setTemplate(world); window.scrollTo(0, 0); } : chooseWorld} />
       )}
     </main>
   );
 }
 if (screen === 'world' && activeWorld) {
   const worldNavigation = (
     <>
       <Button className="outline" onClick={() => go('tasks')}><ArrowLeft size={16} aria-hidden="true" /> Back to tasks</Button>
       {printableButton}
       <Button className="outline" onClick={() => go(tasks.length ? 'worlds' : 'tasks')}>Change world</Button>
       <Button className="outline" onClick={logout} disabled={busy}>Log out</Button>
     </>
   );
   const worldProps = {tasks, mutateTasks, brand: <Brand />, navigation: worldNavigation, error, onExit: () => go('tasks')};
   if (activeWorld.id === 'cyberpunk-city') {
     return <ReactorAlley {...worldProps} />;
   }
   if (activeWorld.id === 'abyss') {
     return <Abyss {...worldProps} />;
   }
   if (activeWorld.id === 'dreamcore') {
     return <Dreamcore {...worldProps} />;
   }
   if (activeWorld.id === 'zen-garden') {
     return <ZenGarden {...worldProps} />;
   }
   return <DarkAcademia {...worldProps} />;
 }
 if (screen === 'tasks' && user) {
   return (
     <main className="tasks-page">
       <header className="topbar">
         <Brand />
         <nav className="journey-nav">
           {printableButton}
           <Button className="outline" onClick={logout} disabled={busy}>
             <LogOut size={16} aria-hidden="true" /> Log out
           </Button>
         </nav>
       </header>
       {error && <p className="error todo-session-error" role="alert">{error}</p>}
       {recovery && (
         <details className="todo-recovery glass">
           <summary><KeyRound size={16} aria-hidden="true" /> Save your recovery key</summary>
           <p className="small">Keep this key somewhere safe. You’ll need it if you forget your password. It’s only shown now and is replaced when you reset your password.</p>
           <code className="recovery-key">{recovery}</code>
           <button type="button" className="text-button copy" onClick={async () => {
             try {
               await navigator.clipboard.writeText(recovery);
               setCopied(true);
               setError('');
             } catch {
               setError('Copy was unavailable. Select and save the key manually.');
             }
           }}>
             {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Copy recovery key'}
           </button>
         </details>
       )}
       <TodoList tasks={tasks} previousTasks={previousTasks} username={user.username} mutate={mutateTasks}
         onContinue={() => go('worlds')} />
     </main>
   );
 }
 const isSignup=screen==='signup',isReset=screen==='reset';return <main className="auth-page"><header className="topbar"><Brand/><Button className="outline" onClick={()=>go('home')}><ArrowLeft size={16}/> Back home</Button></header><section className="auth-layout"><aside className="auth-visual"><img src="/assets/hero.webp" loading="lazy" alt="A glass doorway in a lavender world"/></aside><div className="auth-form-area"><p className="eyebrow">{isSignup?'YOUR FIRST STEP':isReset?'FIND YOUR WAY BACK':'YOUR WORLD IS WAITING'}</p><h1>{isSignup?'Begin your journey.':isReset?'Forgot password?':'Welcome back.'}</h1><p className="description">{isSignup?'Choose a name. Make this little journey yours.':isReset?'Use your username and saved recovery key to set a new password.':'A little progress is waiting on the other side.'}</p><form onSubmit={submit} key={screen}><label className="field"><span>Username</span><input name="username" value={username} onChange={event => {
   setUsername(event.target.value);
   if (usernameTaken) {
     setUsernameTaken(false);
     setError('');
   }
 }} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" placeholder="Your username"/><small>3–24 letters, numbers or underscores.</small></label>{isReset&&<label className="field"><span>Recovery key</span><input name="recoveryKey" autoComplete="off" spellCheck={false} required maxLength={64} placeholder="Your saved recovery key"/></label>}<Password label={isReset?'New password':'Password'} signup={isSignup||isReset}/>{isSignup&&<Password label="Confirm password" name="confirmPassword" signup/>}{!isSignup&&!isReset&&<button type="button" className="text-button forgot" onClick={()=>go('reset')}>Forgot password?</button>}{isSignup&&<p className="small recovery-info"><KeyRound size={15}/> Your recovery key will be available on your to-do page.</p>}{error && (
   <div className="error">
     <p role="alert">{error}</p>
     {usernameTaken && <button type="button" className="text-button" onClick={() => go('login')}>Log in with this username</button>}
   </div>
 )}{primary(isSignup?'Create account':isReset?'Reset password':'Log in')}</form><p className="switch">{isSignup?'Already have an account?':isReset?'Remember your password?':'New to Fishwhere?'} <button className="text-button" onClick={()=>go(isSignup||isReset?'login':'signup')}>{isSignup||isReset?'Log in':'Create account'}</button></p>{isReset&&<p className="small">Without your recovery key, we cannot reset a username-only account.</p>}</div></section></main>;
}
