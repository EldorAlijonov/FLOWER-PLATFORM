import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Eye, EyeOff, PanelLeft, PanelRight } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useToast } from '../../components/notifications/ToastProvider';
import { apiClient } from '../../lib/api-client';
import { useServiceMenuPreferences } from '../../lib/service-menu-preferences';

type PasswordErrors = Partial<
  Record<'currentPassword' | 'newPassword' | 'confirmPassword' | 'form', string>
>;
type LoginErrors = Partial<Record<'login' | 'currentPassword' | 'form', string>>;

export function ServiceSettingsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { preferences, setPreferences } = useServiceMenuPreferences();
  const [openGroups, setOpenGroups] = useState({
    profile: false,
    menu: false,
    login: false,
    password: false,
    sessions: false,
  });
  const [loginValues, setLoginValues] = useState({
    login: '',
    currentPassword: '',
  });
  const [loginErrors, setLoginErrors] = useState<LoginErrors>({});
  const [values, setValues] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [show, setShow] = useState<Record<string, boolean>>({});
  const profileQuery = useQuery({
    queryKey: ['platform-profile'],
    queryFn: () => apiClient.platformAuth.profile(),
    retry: false,
  });
  const securityQuery = useQuery({
    queryKey: ['platform-security'],
    queryFn: () => apiClient.platformAuth.security(),
    retry: false,
  });
  const passwordMutation = useMutation({
    mutationFn: () => apiClient.platformAuth.changePassword(values),
    onSuccess: async () => {
      setValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setErrors({});
      toast.success({
        title: 'Parol muvaffaqiyatli yangilandi.',
        message: 'Boshqa platform sessiyalar bekor qilindi.',
      });
      await queryClient.invalidateQueries({ queryKey: ['platform-security'] });
    },
    onError: (error) => {
      const nextErrors = getApiFieldErrors(error);
      setErrors(nextErrors);
      if (nextErrors.form) toast.error({ title: nextErrors.form });
    },
  });
  const loginMutation = useMutation({
    mutationFn: () => apiClient.platformAuth.changeLogin(loginValues),
    onSuccess: async (data) => {
      setLoginValues({ login: data.user.login, currentPassword: '' });
      setLoginErrors({});
      toast.success({ title: 'Login muvaffaqiyatli yangilandi.' });
      await queryClient.invalidateQueries({ queryKey: ['platform-profile'] });
      await queryClient.invalidateQueries({ queryKey: ['auth-me'] });
      await queryClient.invalidateQueries({ queryKey: ['platform-audit'] });
    },
    onError: (error) => {
      const nextErrors = getApiFieldErrors(error);
      setLoginErrors(nextErrors);
      if (nextErrors.form) toast.error({ title: nextErrors.form });
    },
  });

  useEffect(() => {
    if (profileQuery.data?.user.login && !loginValues.login) {
      setLoginValues((current) => ({ ...current, login: profileQuery.data.user.login }));
    }
  }, [loginValues.login, profileQuery.data?.user.login]);

  function toggleGroup(group: keyof typeof openGroups) {
    setOpenGroups((current) => ({ ...current, [group]: !current[group] }));
  }

  function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: LoginErrors = {};
    if (!loginValues.login.trim()) nextErrors.login = 'Yangi loginni kiriting.';
    if (!/^[a-zA-Z0-9._-]+$/.test(loginValues.login.trim())) {
      nextErrors.login =
        "Login faqat harf, raqam, nuqta, tire va pastki chiziqdan iborat bo'lsin.";
    }
    if (!loginValues.currentPassword) nextErrors.currentPassword = 'Hozirgi parolni kiriting.';

    if (Object.keys(nextErrors).length > 0) {
      setLoginErrors(nextErrors);
      return;
    }

    loginMutation.mutate();
  }

  function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    passwordMutation.mutate();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section>
        <h2 className="text-xl font-semibold text-ink-950">Sozlamalar</h2>
        <p className="mt-1 text-sm text-ink-500">Service Admin profil va xavfsizlik sozlamalari.</p>
      </section>

      <AccordionSection
        onToggle={() => toggleGroup('profile')}
        open={openGroups.profile}
        title="Profil"
      >
        {profileQuery.isLoading ? <SectionSkeleton /> : null}
        {profileQuery.isError ? (
          <InlineError
            message="Profil ma'lumotlarini yuklab bo'lmadi."
            onRetry={() => void profileQuery.refetch()}
          />
        ) : null}
        {profileQuery.data ? (
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <Info label="Login" value={profileQuery.data.user.login} />
            <Info label="Role" value={profileQuery.data.user.role} />
            <Info label="Account type" value={profileQuery.data.user.accountType} />
            <Info label="ID" value={profileQuery.data.user.id} />
          </div>
        ) : null}
      </AccordionSection>

      <AccordionSection
        onToggle={() => toggleGroup('menu')}
        open={openGroups.menu}
        title="Dashboard menu"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="mt-1 text-sm text-ink-500">Dashboard menusini ekranning chap yoki o'ng tomonida ko'rsating.</p>
          </div>
          <div className="inline-flex w-fit rounded-md border border-ink-200 bg-[#cbd9ce] p-1">
            <button
              className={`inline-flex h-9 items-center gap-2 rounded px-3 text-sm font-semibold transition ${
                preferences.position === 'left' ? 'bg-brand-700 text-white' : 'text-ink-700 hover:bg-ink-100'
              }`}
              onClick={() => setPreferences({ position: 'left' })}
              type="button"
            >
              <PanelLeft aria-hidden="true" size={16} />
              Chap
            </button>
            <button
              className={`inline-flex h-9 items-center gap-2 rounded px-3 text-sm font-semibold transition ${
                preferences.position === 'right' ? 'bg-brand-700 text-white' : 'text-ink-700 hover:bg-ink-100'
              }`}
              onClick={() => setPreferences({ position: 'right' })}
              type="button"
            >
              <PanelRight aria-hidden="true" size={16} />
              O'ng
            </button>
          </div>
        </div>
      </AccordionSection>

      <AccordionSection
        onToggle={() => toggleGroup('login')}
        open={openGroups.login}
        title="Loginni o'zgartirish"
      >
        <form className="mt-4 space-y-4" onSubmit={submitLogin}>
          <TextField
            error={loginErrors.login}
            label="Yangi login"
            name="login"
            onChange={(value) => setLoginValues((current) => ({ ...current, login: value }))}
            value={loginValues.login}
          />
          <PasswordField
            error={loginErrors.currentPassword}
            label="Hozirgi parol"
            name="loginCurrentPassword"
            onChange={(value) =>
              setLoginValues((current) => ({ ...current, currentPassword: value }))
            }
            onToggle={() =>
              setShow((current) => ({ ...current, loginCurrentPassword: !current.loginCurrentPassword }))
            }
            show={Boolean(show.loginCurrentPassword)}
            value={loginValues.currentPassword}
          />
          {loginErrors.form ? <p className="text-sm text-petal-700">{loginErrors.form}</p> : null}
          <div className="flex justify-end">
            <button
              className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70"
              disabled={loginMutation.isPending}
              type="submit"
            >
              {loginMutation.isPending ? 'Saqlanmoqda...' : 'Loginni yangilash'}
            </button>
          </div>
        </form>
      </AccordionSection>

      <AccordionSection
        onToggle={() => toggleGroup('password')}
        open={openGroups.password}
        title="Parolni o'zgartirish"
      >
        <form className="mt-4 space-y-4" onSubmit={submitPassword}>
          <PasswordField
            error={errors.currentPassword}
            label="Hozirgi parol"
            name="currentPassword"
            onChange={(value) => setValues((current) => ({ ...current, currentPassword: value }))}
            onToggle={() => setShow((current) => ({ ...current, currentPassword: !current.currentPassword }))}
            show={Boolean(show.currentPassword)}
            value={values.currentPassword}
          />
          <PasswordField
            error={errors.newPassword}
            label="Yangi parol"
            name="newPassword"
            onChange={(value) => setValues((current) => ({ ...current, newPassword: value }))}
            onToggle={() => setShow((current) => ({ ...current, newPassword: !current.newPassword }))}
            show={Boolean(show.newPassword)}
            value={values.newPassword}
          />
          <PasswordField
            error={errors.confirmPassword}
            label="Yangi parolni takrorlang"
            name="confirmPassword"
            onChange={(value) => setValues((current) => ({ ...current, confirmPassword: value }))}
            onToggle={() => setShow((current) => ({ ...current, confirmPassword: !current.confirmPassword }))}
            show={Boolean(show.confirmPassword)}
            value={values.confirmPassword}
          />
          {errors.form ? <p className="text-sm text-petal-700">{errors.form}</p> : null}
          <div className="flex justify-end">
            <button
              className="h-10 rounded-md bg-brand-700 px-4 text-sm font-semibold text-white disabled:opacity-70"
              disabled={passwordMutation.isPending}
              type="submit"
            >
              {passwordMutation.isPending ? 'Saqlanmoqda...' : 'Parolni yangilash'}
            </button>
          </div>
        </form>
      </AccordionSection>

      <AccordionSection
        onToggle={() => toggleGroup('sessions')}
        open={openGroups.sessions}
        title="Faol sessiyalar"
      >
        <div className="mt-4 divide-y divide-ink-200 text-sm">
          {securityQuery.isLoading ? <SectionSkeleton /> : null}
          {securityQuery.isError ? (
            <InlineError
              message="Sessiyalarni yuklab bo'lmadi."
              onRetry={() => void securityQuery.refetch()}
            />
          ) : null}
          {securityQuery.data?.sessions.map((session) => (
            <div className="grid gap-2 py-3 sm:grid-cols-[1fr_8rem_6rem]" key={session.id}>
              <div>
                <p className="font-semibold text-ink-950">
                  {session.current ? 'Joriy sessiya' : 'Platform sessiya'}
                </p>
                <p className="mt-1 text-ink-500">
                  Yaratilgan: {new Date(session.createdAt).toLocaleString('uz-UZ')}
                </p>
              </div>
              <p className="text-ink-600">{session.status}</p>
              <p className="text-ink-500">{session.current ? 'Current' : '-'}</p>
            </div>
          ))}
          {securityQuery.data?.sessions.length === 0 ? (
            <p className="py-3 text-sm text-ink-500">Faol platform sessiya topilmadi.</p>
          ) : null}
        </div>
      </AccordionSection>
    </div>
  );
}

