'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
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
  setBaseUrl,
} from '@workspace/api-client-react';
import type { SchoolInput, SchoolSummary } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Form } from '@/components/ui/form';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowRight, BookOpen, Building2, Check, ChevronRight, Clipboard,
  GraduationCap, KeyRound, LoaderCircle, LogOut, MapPin, Phone, Plus, ShieldCheck,
  Upload, Users, X,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { previewStore, classes, type Role, type Session, type Student, type Teacher, type School } from '@/lib/preview-store';
import { useForm, useFormContext } from 'react-hook-form';

const queryClient = new QueryClient();
setBaseUrl(process.env.NEXT_PUBLIC_API_BASE_URL || null);

function useLocation() {
  const router = useRouter();
  const pathname = usePathname();
  return [pathname, (href: string) => router.push(href)] as const;
}

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:ring-4 focus:ring-sky-100';
const labelClass = 'mb-1.5 block text-[11px] font-bold uppercase tracking-[.11em] text-slate-500';
const buttonPrimary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-sky-800 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-55';
const buttonSoft = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 disabled:opacity-50';
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Something went wrong. Please try again.';
type RecordFormValues = {
  fullName: string;
  phone: string;
  assignedClass: string;
  pin: string;
  className: string;
  section: string;
  rollNo: string;
  gender: string;
  guardianName: string;
  guardianPhone: string;
  parentPin: string;
  monthlyFee: string;
  schoolName: string;
  address: string;
};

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

