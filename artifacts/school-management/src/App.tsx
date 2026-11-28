import { type ReactNode, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import {
  getGetSchoolAdminSessionQueryKey,
  getGetSuperAdminSessionQueryKey,
  getListSchoolsQueryKey,
  getLookupSchoolQueryKey,
  useCreateSchool,
  useGetSchoolAdminSession,
  useGetSuperAdminSession,
  useListSchools,
  useLoginSchoolAdmin,
  useLoginSuperAdmin,
  useLogoutSession,
  useLookupSchool,
  useUpdateSchoolStatus,
} from '@workspace/api-client-react';
import type { SchoolInput, SchoolSummary } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import {
  ArrowRight, BookOpen, Building2, Check, ChevronRight, Clipboard,
  GraduationCap, KeyRound, LoaderCircle, LogOut, MapPin, Phone, Plus, ShieldCheck,
  Upload, Users, X,
} from 'lucide-react';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:ring-4 focus:ring-sky-100';
const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[.11em] text-slate-500';
const buttonPrimary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-sky-800 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-55';
const buttonSoft = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 disabled:opacity-50';
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';

function Wordmark({ inverse = false }: { inverse?: boolean }) {
  return <div className="flex items-center gap-3">
    <div className={`grid h-11 w-11 place-items-center rounded-2xl ${inverse ? 'bg-white/10 text-white' : 'bg-sky-800 text-white'}`}>
      <GraduationCap size={23} strokeWidth={1.8} />
    </div>
    <div>
      <div className={`font-serif text-[17px] font-extrabold tracking-tight ${inverse ? 'text-white' : 'text-slate-900'}`}>Siksha<span className={inverse ? 'text-sky-300' : 'text-sky-700'}>Setu</span></div>
      <div className={`text-[10px] font-bold uppercase tracking-[.18em] ${inverse ? 'text-slate-300' : 'text-slate-500'}`}>School workspace</div>
    </div>
  </div>;
}

function SchoolMark({ logo, name, size = 'large' }: { logo?: string | null; name?: string; size?: 'large' | 'small' }) {
  const dimension = size === 'large' ? 'h-[72px] w-[72px]' : 'h-12 w-12';
  if (logo) return <img src={logo} alt={`${name || 'School'} logo`} className={`${dimension} rounded-2xl border border-slate-200 bg-white object-contain p-1.5`} />;
  return <div className={`${dimension} grid place-items-center rounded-2xl bg-sky-100 text-sky-800`}>
    <Building2 size={size === 'large' ? 29 : 22} />
  </div>;
}

function InlineNotice({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'success' }) {
  const styles = tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : tone === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-sky-200 bg-sky-50 text-sky-900';
  return <div role="status" data-testid="status-notice" className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}>{children}</div>;
}