function SectionSkeleton() {
  return (
    <div className="mt-4 space-y-2" aria-busy="true">
      {Array.from({ length: 3 }).map((_, index) => (
        <div className="h-12 animate-pulse rounded-md bg-ink-100" key={index} />
      ))}
    </div>
  );
}

function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mt-4 rounded-md border border-petal-100 bg-petal-50 p-3 text-sm text-petal-700">
      <p className="font-semibold">{message}</p>
      <button className="mt-2 font-semibold" onClick={onRetry} type="button">
        Qayta urinish
      </button>
    </div>
  );
}

function AccordionSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-md border border-ink-200 bg-[#dfe8df] shadow-sm">
      <button
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        onClick={onToggle}
        type="button"
      >
        <h3 className="text-base font-semibold text-ink-950">{title}</h3>
        <ChevronDown
          aria-hidden="true"
          className={`shrink-0 text-ink-500 transition ${open ? 'rotate-180' : ''}`}
          size={18}
        />
      </button>
      {open ? <div className="border-t border-ink-200 px-5 pb-5 pt-1">{children}</div> : null}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-ink-200 bg-[#d7e2d9] p-3">
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-1 break-all font-semibold text-ink-950">{value}</p>
    </div>
  );
}

function PasswordField({
  label,
  name,
  value,
  show,
  error,
  onChange,
  onToggle,
}: {
  label: string;
  name: string;
  value: string;
  show: boolean;
  error?: string;
  onChange: (value: string) => void;
  onToggle: () => void;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700" htmlFor={name}>
        {label}
      </label>
      <div className={`mt-2 flex rounded-md border bg-ink-50 ${error ? 'border-petal-600' : 'border-ink-200'}`}>
        <input
          className="h-10 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
          id={name}
          onChange={(event) => onChange(event.target.value)}
          type={show ? 'text' : 'password'}
          value={value}
        />
        <button
          className="flex h-10 w-10 items-center justify-center text-ink-600"
          onClick={onToggle}
          type="button"
        >
          {show ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
          <span className="sr-only">{show ? 'Yashirish' : "Ko'rsatish"}</span>
        </button>
      </div>
      {error ? <p className="mt-2 text-sm text-petal-700">{error}</p> : null}
    </div>
  );
}

function TextField({
  label,
  name,
  value,
  error,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-ink-700" htmlFor={name}>
        {label}
      </label>
      <input
        className={`mt-2 h-10 w-full rounded-md border bg-ink-50 px-3 text-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 ${
          error ? 'border-petal-600' : 'border-ink-200'
        }`}
        id={name}
        onChange={(event) => onChange(event.target.value)}
        type="text"
        value={value}
      />
      {error ? <p className="mt-2 text-sm text-petal-700">{error}</p> : null}
    </div>
  );
}

function validate(values: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  const errors: PasswordErrors = {};
  if (!values.currentPassword) errors.currentPassword = 'Hozirgi parolni kiriting.';
  if (values.newPassword.length < 8)
    errors.newPassword = "Parol kamida 8 ta belgidan iborat bo'lishi kerak.";
  if (values.newPassword !== values.confirmPassword)
    errors.confirmPassword = 'Parollar bir-biriga mos emas.';
  return errors;
}

function getApiFieldErrors(error: unknown): PasswordErrors {
  const details = (error as { details?: { errors?: PasswordErrors } }).details;
  return details?.errors ?? { form: "Parolni yangilab bo'lmadi." };
}