async function compressLogoFile(file: File): Promise<string> {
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

function InlineNotice({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' | 'success' }) {
  const styles = tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : tone === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-sky-200 bg-sky-50 text-sky-900';
  return <div role="status" data-testid="status-notice" className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${styles}`}>{children}</div>;
}

export function LoginPage() {
  const [, setLocation] = useLocation();
  const searchParams = useSearchParams();
  const initialCode = useMemo(() => (searchParams.get('school') || 'HIMALAYA01').toUpperCase(), [searchParams]);
  const [schoolCode, setSchoolCode] = useState(initialCode.toUpperCase());
  const [submittedCode, setSubmittedCode] = useState(initialCode.toUpperCase());
  const [role, setRole] = useState<Role>('admin');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [formError, setFormError] = useState('');
  const [localSchool, setLocalSchool] = useState<School | null>(() => previewStore.school(initialCode.toUpperCase()));
  const client = useQueryClient();
  const lookupParams = { code: submittedCode };
  const identity = useLookupSchool(lookupParams, {
    query: { enabled: submittedCode.length >= 2, queryKey: getLookupSchoolQueryKey(lookupParams), retry: false },
  });
  const login = useLoginSchoolAdmin();
  const school = localSchool?.localOverrides ? localSchool : identity.data || localSchool;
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
    setLocalSchool(previewStore.school(normalized));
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
    const local = previewStore.login(role, phone, pin, school.schoolCode);
    if (local) {
      setLocation(role === 'admin' ? '/admin' : `/${role}`);
      return;
    }
    if (role === 'admin' && identity.data) {
      login.mutate({ data: { schoolCode: school.schoolCode, phone, pin } }, {
        onSuccess: async () => {
          previewStore.ensureSchool({
            schoolCode: school.schoolCode,
            schoolName: school.schoolName,
            address: school.address,
            phone: localSchool?.phone || '',
            logoBase64: school.logoBase64 || '',
            academicYear: school.academicYear,
            isActive: school.isActive,
          });
          previewStore.establish({ role: 'admin', phone, displayName: 'School Administrator', schoolCode: school.schoolCode, authSource: 'api' });
          await client.invalidateQueries({ queryKey: getGetSchoolAdminSessionQueryKey() });
          setLocation('/admin');
        },
        onError: (error) => setFormError(errorText(error)),
      });
      return;
    }
    setFormError('Those preview credentials do not match. Use a demo account shown below.');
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
            <div className="mb-1 text-[10px] font-bold uppercase tracking-[.15em] text-sky-800">School workspace</div>
            <h2 data-testid="text-school-name" className="truncate font-serif text-xl font-extrabold leading-6 text-slate-900">{school.schoolName}</h2>
            <p className="mt-1 truncate text-xs text-slate-500">{school.address}</p>
          </div>
        </div>}

        <form onSubmit={lookup} className={`space-y-2.5 ${school ? 'mb-5' : ''}`}>
          <label htmlFor="school-code" className={labelClass}>School code</label>
          <div className="flex gap-2">
            <input id="school-code" data-testid="input-school-code" value={schoolCode} onChange={(event) => setSchoolCode(event.target.value.toUpperCase())} placeholder="e.g. HIMALAYA01" className={fieldClass} autoComplete="organization" />
            <button type="submit" data-testid="button-find-school" className={buttonSoft} aria-label="Find school">{loadingIdentity ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}</button>
          </div>
          {loadingIdentity && <p className="text-xs text-slate-500">Finding your school…</p>}
          {identity.isError && submittedCode && !localSchool && <InlineNotice>{queryError || 'We could not find a school with that code.'}</InlineNotice>}
        </form>

        {school && <div className="mt-6">
          {!school.isActive ? <InlineNotice>
            <div className="flex gap-3"><X size={18} className="mt-0.5 shrink-0" /><div><strong className="block">Account Suspended - Contact Support</strong><span className="mt-1 block">Sign-in is temporarily unavailable while this school account is suspended.</span></div></div>
          </InlineNotice> : <>
          <div role="tablist" aria-label="Sign in role" className="mb-5 grid grid-cols-3 rounded-xl bg-slate-100 p-1">
            {(['admin', 'teacher', 'parent'] as Role[]).map((item) => <button key={item} type="button" role="tab" aria-selected={role === item} data-testid={`tab-role-${item}`} onClick={() => { setRole(item); setFormError(''); }} className={`rounded-lg px-3 py-2.5 text-sm font-bold capitalize transition ${role === item ? 'bg-white text-sky-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>{item === 'admin' ? 'Admin' : item === 'teacher' ? 'Teacher' : 'Parent'}</button>)}
          </div>
          <form onSubmit={submitLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-phone" className={labelClass}>Mobile number · 10 digits</label>
              <div className="relative"><Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input id="admin-phone" data-testid="input-admin-phone" value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" autoComplete="tel" placeholder="98XXXXXXXX" className={`${fieldClass} pl-10`} /></div>
            </div>
            <div>
              <label htmlFor="admin-pin" className={labelClass}>4-digit PIN</label>
              <input id="admin-pin" data-testid="input-admin-pin" type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="current-password" placeholder="Enter your PIN" className={fieldClass} />
            </div>
            {formError && <InlineNotice>{formError}</InlineNotice>}
            <button type="submit" data-testid="button-school-login" disabled={login.isPending} className={`${buttonPrimary} mt-1 w-full`}>
              {login.isPending ? <LoaderCircle size={17} className="animate-spin" /> : null}{login.isPending ? 'Signing in…' : `Continue as ${role}`} {!login.isPending && <ChevronRight size={17} />}
            </button>
          </form>
          <div className="mt-5 rounded-xl border border-sky-100 bg-sky-50/70 p-3.5 text-xs leading-5 text-sky-950" data-testid="preview-credentials"><strong className="block text-[10px] uppercase tracking-[.12em]">Preview credentials · browser-local only</strong><span className="mt-1 block">Admin 9800000001 / 1234 · Teacher 9800000002 / 2345 · Parent 9811111111 / 1111</span><span className="mt-1 block text-sky-800">Preview data is stored in this browser; it is not secure multi-device storage.</span></div>
          </>}
        </div>}
        {!school && formError && <div className="mt-4"><InlineNotice>{formError}</InlineNotice></div>}
        <div className="mt-7 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">Need access? Contact your school's system administrator.</div>
      </section>
    </div>
    <footer className="mx-auto flex max-w-[1120px] justify-between border-t border-slate-200/80 pt-5 text-[11px] text-slate-500"><span>© SikshaSetu · Nepal</span><span>Academic year {school?.academicYear || '2083 B.S.'}</span></footer>
  </main>;
}

export function SuperAdminPage() {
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

export function AdminPage() {
  const [, setLocation] = useLocation();
  const client = useQueryClient();
  const localSession = previewStore.session();
  const sessionQuery = useGetSchoolAdminSession({
    query: { enabled: !localSession, retry: false, queryKey: getGetSchoolAdminSessionQueryKey() },
  });
  const apiSession = localSession ? undefined : sessionQuery.data;
  const apiSchool: School | undefined = apiSession ? {
    schoolCode: apiSession.schoolCode,
    schoolName: apiSession.schoolName,
    address: apiSession.address,
    phone: '',
    logoBase64: apiSession.logoBase64 || '',
    academicYear: apiSession.academicYear,
    isActive: apiSession.isActive,
  } : undefined;
  const session: Session | null = localSession || (apiSession ? {
    role: 'admin',
    phone: '',
    displayName: 'School administrator',
    schoolCode: apiSession.schoolCode,
    authSource: 'api',
  } : null);
  const schoolCode = session?.schoolCode || apiSession?.schoolCode || 'HIMALAYA01';
  const [data, setData] = useState(() => previewStore.get(schoolCode, apiSchool));
  const logout = useLogoutSession();
  const [logoutError, setLogoutError] = useState('');
  const [section, setSection] = useState<'Overview' | 'Teachers' | 'Students' | 'School Settings'>('Overview');
  const [dialog, setDialog] = useState<'teacher' | 'student' | 'settings' | null>(null);
  const [editing, setEditing] = useState<Student | Teacher | null>(null);
  const [filter, setFilter] = useState('All classes');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');
  const [settingsLogo, setSettingsLogo] = useState('');
  const [settingsLogoError, setSettingsLogoError] = useState('');
  const recordForm = useForm<RecordFormValues>({
    defaultValues: {
      fullName: '', phone: '', assignedClass: 'Nursery', pin: '',
      className: 'Nursery', section: 'A', rollNo: '', gender: 'Boy',
      guardianName: '', guardianPhone: '', parentPin: '', monthlyFee: '0',
      schoolName: '', address: '',
    },
  });
  const resetRecordForm = recordForm.reset;
  const school = data.school;
  const studentInitial = editing && 'className' in editing ? editing : null;
  const teacherInitial = editing && 'assignedClass' in editing ? editing : null;
  const boys = data.students.filter((student) => student.gender === 'Boy').length;
  const girls = data.students.filter((student) => student.gender === 'Girl').length;
  useEffect(() => {
    if (apiSchool) previewStore.ensureSchool(apiSchool);
    setData(previewStore.get(schoolCode, apiSchool));
  }, [schoolCode, apiSchool?.schoolName, apiSchool?.address, apiSchool?.logoBase64, apiSchool?.academicYear, apiSchool?.isActive]);
  useEffect(() => {
    if (!dialog) return;
    resetRecordForm({
      fullName: teacherInitial?.fullName || studentInitial?.fullName || '',
      phone: teacherInitial?.phone || (dialog === 'settings' ? data.school.phone : ''),
      assignedClass: teacherInitial?.assignedClass || 'Nursery',
      pin: teacherInitial?.pin || '',
      className: studentInitial?.className || 'Nursery',
      section: studentInitial?.section || 'A',
      rollNo: studentInitial?.rollNo || '',
      gender: studentInitial?.gender || 'Boy',
      guardianName: studentInitial?.guardianName || '',
      guardianPhone: studentInitial?.guardianPhone || '',
      parentPin: studentInitial?.parentPin || '',
      monthlyFee: String(studentInitial?.monthlyFee ?? 0),
      schoolName: dialog === 'settings' ? data.school.schoolName : '',
      address: dialog === 'settings' ? data.school.address : '',
    });
    setProblem('');
  }, [dialog, editing, data.school.schoolName, data.school.address, data.school.phone, resetRecordForm, studentInitial, teacherInitial]);
  function refresh(message = '') {
    setData(previewStore.get(schoolCode, apiSchool));
    setNotice(message);
    window.setTimeout(() => setNotice(''), 2500);
  }
  function signOut() {
    previewStore.logout();
    const destination = `/?school=${encodeURIComponent(schoolCode)}`;
    if (session?.authSource === 'api') {
      logout.mutate(undefined, {
        onSuccess: async () => {
          await client.invalidateQueries({ queryKey: getGetSchoolAdminSessionQueryKey() });
          setLocation(destination);
        },
        onError: (error) => {
          setLogoutError(errorText(error));
          setLocation(destination);
        },
      });
      return;
    }
    setLocation(destination);
  }
  if (!localSession && sessionQuery.isLoading) return <PageLoading label="Opening your school workspace" />;
  if (!session || session.role !== 'admin') return <main className="school-mesh flex min-h-[100dvh] items-center justify-center px-5"><div className="rounded-2xl border border-slate-200 bg-white p-8"><h1 className="font-serif text-2xl font-extrabold">Sign in to continue</h1><p className="mt-2 text-sm text-slate-600">A school administrator session is needed to open this workspace.</p><button onClick={() => setLocation(`/?school=${encodeURIComponent(schoolCode)}`)} className={`${buttonPrimary} mt-5`}>Go to school sign in <ArrowRight size={16} /></button></div></main>;
  function saveRecord(values: RecordFormValues) {
    setProblem('');
    const v = (key: keyof RecordFormValues) => String(values[key] ?? '').trim();
    if (dialog === 'teacher') {
      const teacher: Teacher = { id: (editing as Teacher | null)?.id || `t-${Date.now()}`, fullName: v('fullName'), phone: v('phone'), assignedClass: v('assignedClass'), pin: v('pin') };
      if (!teacher.fullName || !/^\d{10}$/.test(teacher.phone) || !/^\d{4}$/.test(teacher.pin)) { setProblem('Enter a name, 10-digit phone number and 4-digit PIN.'); return; }
      if (data.teachers.some((item) => item.phone === teacher.phone && item.id !== teacher.id)) { setProblem('A teacher already uses that phone number.'); return; }
      previewStore.saveTeacher(teacher, schoolCode);
    } else if (dialog === 'student') {
      const student: Student = { id: (editing as Student | null)?.id || `s-${Date.now()}`, fullName: v('fullName'), className: v('className'), section: v('section'), rollNo: v('rollNo'), gender: v('gender') as Student['gender'], guardianName: v('guardianName'), guardianPhone: v('guardianPhone'), parentPin: v('parentPin'), monthlyFee: Number(v('monthlyFee')) };
      if (!student.fullName || !student.section || !student.rollNo || !student.guardianName || !/^\d{10}$/.test(student.guardianPhone) || !/^\d{4}$/.test(student.parentPin) || !Number.isFinite(student.monthlyFee) || student.monthlyFee < 0) { setProblem('Check all required fields, phone number, parent PIN and a non-negative fee.'); return; }
      previewStore.saveStudent(student, schoolCode);
    } else if (dialog === 'settings') {
      const updated = { ...data.school, schoolName: v('schoolName'), address: v('address'), phone: v('phone'), logoBase64: settingsLogo || '' };
      if (!updated.schoolName || !updated.address || !updated.phone) { setProblem('School name, address and phone are required.'); return; }
      if (settingsLogoError) { setProblem(settingsLogoError); return; }
      previewStore.saveSchool(updated, schoolCode);
    }
    setDialog(null); setEditing(null); refresh('Changes saved in this browser.');
  }
  const shownStudents = data.students.filter((s) => (filter === 'All classes' || s.className === filter) && `${s.fullName} ${s.guardianPhone}`.toLowerCase().includes(search.toLowerCase()));
  return <main className="min-h-[100dvh] bg-[#f2f7fb]">
    <header className="border-b border-sky-100 bg-white">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between px-4 py-4 sm:px-8">
        <div className="flex min-w-0 items-center gap-3"><SchoolMark logo={data.school.logoBase64} name={data.school.schoolName} size="small" /><div className="min-w-0"><h1 data-testid="text-school-name" className="truncate font-serif text-base font-extrabold text-slate-900">{data.school.schoolName}</h1><p className="truncate text-xs text-slate-500">{data.school.address}</p></div></div>
        <div className="flex items-center gap-3"><span className="hidden text-right sm:block"><strong className="block text-xs text-slate-800">{session.displayName}</strong><span className="text-[10px] font-bold uppercase tracking-wider text-sky-800">Administrator</span></span><button data-testid="button-admin-logout" onClick={signOut} disabled={logout.isPending} className={buttonSoft}><LogOut size={15} /><span className="hidden sm:inline">{logout.isPending ? 'Signing out…' : 'Logout'}</span></button></div>
      </div>
    </header>
    <div className="mx-auto grid max-w-[1380px] gap-7 px-4 py-6 sm:px-8 sm:py-9 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="flex gap-2 overflow-x-auto lg:block lg:space-y-1">
        <div className="hidden px-3 pb-4 text-[10px] font-extrabold uppercase tracking-[.18em] text-slate-400 lg:block">Workspace</div>
        {(['Overview', 'Teachers', 'Students', 'School Settings'] as const).map((item) => <button key={item} data-testid={`nav-${item.toLowerCase().replaceAll(' ', '-')}`} onClick={() => setSection(item)} className={`whitespace-nowrap rounded-xl px-4 py-3 text-left text-sm font-bold transition lg:flex lg:w-full lg:items-center lg:gap-3 ${section === item ? 'bg-sky-800 text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-sky-900'}`}><span className="hidden h-1.5 w-1.5 rounded-full bg-current lg:block" />{item}</button>)}
        <div className="mt-7 hidden rounded-2xl border border-sky-100 bg-white p-4 lg:block"><div className="text-[10px] font-extrabold uppercase tracking-[.13em] text-sky-800">Preview workspace</div><p className="mt-2 text-xs leading-5 text-slate-600">Records are saved in this browser only. They are not secure multi-device storage.</p></div>
      </aside>
      <section className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><div className="mb-2 text-[10px] font-extrabold uppercase tracking-[.16em] text-sky-800">{data.school.academicYear} · School administration</div><h2 className="font-serif text-3xl font-extrabold tracking-tight text-slate-900 sm:text-[38px]">{section}</h2><p className="mt-1 text-sm text-slate-500">{section === 'Overview' ? 'A clear view of your school, at a glance.' : section === 'Teachers' ? 'Keep your teaching team and class assignments current.' : section === 'Students' ? 'Find and update your student records.' : 'Keep your school identity and contact details current.'}</p></div>
          {section === 'Students' && <button data-testid="button-add-student" onClick={() => { setEditing(null); setDialog('student'); }} className={buttonPrimary}><Plus size={16} />Add student</button>}
          {section === 'Teachers' && <button data-testid="button-add-teacher" onClick={() => { setEditing(null); setDialog('teacher'); }} className={buttonPrimary}><Plus size={16} />Add teacher</button>}
          {section === 'School Settings' && <button data-testid="button-edit-school" onClick={() => { setEditing(null); setSettingsLogo(data.school.logoBase64); setSettingsLogoError(''); setDialog('settings'); }} className={buttonPrimary}>Edit school details</button>}
        </div>
        {notice && <div className="mb-4"><InlineNotice tone="success">{notice}</InlineNotice></div>}
        {logoutError && <div className="mb-4"><InlineNotice>{logoutError}</InlineNotice></div>}
        <div className="mb-5 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-950"><strong>Browser-local preview data.</strong> {previewStore.isPersistent() ? 'Changes are stored only in this browser and are not secure multi-device records.' : 'Browser storage is unavailable; changes may not persist after this session.'}</div>
        {section === 'Overview' && <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[{label:'Total students',value:data.students.length,detail:'Current enrolment'}, {label:'Boys',value:boys,detail:`${data.students.length ? Math.round(boys / data.students.length * 100) : 0}% of students`}, {label:'Girls',value:girls,detail:`${data.students.length ? Math.round(girls / data.students.length * 100) : 0}% of students`}, {label:'Teachers',value:data.teachers.length,detail:'Teaching team'}].map((m) => <article key={m.label} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="text-xs font-bold text-slate-500">{m.label}</div><div data-testid={`metric-${m.label.toLowerCase().replace(' ','-')}`} className="mt-3 font-serif text-4xl font-extrabold tracking-tight text-slate-900">{m.value}</div><div className="mt-1 text-xs text-slate-500">{m.detail}</div></article>)}</div>
          <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]"><article className="rounded-2xl border border-slate-200 bg-white"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h3 className="font-serif text-lg font-extrabold">Recently added students</h3><p className="text-xs text-slate-500">Latest records in the register</p></div><button onClick={() => setSection('Students')} className="text-xs font-bold text-sky-800">View all</button></div>{data.students.slice(-4).reverse().map((s) => <div key={s.id} className="flex items-center justify-between border-b border-slate-50 px-5 py-3 last:border-0"><div><div className="text-sm font-bold text-slate-800">{s.fullName}</div><div className="mt-0.5 text-xs text-slate-500">{s.className} · Section {s.section}</div></div><span className="rounded-full bg-sky-50 px-2.5 py-1 text-[10px] font-bold text-sky-900">Roll {s.rollNo}</span></div>)}</article>
            <article className="rounded-2xl border border-slate-200 bg-white p-5"><div className="mb-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-900"><Building2 size={19}/></div><div><h3 className="font-serif text-lg font-extrabold">School profile</h3><p className="text-xs text-slate-500">Public-facing details</p></div></div><dl className="space-y-3 text-sm"><div><dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">School code</dt><dd className="font-mono font-bold text-sky-900">{data.school.schoolCode}</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Address</dt><dd className="text-slate-700">{data.school.address}</dd></div><div><dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Contact</dt><dd className="text-slate-700">{data.school.phone}</dd></div></dl></article></div>
        </div>}
        {section === 'Teachers' && <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="border-b border-slate-100 px-5 py-4"><h3 className="font-serif text-lg font-extrabold">Teaching team <span className="ml-2 font-sans text-sm font-semibold text-slate-400">{data.teachers.length}</span></h3></div>{data.teachers.length ? <div className="divide-y divide-slate-100">{data.teachers.map((t) => <div data-testid={`row-teacher-${t.id}`} key={t.id} className="flex flex-wrap items-center gap-4 px-5 py-4"><div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sm font-extrabold text-sky-900">{t.fullName.split(' ').map((p)=>p[0]).slice(0,2).join('')}</div><div className="min-w-[150px] flex-1"><div className="text-sm font-bold text-slate-800">{t.fullName}</div><div className="mt-1 text-xs text-slate-500">{t.phone}</div></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">{t.assignedClass}</span><button data-testid={`button-edit-teacher-${t.id}`} aria-label={`Edit ${t.fullName}`} onClick={() => { setEditing(t); setDialog('teacher'); }} className={buttonSoft}>Edit</button><button data-testid={`button-delete-teacher-${t.id}`} aria-label={`Delete ${t.fullName}`} onClick={() => { if (window.confirm(`Remove ${t.fullName}?`)) { previewStore.deleteTeacher(t.id, schoolCode); refresh('Teacher removed.'); } }} className="rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">Delete</button></div>)}</div> : <EmptyState title="No teachers yet" action={() => setDialog('teacher')} label="Add a teacher"/>}</div>}
        {section === 'Students' && <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white"><div className="grid gap-3 border-b border-slate-100 p-4 sm:grid-cols-[1fr_190px]"><label className="relative"><span className="sr-only">Search students</span><input data-testid="input-student-search" value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search name or phone" className={`${fieldClass} pl-10`} /><Users size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/></label><select data-testid="select-student-class" value={filter} onChange={(e)=>setFilter(e.target.value)} className={fieldClass}><option>All classes</option>{classes.map((c)=><option key={c}>{c}</option>)}</select></div>
           {shownStudents.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left"><thead className="bg-slate-50 text-[10px] uppercase tracking-[.12em] text-slate-500"><tr>{['Student','Class','Roll','Guardian','Monthly fee','Actions'].map((x)=><th key={x} className="px-4 py-3 font-extrabold">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{shownStudents.map((s)=><tr key={s.id} data-testid={`row-student-${s.id}`} className="hover:bg-sky-50/40"><td className="px-4 py-4"><div className="font-bold text-slate-800">{s.fullName}</div><div className="mt-1 text-xs text-slate-500">{s.gender}</div></td><td className="px-4 py-4 text-sm text-slate-700">{s.className} · {s.section}</td><td className="px-4 py-4 text-sm text-slate-700">{s.rollNo}</td><td className="px-4 py-4"><div className="text-sm font-semibold text-slate-700">{s.guardianName}</div><div className="mt-1 text-xs text-slate-500">{s.guardianPhone}</div><a data-testid={`link-whatsapp-${s.id}`} href={`https://wa.me/${s.guardianPhone.replace(/\D/g,'')}`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-bold text-emerald-700 hover:underline">WhatsApp</a></td><td className="px-4 py-4 text-sm font-bold text-slate-800">Rs {s.monthlyFee.toLocaleString('en-IN')}</td><td className="px-4 py-4"><div className="flex gap-2"><button data-testid={`button-edit-student-${s.id}`} onClick={()=>{setEditing(s);setDialog('student');}} className={`${buttonSoft} px-3 py-2 text-xs`}>Edit</button><button data-testid={`button-delete-student-${s.id}`} onClick={()=>{if(window.confirm(`Delete ${s.fullName}?`)){previewStore.deleteStudent(s.id, schoolCode);refresh('Student record deleted.');}}} className="rounded-lg px-2 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50">Delete</button></div></td></tr>)}</tbody></table></div> : <EmptyState title="No students match" action={()=>{setSearch('');setFilter('All classes');}} label="Clear filters"/>}</div>}
        {section === 'School Settings' && <div className="grid gap-5 lg:grid-cols-[1fr_300px]"><article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><h3 className="font-serif text-xl font-extrabold">School identity</h3><p className="mt-1 text-sm text-slate-500">This information appears on your school sign-in page.</p><dl className="mt-6 grid gap-5 sm:grid-cols-2"><div><dt className={labelClass}>School name</dt><dd className="text-sm font-semibold text-slate-800">{data.school.schoolName}</dd></div><div><dt className={labelClass}>School code</dt><dd className="font-mono text-sm font-bold text-sky-900">{data.school.schoolCode}</dd></div><div><dt className={labelClass}>Address</dt><dd className="text-sm text-slate-700">{data.school.address}</dd></div><div><dt className={labelClass}>Contact phone</dt><dd className="text-sm text-slate-700">{data.school.phone}</dd></div></dl><button data-testid="button-edit-school" onClick={()=>{setSettingsLogo(data.school.logoBase64);setSettingsLogoError('');setDialog('settings');}} className={`${buttonPrimary} mt-7`}>Edit school details</button></article><article className="rounded-2xl border border-sky-100 bg-[#eaf4fa] p-6"><SchoolMark logo={data.school.logoBase64} name={data.school.schoolName}/><h3 className="mt-4 font-serif text-lg font-extrabold">{data.school.schoolName}</h3><p className="mt-1 text-sm text-slate-600">{data.school.address}</p></article></div>}
      </section>
    </div>
    {dialog && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" role="presentation" onMouseDown={(e)=>{if(e.target===e.currentTarget){setDialog(null);setEditing(null);}}}><Form {...recordForm}><form onSubmit={recordForm.handleSubmit(saveRecord)} className="max-h-[92dvh] w-full max-w-[620px] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7" data-testid={`form-${dialog}`}><div className="mb-5 flex items-start justify-between"><div><div className="text-[10px] font-extrabold uppercase tracking-[.14em] text-sky-800">{dialog==='settings'?'School profile':dialog==='teacher'?'Teaching team':'Student records'}</div><h3 className="mt-1 font-serif text-2xl font-extrabold">{dialog==='settings'?'Edit school details':dialog==='teacher'?(teacherInitial?'Edit teacher':'Add a teacher'):(studentInitial?'Edit student':'Add a student')}</h3></div><button type="button" aria-label="Close form" onClick={()=>setDialog(null)} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"><X size={19}/></button></div>
        {dialog==='teacher' && <div className="grid gap-4 sm:grid-cols-2"><Field name="fullName" label="Full name"/><Field name="phone" label="Mobile number" maxLength={10} inputMode="numeric"/><div><label htmlFor="assigned-class" className={labelClass}>Assigned class</label><select id="assigned-class" {...recordForm.register('assignedClass')} className={fieldClass}>{classes.map(c=><option key={c}>{c}</option>)}</select></div><Field name="pin" label="4-digit PIN" maxLength={4} inputMode="numeric" type="password"/> </div>}
        {dialog==='student' && <div className="grid gap-4 sm:grid-cols-2"><Field name="fullName" label="Student full name"/><div><label htmlFor="student-class" className={labelClass}>Class</label><select id="student-class" {...recordForm.register('className')} className={fieldClass}>{classes.map(c=><option key={c}>{c}</option>)}</select></div><Field name="section" label="Section"/><Field name="rollNo" label="Roll number"/><div><label htmlFor="student-gender" className={labelClass}>Gender</label><select id="student-gender" {...recordForm.register('gender')} className={fieldClass}><option>Boy</option><option>Girl</option></select></div><Field name="guardianName" label="Guardian name"/><Field name="guardianPhone" label="Guardian mobile · 10 digits" maxLength={10} inputMode="numeric"/><Field name="parentPin" label="Parent PIN · 4 digits" maxLength={4} inputMode="numeric" type="password"/><Field name="monthlyFee" label="Monthly fee (Rs)" type="number"/></div>}
        {dialog==='settings' && <div className="space-y-4"><Field name="schoolName" label="School name"/><Field name="address" label="Address"/><Field name="phone" label="School phone"/><div><label htmlFor="school-settings-logo" className={labelClass}>Logo image · compressed under 150 KB</label><div className="flex items-center gap-3"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-sky-800">{settingsLogo ? <img src={settingsLogo} alt="School logo preview" className="h-full w-full object-contain p-1"/> : <Upload size={18}/>}</div><input id="school-settings-logo" data-testid="input-school-settings-logo" type="file" accept="image/png,image/jpeg,image/webp" className={fieldClass} onChange={(event)=>{const file=event.target.files?.[0];if(!file)return;setSettingsLogoError('');void compressLogoFile(file).then(setSettingsLogo).catch((error: unknown)=>setSettingsLogoError(errorText(error)));}}/>{settingsLogo && <button type="button" data-testid="button-remove-school-logo" onClick={()=>setSettingsLogo('')} className={buttonSoft}>Remove</button>}</div>{settingsLogoError && <p role="alert" className="mt-2 text-xs text-rose-700">{settingsLogoError}</p>}</div></div>}
        {problem && <div className="mt-4"><InlineNotice>{problem}</InlineNotice></div>}<div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-5"><button type="button" onClick={()=>setDialog(null)} className={buttonSoft}>Cancel</button><button type="submit" data-testid="button-save-record" className={buttonPrimary}>Save changes</button></div>
       </form></Form></div>}
  </main>;
}