function LoginPage() {
  const [location, setLocation] = useLocation();
  const initialCode = useMemo(() => new URLSearchParams(window.location.search).get('school') || '', []);
  const [schoolCode, setSchoolCode] = useState(initialCode.toUpperCase());
  const [submittedCode, setSubmittedCode] = useState(initialCode.toUpperCase());
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [formError, setFormError] = useState('');
  const client = useQueryClient();
  const lookupParams = { code: submittedCode };
  const identity = useLookupSchool(lookupParams, {
    query: { enabled: submittedCode.length >= 2, queryKey: getLookupSchoolQueryKey(lookupParams), retry: false },
  });
  const login = useLoginSchoolAdmin();
  const school = identity.data;
  const queryError = identity.error ? errorText(identity.error) : '';

  function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = schoolCode.trim().toUpperCase();
    if (normalized.length < 2 || !/^[A-Z0-9]+$/.test(normalized)) {
      setFormError('Enter a valid school code using letters and numbers.');
      return;
    }
    setFormError('');
    setSchoolCode(normalized);
    setSubmittedCode(normalized);
    setLocation(`/?school=${encodeURIComponent(normalized)}`);
  }

  function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');
    if (!school) {
      setFormError('Find your school before signing in.');
      return;
    }
    if (!/^\d{10}$/.test(phone)) {
      setFormError('Enter a 10-digit mobile number.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setFormError('Your PIN must be exactly 4 digits.');
      return;
    }
    login.mutate({ data: { schoolCode: school.schoolCode, phone, pin } }, {
      onSuccess: async () => {
        await client.invalidateQueries({ queryKey: getGetSchoolAdminSessionQueryKey() });
        setLocation('/admin');
      },
      onError: (error) => setFormError(errorText(error)),
    });
  }

  const loadingIdentity = identity.isLoading && !!submittedCode;
  return <main className="school-mesh min-h-[100dvh] px-4 py-7 sm:px-8 sm:py-10">
    <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between">
      <Wordmark />
      <div className="hidden items-center gap-2 text-xs font-semibold text-slate-500 sm:flex"><ShieldCheck size={16} className="text-sky-700" /> Secure school access</div>
    </div>
    <div className="mx-auto grid max-w-[1120px] items-center gap-12 pb-8 pt-10 md:min-h-[calc(100dvh-100px)] md:grid-cols-[1fr_460px] md:gap-16 md:pt-0">
      <section className="fade-up hidden md:block">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/75 px-3.5 py-2 text-xs font-bold text-sky-900">
          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Built for schools across Nepal
        </div>
        <h1 className="max-w-[540px] font-serif text-[clamp(42px,5vw,64px)] font-extrabold leading-[1.06] tracking-[-.045em] text-slate-900">A better day<br />at <span className="text-sky-800">school</span> starts here.</h1>
        <p className="mt-6 max-w-[435px] text-[16px] leading-7 text-slate-600">Your school's own secure space for the people who keep learning moving forward.</p>
        <div className="mt-12 grid max-w-[520px] grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white bg-white/75 p-4"><div className="mb-2 flex items-center gap-2 text-sky-800"><BookOpen size={18} /><span className="text-xs font-bold uppercase tracking-wider">One workspace</span></div><p className="text-sm leading-5 text-slate-600">A trusted home for your school team.</p></div>
          <div className="rounded-2xl border border-white bg-white/75 p-4"><div className="mb-2 flex items-center gap-2 text-sky-800"><ShieldCheck size={18} /><span className="text-xs font-bold uppercase tracking-wider">School branded</span></div><p className="text-sm leading-5 text-slate-600">Your identity, your school's access.</p></div>
        </div>
        <div className="mt-10 flex items-center gap-2 text-xs font-medium text-slate-500"><MapPin size={14} /> Made for the rhythm of Nepali schools</div>
      </section>
      <section className="login-panel fade-up rounded-[26px] border border-white bg-white p-6 sm:p-9">
        {!school && <div className="mb-6">
          <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-sky-100 text-sky-800"><KeyRound size={21} /></div>
          <h2 className="font-serif text-[26px] font-extrabold tracking-tight text-slate-900">Welcome back</h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">Enter your school's access code to continue.</p>
        </div>}
        {school && <div className="mb-7 flex items-center gap-4 border-b border-slate-100 pb-6">
          <SchoolMark logo={school.logoBase64} name={school.schoolName} />
          <div className="min-w-0">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-[.15em] text-sky-800">School admin sign in</div>
            <h2 data-testid="text-school-name" className="truncate font-serif text-xl font-extrabold leading-6 text-slate-900">{school.schoolName}</h2>
            <p className="mt-1 truncate text-xs text-slate-500">{school.address}</p>
          </div>
        </div>}

        <form onSubmit={lookup} className="space-y-2.5">
          <label htmlFor="school-code" className={labelClass}>School code</label>
          <div className="flex gap-2">
            <input id="school-code" data-testid="input-school-code" value={schoolCode} onChange={(event) => setSchoolCode(event.target.value.toUpperCase())} placeholder="e.g. HIMALAYA01" className={fieldClass} autoComplete="organization" />
            <button type="submit" data-testid="button-find-school" className={buttonSoft} aria-label="Find school">
              {loadingIdentity ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}
            </button>
          </div>
          {loadingIdentity && <p className="text-xs text-slate-500">Finding your school…</p>}
          {identity.isError && submittedCode && <InlineNotice>{queryError || 'We could not find a school with that code.'}</InlineNotice>}
        </form>

        {school && <div className="mt-6">
          {!school.isActive ? <InlineNotice>
            <div className="flex gap-3"><X size={18} className="mt-0.5 shrink-0" /><div><strong className="block">Account Suspended - Contact Support</strong><span className="mt-1 block">Sign-in is temporarily unavailable while this school account is suspended.</span></div></div>
          </InlineNotice> : <form onSubmit={submitLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-phone" className={labelClass}>Administrator mobile number</label>
              <div className="relative"><Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="admin-phone" data-testid="input-admin-phone" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" autoComplete="tel" placeholder="10 digit mobile number" className={`${fieldClass} pl-10`} /></div>
            </div>
            <div>
              <label htmlFor="admin-pin" className={labelClass}>4-digit PIN</label>
              <input id="admin-pin" data-testid="input-admin-pin" type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="current-password" placeholder="Enter your PIN" className={fieldClass} />
            </div>
            {formError && <InlineNotice>{formError}</InlineNotice>}
            <button type="submit" data-testid="button-school-login" disabled={login.isPending} className={`${buttonPrimary} mt-1 w-full`}>
              {login.isPending ? <LoaderCircle size={17} className="animate-spin" /> : null}
              {login.isPending ? 'Signing in…' : 'Sign in to workspace'}
              {!login.isPending && <ChevronRight size={17} />}
            </button>
          </form>}
        </div>}
        {!school && formError && <div className="mt-4"><InlineNotice>{formError}</InlineNotice></div>}
        <div className="mt-7 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">Need access? Contact your school's system administrator.</div>
      </section>
    </div>
    <footer className="mx-auto flex max-w-[1120px] justify-between border-t border-slate-200/80 pt-5 text-[11px] text-slate-500"><span>© SikshaSetu · Nepal</span><span>Academic year {school?.academicYear || '2083 B.S.'}</span></footer>
    <span className="sr-only">{location}</span>
  </main>;
}