function Field({name,label,type='text',maxLength,inputMode}:{name:keyof RecordFormValues;label:string;type?:string;maxLength?:number;inputMode?:'numeric'|'tel'}) {
  const { register } = useFormContext<RecordFormValues>();
  const registration = register(name, { required: true });
  return <div><label htmlFor={`field-${name}`} className={labelClass}>{label}</label><input id={`field-${name}`} {...registration} type={type} maxLength={maxLength} min={type === 'number' ? 0 : undefined} inputMode={inputMode} onChange={(event)=>{if(inputMode==='numeric')event.currentTarget.value=event.currentTarget.value.replace(/\D/g,'').slice(0,maxLength||10);void registration.onChange(event);}} className={fieldClass} required /></div>;
}
function EmptyState({title,action,label}:{title:string;action:()=>void;label:string}) {
  return <div className="px-6 py-14 text-center"><div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-sky-800"><Users size={21}/></div><h3 className="font-serif text-lg font-extrabold">{title}</h3><p className="mt-1 text-sm text-slate-500">There is nothing to show with the current selection.</p><button onClick={action} className={`${buttonSoft} mt-4`}>{label}</button></div>;
}


export function RoleStarter({role}:{role:'teacher'|'parent'}) {
  const [, setLocation] = useLocation();
  const session = previewStore.session();
  const school = previewStore.get(session?.schoolCode || 'HIMALAYA01').school;
  if (!session || session.role !== role) return <main className="school-mesh flex min-h-[100dvh] items-center justify-center p-5"><section className="w-full max-w-md rounded-3xl border border-white bg-white p-8 shadow-xl"><SchoolMark logo={school.logoBase64} name={school.schoolName} size="small"/><div className="mt-6 text-[10px] font-extrabold uppercase tracking-[.15em] text-sky-800">{role} workspace</div><h1 className="mt-2 font-serif text-2xl font-extrabold text-slate-900">Sign in to continue</h1><p className="mt-2 text-sm leading-6 text-slate-600">Your school account is required to open this page.</p><button onClick={()=>setLocation(`/?school=${school.schoolCode}`)} className={`${buttonPrimary} mt-5`}>Go to school sign in</button></section></main>;
  return <main className="min-h-[100dvh] bg-[#f2f7fb]"><header className="border-b border-sky-100 bg-white"><div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4"><div className="flex items-center gap-3"><SchoolMark logo={school.logoBase64} name={school.schoolName} size="small"/><div><div data-testid="text-school-name" className="font-serif font-extrabold text-slate-900">{school.schoolName}</div><div className="text-xs text-slate-500">{school.address}</div></div></div><button data-testid={`button-${role}-logout`} onClick={()=>{previewStore.logout();setLocation(`/?school=${school.schoolCode}`);}} className={buttonSoft}><LogOut size={15}/>Logout</button></div></header><div className="mx-auto max-w-5xl px-5 py-12"><div className="rounded-3xl border border-slate-200 bg-white p-7 sm:p-10"><div className="inline-flex rounded-full bg-sky-50 px-3 py-2 text-[10px] font-extrabold uppercase tracking-[.15em] text-sky-900">Signed in · {role}</div><h1 className="mt-5 font-serif text-4xl font-extrabold tracking-tight text-slate-900">Welcome, {session.displayName}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">Your {role} workspace for {school.schoolName} is ready. More school tools will appear here as your school brings them online.</p><div className="mt-8 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-sky-100 bg-[#f4f9fc] p-5"><div className="text-[10px] font-extrabold uppercase tracking-[.14em] text-sky-800">Your role</div><div data-testid="text-user-role" className="mt-2 font-serif text-xl font-extrabold capitalize text-slate-900">{role}</div></div><div className="rounded-2xl border border-sky-100 bg-[#f4f9fc] p-5"><div className="text-[10px] font-extrabold uppercase tracking-[.14em] text-sky-800">School</div><div className="mt-2 font-serif text-xl font-extrabold text-slate-900">{school.schoolName}</div></div></div><div className="mt-6 text-xs text-slate-500">Browser-local preview account · this session is not secure multi-device storage.</div></div></div></main>;
}

export function AppProviders({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      {children}
      <Toaster />
    </TooltipProvider>
  </QueryClientProvider>;
}

export function NotFoundPage() {
  return <main className="min-h-screen w-full flex items-center justify-center bg-gray-50 px-4">
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex mb-4 gap-2 items-center">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-rose-700"><X size={20} /></div>
        <h1 className="text-2xl font-bold text-gray-900">404 Page Not Found</h1>
      </div>
      <p className="mt-2 text-sm text-gray-600">The page you requested does not exist.</p>
      <a href="/" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-800 px-4 py-2.5 text-sm font-bold text-white">Go to sign in</a>
    </div>
  </main>;
}