function SuperAdminPage() {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const session = useGetSuperAdminSession({
    query: {
      queryKey: getGetSuperAdminSessionQueryKey(),
      retry: false,
    },
  });
  const authenticated = Boolean(session.data?.authenticated);
  const schools = useListSchools({ query: { enabled: authenticated, queryKey: getListSchoolsQueryKey(), retry: false } });
  const login = useLoginSuperAdmin();
  const createSchool = useCreateSchool();
  const updateStatus = useUpdateSchoolStatus();
  const logout = useLogoutSession();
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [createError, setCreateError] = useState('');
  const [success, setSuccess] = useState('');
  const [statusError, setStatusError] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const [logo, setLogo] = useState<string | undefined>();
  const [logoError, setLogoError] = useState('');

  async function compressImage(file: File): Promise<string> {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    const source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('This image could not be opened.'));
        image.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error('This image could not be read.'));
      reader.readAsDataURL(file);
    });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is unavailable in this browser.');
    for (let maxDimension = 640; maxDimension >= 96; maxDimension = Math.floor(maxDimension * 0.8)) {
      const scale = Math.min(1, maxDimension / Math.max(source.width, source.height));
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      for (let quality = 0.86; quality >= 0.35; quality -= 0.1) {
        const result = canvas.toDataURL('image/jpeg', quality);
        if (result.length < 150 * 1024) return result;
      }
    }
    throw new Error('This image is too large to compress under 150 KB.');
  }

  function handleLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoError('');
    void compressImage(file).then(setLogo).catch((error: unknown) => setLogoError(errorText(error)));
  }

  function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError('');
    if (!/^\d{4}$/.test(pin)) {
      setLoginError('Enter your 4-digit super admin PIN.');
      return;
    }
    login.mutate({ data: { pin } }, {
      onSuccess: async () => {
        await client.invalidateQueries({ queryKey: getGetSuperAdminSessionQueryKey() });
        setPin('');
      },
      onError: (error) => setLoginError(errorText(error)),
    });
  }

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError('');
    setSuccess('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload: SchoolInput = {
      schoolName: String(form.get('schoolName') || '').trim(),
      schoolCode: String(form.get('schoolCode') || '').trim().toUpperCase(),
      address: String(form.get('address') || '').trim(),
      phone: String(form.get('phone') || '').trim(),
      academicYear: String(form.get('academicYear') || '').trim(),
      ...(logo ? { logoBase64: logo } : {}),
      adminPhone: String(form.get('adminPhone') || '').trim(),
      adminPin: String(form.get('adminPin') || '').trim(),
    };
    const issue = payload.schoolName.length < 2 ? 'Enter a school name.' :
      !/^[A-Z0-9]{2,20}$/.test(payload.schoolCode) ? 'School code must be 2–20 letters or numbers.' :
      payload.address.length < 2 ? 'Enter a school address.' :
      payload.phone.length < 5 ? 'Enter a school contact number.' :
      !payload.academicYear ? 'Enter the academic year.' :
      !/^\d{10}$/.test(payload.adminPhone) ? 'Admin mobile must be exactly 10 digits.' :
      !/^\d{4}$/.test(payload.adminPin) ? 'Admin PIN must be exactly 4 digits.' : '';
    if (issue) { setCreateError(issue); return; }
    createSchool.mutate({ data: payload }, {
      onSuccess: async (result) => {
        await client.invalidateQueries({ queryKey: getListSchoolsQueryKey() });
        setSuccess(`${result.schoolName} has been added.`);
        setLogo(undefined);
        formElement.reset();
      },
      onError: (error) => setCreateError(errorText(error)),
    });
  }

  function toggleSchool(school: SchoolSummary) {
    setStatusError('');
    updateStatus.mutate({ id: school.id, data: { isActive: !school.isActive } }, {
      onSuccess: async () => { await client.invalidateQueries({ queryKey: getListSchoolsQueryKey() }); },
      onError: (error) => setStatusError(errorText(error)),
    });
  }

  async function copyLink(school: SchoolSummary) {
    const url = `${window.location.origin}/?school=${encodeURIComponent(school.schoolCode)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(school.id);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      setCreateError('Copy is unavailable. Select the school login URL from your browser address bar.');
    }
  }

  function signOut() {
    logout.mutate(undefined, { onSuccess: async () => {
      await client.invalidateQueries({ queryKey: getGetSuperAdminSessionQueryKey() });
      await client.invalidateQueries({ queryKey: getListSchoolsQueryKey() });
      setLocation('/superadmin');
    }, onError: (error) => setLoginError(errorText(error)) });
  }

  if (session.isLoading) return <PageLoading label="Checking super admin access" />;
  const unauthenticated = session.error?.status === 401;
  if (session.isError && !session.data && !unauthenticated) return <PageError message={errorText(session.error)} onRetry={() => void session.refetch()} />;
  if (!authenticated) return <main className="school-mesh flex min-h-[100dvh] items-center justify-center px-4 py-10">
    <div className="login-panel fade-up w-full max-w-[440px] rounded-[26px] border border-white bg-white p-7 sm:p-10">
      <Wordmark />
      <div className="mb-6 mt-9 grid h-12 w-12 place-items-center rounded-2xl bg-sky-100 text-sky-800"><ShieldCheck size={22} /></div>
      <div className="text-[10px] font-bold uppercase tracking-[.16em] text-sky-800">Platform access</div>
      <h1 className="mt-2 font-serif text-[28px] font-extrabold tracking-tight text-slate-900">Super admin</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Sign in to onboard schools and manage account access.</p>
      <form onSubmit={handleLogin} className="mt-7 space-y-4">
        <div><label htmlFor="super-pin" className={labelClass}>4-digit PIN</label><input id="super-pin" data-testid="input-superadmin-pin" type="password" inputMode="numeric" autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Enter super admin PIN" className={fieldClass} /></div>
        {loginError && <InlineNotice>{loginError}</InlineNotice>}
        <button data-testid="button-superadmin-login" disabled={login.isPending} className={`${buttonPrimary} w-full`} type="submit">{login.isPending && <LoaderCircle size={16} className="animate-spin" />}Sign in securely</button>
      </form>
      <a href="/" className="mt-6 block text-center text-xs font-semibold text-sky-800 hover:underline">Return to school sign in</a>
    </div>
  </main>;

  return <main className="min-h-[100dvh] bg-[#f4f8fc]">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1360px] items-center justify-between px-5 py-4 sm:px-8">
        <Wordmark />
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-full bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900 sm:flex"><ShieldCheck size={15} /> Platform control</span>
          <button data-testid="button-superadmin-logout" onClick={signOut} disabled={logout.isPending} className={buttonSoft}><LogOut size={16} /> <span className="hidden sm:inline">Sign out</span></button>
        </div>
      </div>
    </header>
    <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 sm:py-10">
      <div className="fade-up mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><div className="mb-2 text-[11px] font-extrabold uppercase tracking-[.16em] text-sky-800">School network</div><h1 className="font-serif text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[38px]">Manage your schools</h1><p className="mt-2 text-sm text-slate-500">Onboard a school and keep every account in good standing.</p></div>
        <div className="flex gap-3">
          <Metric label="Schools" value={schools.data?.length ?? (schools.isLoading ? '—' : 0)} />
          <Metric label="Active" value={schools.data?.filter((item) => item.isActive).length ?? (schools.isLoading ? '—' : 0)} />
        </div>
      </div>
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_390px]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
            <div><h2 className="font-serif text-lg font-extrabold text-slate-900">Schools</h2><p className="mt-0.5 text-xs text-slate-500">Manage access and share each school's login link.</p></div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-800"><Users size={19} /></div>
          </div>
          {statusError && <div className="px-5 pt-4 sm:px-6"><InlineNotice>{statusError}</InlineNotice></div>}
          {schools.isLoading ? <div className="space-y-3 p-5" aria-label="Loading schools">{[0, 1, 2].map((n) => <div key={n} className="h-[82px] animate-pulse rounded-xl bg-slate-100" />)}</div> :
            schools.isError ? <div className="p-6"><InlineNotice>{errorText(schools.error)}</InlineNotice><button onClick={() => void schools.refetch()} className={`${buttonSoft} mt-4`}>Try again</button></div> :
            !schools.data?.length ? <div className="px-6 py-14 text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-sky-50 text-sky-800"><Building2 size={24} /></div>
              <h3 className="font-serif text-lg font-extrabold text-slate-900">No schools yet</h3><p className="mx-auto mt-2 max-w-[290px] text-sm leading-6 text-slate-500">Add your first school using the onboarding form. It will appear here once created.</p>
            </div> : <div className="divide-y divide-slate-100">
              {schools.data.map((school) => <SchoolRow key={school.id} school={school} pending={updateStatus.isPending && updateStatus.variables?.id === school.id} copied={copied === school.id} onCopy={() => void copyLink(school)} onToggle={() => toggleSchool(school)} />)}
            </div>}
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-800 text-white"><Plus size={20} /></div><div><h2 className="font-serif text-lg font-extrabold text-slate-900">Add a school</h2><p className="text-xs text-slate-500">Create school access and admin credentials.</p></div></div>
          </div>
          <form onSubmit={handleCreate} className="space-y-4 p-5" noValidate>
            <div><label htmlFor="schoolName" className={labelClass}>School name</label><input id="schoolName" name="schoolName" data-testid="input-create-school-name" required minLength={2} maxLength={160} placeholder="e.g. Shree Janajyoti Secondary School" className={fieldClass} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label htmlFor="schoolCode" className={labelClass}>School code</label><input id="schoolCode" name="schoolCode" data-testid="input-create-school-code" required minLength={2} maxLength={20} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); }} placeholder="JANJYOTI" className={fieldClass} /></div>
              <div><label htmlFor="academicYear" className={labelClass}>Academic year</label><input id="academicYear" name="academicYear" data-testid="input-academic-year" defaultValue="2083 B.S." maxLength={32} required className={fieldClass} /></div>
            </div>
            <div><label htmlFor="address" className={labelClass}>Address</label><input id="address" name="address" data-testid="input-school-address" required maxLength={240} placeholder="Municipality, district" className={fieldClass} /></div>
            <div><label htmlFor="phone" className={labelClass}>School contact number</label><input id="phone" name="phone" data-testid="input-school-phone" required maxLength={30} inputMode="tel" placeholder="01-5550123" className={fieldClass} /></div>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3.5">
              <label htmlFor="school-logo" className="flex cursor-pointer items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-sky-800">{logo ? <img src={logo} alt="Logo preview" className="h-full w-full object-contain" /> : <Upload size={18} />}</div>
                <div className="min-w-0 flex-1"><div className="text-sm font-bold text-slate-800">School logo <span className="font-normal text-slate-400">· optional</span></div><div className="mt-0.5 truncate text-xs text-slate-500">{logo ? 'Logo ready to upload' : 'Choose an image · compressed under 150 KB'}</div></div>
                {logo && <button type="button" aria-label="Remove logo" onClick={(event) => { event.preventDefault(); setLogo(undefined); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-white"><X size={16} /></button>}
              </label>
              <input id="school-logo" data-testid="input-school-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} className="sr-only" />
              {logoError && <p className="mt-2 text-xs text-rose-700">{logoError}</p>}
            </div>
            <div className="border-t border-slate-100 pt-4">
              <div className="mb-3 text-[10px] font-extrabold uppercase tracking-[.14em] text-slate-500">Initial school admin credentials</div>
              <div className="space-y-3">
                <div><label htmlFor="adminPhone" className={labelClass}>Admin mobile · 10 digits</label><input id="adminPhone" name="adminPhone" data-testid="input-create-admin-phone" required inputMode="numeric" maxLength={10} onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '').slice(0, 10); }} placeholder="98XXXXXXXX" className={fieldClass} /></div>
                <div><label htmlFor="adminPin" className={labelClass}>Admin PIN · 4 digits</label><input id="adminPin" name="adminPin" data-testid="input-create-admin-pin" type="password" inputMode="numeric" maxLength={4} required onChange={(event) => { event.currentTarget.value = event.currentTarget.value.replace(/\D/g, '').slice(0, 4); }} placeholder="Set a 4-digit PIN" className={fieldClass} /></div>
              </div>
            </div>
            {createError && <InlineNotice>{createError}</InlineNotice>}
            {success && <InlineNotice tone="success"><span className="flex items-center gap-2"><Check size={16} />{success}</span></InlineNotice>}
            <button type="submit" data-testid="button-create-school" disabled={createSchool.isPending || !!logoError} className={`${buttonPrimary} w-full`}>
              {createSchool.isPending && <LoaderCircle size={16} className="animate-spin" />}{createSchool.isPending ? 'Creating school…' : 'Create school'} {!createSchool.isPending && <ArrowRight size={16} />}
            </button>
          </form>
        </section>
      </div>
      <div className="mt-8 flex items-start gap-3 rounded-xl border border-sky-100 bg-sky-50/70 p-4 text-xs leading-5 text-sky-950"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-sky-800" /><p>School account changes take effect immediately. Suspended schools cannot sign in until reactivated.</p></div>
    </div>
  </main>;
}

function Metric({ label, value }: { label: string; value: ReactNode }) {
  return <div className="min-w-[86px] rounded-xl border border-slate-200 bg-white px-4 py-2.5"><div className="text-lg font-extrabold leading-5 text-slate-900">{value}</div><div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</div></div>;
}

function SchoolRow({ school, pending, copied, onCopy, onToggle }: { school: SchoolSummary; pending: boolean; copied: boolean; onCopy: () => void; onToggle: () => void }) {
  return <article data-testid={`row-school-${school.id}`} className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:px-6">
    <SchoolMark logo={school.logoBase64} name={school.schoolName} size="small" />
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2"><h3 data-testid={`text-school-name-${school.id}`} className="font-bold text-slate-900">{school.schoolName}</h3><span data-testid={`status-school-${school.id}`} className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${school.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>{school.isActive ? 'Active' : 'Suspended'}</span></div>
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500"><span className="font-mono font-bold tracking-wide text-sky-900">{school.schoolCode}</span><span>{school.address}</span><span>{school.phone}</span></div>
    </div>
    <div className="flex items-center gap-2">
      <button type="button" data-testid={`button-copy-link-${school.id}`} onClick={onCopy} className={`${buttonSoft} px-3`} title="Copy school login link">{copied ? <Check size={15} className="text-emerald-700" /> : <Clipboard size={15} />}<span className="text-xs">{copied ? 'Copied' : 'Login link'}</span></button>
      <button type="button" data-testid={`button-toggle-school-${school.id}`} onClick={onToggle} disabled={pending} className={`${school.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'} inline-flex min-w-[90px] items-center justify-center gap-1.5 rounded-xl border bg-white px-3 py-2.5 text-xs font-bold transition disabled:opacity-50`}>
        {pending ? <LoaderCircle size={14} className="animate-spin" /> : null}{school.isActive ? 'Suspend' : 'Activate'}
      </button>
    </div>
  </article>;
}

function PageLoading({ label }: { label: string }) {
  return <main className="school-mesh flex min-h-[100dvh] items-center justify-center px-5"><div className="login-panel w-full max-w-sm rounded-2xl border border-white bg-white p-6">
    <div className="mb-5 h-11 w-11 animate-pulse rounded-2xl bg-sky-100" /><div className="h-5 w-48 animate-pulse rounded bg-slate-100" /><div className="mt-3 h-3 w-64 animate-pulse rounded bg-slate-100" /><p className="mt-5 text-xs text-slate-500">{label}…</p>
  </div></main>;
}

function PageError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <main className="school-mesh flex min-h-[100dvh] items-center justify-center px-5"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7">
    <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-rose-50 text-rose-700"><X size={20} /></div><h1 className="font-serif text-xl font-extrabold text-slate-900">Could not check access</h1><p className="mt-2 text-sm text-slate-600">{message}</p><button onClick={onRetry} className={`${buttonPrimary} mt-5`}>Try again</button>
  </div></main>;
}

function AdminPage() {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const session = useGetSchoolAdminSession({ query: { retry: false, queryKey: getGetSchoolAdminSessionQueryKey() } });
  const logout = useLogoutSession();
  const [logoutError, setLogoutError] = useState('');
  const accountSuspended = session.error?.status === 403;
  if (session.isLoading) return <PageLoading label="Opening your school workspace" />;
  if (session.isError || !session.data) return <div className="school-mesh flex min-h-[100dvh] items-center justify-center px-5"><div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7">
    <div className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-sky-100 text-sky-800"><KeyRound size={20} /></div><h1 className="font-serif text-xl font-extrabold text-slate-900">{accountSuspended ? 'Account Suspended - Contact Support' : 'Sign in to continue'}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{session.error ? (accountSuspended ? 'This school account cannot sign in until it is reactivated.' : 'Your school admin session is no longer active.') : 'A school administrator session is required to open this workspace.'}</p><button onClick={() => setLocation('/')} className={`${buttonPrimary} mt-5`}>Go to school sign in <ArrowRight size={16} /></button>
  </div></div>;
  const school = session.data;
  function signOut() {
    logout.mutate(undefined, { onSuccess: async () => {
      await client.invalidateQueries({ queryKey: getGetSchoolAdminSessionQueryKey() });
      setLocation(`/?school=${encodeURIComponent(school.schoolCode)}`);
    }, onError: (error) => setLogoutError(errorText(error)) });
  }
  return <main className="min-h-[100dvh] bg-[#f4f8fc]">
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3"><SchoolMark logo={school.logoBase64} name={school.schoolName} size="small" /><div className="min-w-0"><div data-testid="text-school-name" className="truncate font-serif text-base font-extrabold text-slate-900">{school.schoolName}</div><div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500"><MapPin size={12} />{school.address}</div></div></div>
        <button data-testid="button-admin-logout" onClick={() => { setLogoutError(''); signOut(); }} disabled={logout.isPending} className={buttonSoft}><LogOut size={16} />{logout.isPending ? 'Signing out…' : 'Logout'}</button>
      </div>
    </header>
    <div className="mx-auto max-w-[1200px] px-5 py-10 sm:px-8 sm:py-14">
      {logoutError && <div className="mb-5"><InlineNotice>{logoutError}</InlineNotice></div>}
      {!school.isActive && <div className="mb-6"><InlineNotice><strong>This school account is suspended.</strong> Please contact the platform administrator for assistance.</InlineNotice></div>}
      <div className="fade-up overflow-hidden rounded-[28px] border border-slate-200 bg-white">
        <div className="grid md:grid-cols-[1.1fr_.9fr]">
          <div className="p-7 sm:p-11">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full bg-sky-50 px-3 py-2 text-xs font-bold text-sky-900"><span className={`h-2 w-2 rounded-full ${school.isActive ? 'bg-emerald-500' : 'bg-rose-500'}`} />{school.isActive ? 'School workspace' : 'Account suspended'}</div>
            <h1 className="max-w-[520px] font-serif text-4xl font-extrabold leading-[1.08] tracking-[-.04em] text-slate-900 sm:text-[52px]">Good to have you here.</h1>
            <p className="mt-5 max-w-[430px] text-[15px] leading-7 text-slate-600">Welcome to the {school.schoolName} admin workspace. Your school's account is set up for academic year <strong className="text-slate-800">{school.academicYear}</strong>.</p>
            <div className="mt-9 flex flex-wrap gap-3"><div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">School code</div><div data-testid="text-school-code" className="mt-1 font-mono text-sm font-bold tracking-wider text-sky-900">{school.schoolCode}</div></div><div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"><div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Academic year</div><div className="mt-1 text-sm font-bold text-slate-800">{school.academicYear}</div></div></div>
          </div>
          <div className="relative flex min-h-[270px] items-center justify-center overflow-hidden bg-[#eaf4fa] p-8">
            <div className="absolute -right-12 -top-14 h-64 w-64 rounded-full border border-sky-200/70" /><div className="absolute -right-2 -top-4 h-44 w-44 rounded-full border border-sky-200/70" />
            <div className="relative text-center"><SchoolMark logo={school.logoBase64} name={school.schoolName} /><p className="mt-4 max-w-[250px] font-serif text-xl font-extrabold text-slate-900">{school.schoolName}</p><p className="mt-1 text-xs font-semibold uppercase tracking-[.15em] text-sky-800">Your school, your space</p></div>
          </div>
        </div>
      </div>
      <div className="mt-6 flex items-center gap-3 rounded-xl border border-sky-100 bg-sky-50/70 p-4 text-sm text-sky-950"><ShieldCheck size={18} className="shrink-0 text-sky-800" /><p>You're signed in to a secure, school-branded workspace.</p></div>
    </div>
    <footer className="mx-auto max-w-[1200px] px-5 pb-6 text-xs text-slate-500 sm:px-8">SikshaSetu · Secure access for {school.schoolName}</footer>
  </main>;
}

function Router() {
  return <RoutedErrorBoundary><Switch>
    <Route path="/" component={LoginPage} />
    <Route path="/superadmin" component={SuperAdminPage} />
    <Route path="/admin" component={AdminPage} />
    <Route component={NotFound} />
  </Switch></RoutedErrorBoundary>;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Router />
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>;
}

export default App;
