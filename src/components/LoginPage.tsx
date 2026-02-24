/**
 * 独立登录/注册页（设计文档 3.1、6）。仅负责 UI 与用户输入；
 * 认证与跳转由 authService、appStore 完成。
 */
import type { Component } from 'solid-js';
import { createSignal, Show } from 'solid-js';
import { showAgentSelector, setUserProfile } from '../stores/appStore';
import {
  login,
  register,
  validatePassword,
  setHasStarted,
} from '../services/authService';
import type { LoginCredentials, RegisterPayload } from '../types/auth';

type FormMode = 'login' | 'register';

const LoginPage: Component = () => {
  const [mode, setMode] = createSignal<FormMode>('login');
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [lockedUntil, setLockedUntil] = createSignal<string | null>(null);

  // 登录表单
  const [username, setUsername] = createSignal('');
  const [password, setPassword] = createSignal('');
  // 注册额外字段
  const [email, setEmail] = createSignal('');
  const [nickname, setNickname] = createSignal('');

  const clearFormState = () => {
    setError(null);
    setLockedUntil(null);
  };

  const handleLogin = async (e: Event) => {
    e.preventDefault();
    clearFormState();
    const u = username().trim();
    const p = password();
    if (!u || !p) {
      setError('请输入用户名和密码');
      return;
    }
    const pwdErr = validatePassword(p, u);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    setLoading(true);
    try {
      const user = await login({ username: u, password: p } as LoginCredentials);
      setUserProfile(user);
      setHasStarted();
      showAgentSelector();
    } catch (err: unknown) {
      const ex = err as Error & { code?: number; data?: { lockedUntil?: string } };
      setError(ex.message || '登录失败');
      if (ex.code === 403 && ex.data?.lockedUntil) {
        setLockedUntil(ex.data.lockedUntil);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: Event) => {
    e.preventDefault();
    clearFormState();
    const u = username().trim();
    const em = email().trim();
    const p = password();
    if (!u || !em || !p) {
      setError('请填写用户名、邮箱和密码');
      return;
    }
    const pwdErr = validatePassword(p, u);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    setLoading(true);
    try {
      const payload: RegisterPayload = {
        username: u,
        email: em,
        password: p,
        nickname: nickname().trim() || undefined,
      };
      await register(payload);
      setError(null);
      setMode('login');
      setPassword('');
      setError('注册成功，请登录');
    } catch (err: unknown) {
      setError((err as Error).message || '注册失败');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestContinue = () => {
    setHasStarted();
    showAgentSelector();
  };

  return (
    <div class="flex flex-col items-center justify-center min-h-screen px-4 py-8 gap-6 md:gap-8">
      <div class="flex items-center gap-3">
        <img src="/logo.png" alt="Logo" class="w-10 h-10 md:w-12 md:h-12" />
        <span class="text-xl md:text-2xl font-semibold text-[rgb(var(--color-text-primary))]">FaeHive</span>
      </div>

      <div class="glass-sm rounded-2xl p-6 md:p-8 w-full max-w-md">
        <div class="flex gap-4 mb-6">
          <button
            type="button"
            class={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode() === 'login'
                ? 'bg-[rgb(var(--color-primary))] text-white'
                : 'text-[rgb(var(--color-text-secondary))] hover:bg-white/50'
            }`}
            onClick={() => { setMode('login'); clearFormState(); }}
          >
            登录
          </button>
          <button
            type="button"
            class={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode() === 'register'
                ? 'bg-[rgb(var(--color-primary))] text-white'
                : 'text-[rgb(var(--color-text-secondary))] hover:bg-white/50'
            }`}
            onClick={() => { setMode('register'); clearFormState(); }}
          >
            注册
          </button>
        </div>

        <Show when={error()}>
          <div class="mb-4 p-3 rounded-lg bg-red-100 text-red-800 text-sm" role="alert">
            {error()}
          </div>
        </Show>
        <Show when={lockedUntil()}>
          <div class="mb-4 p-3 rounded-lg bg-amber-100 text-amber-800 text-sm">
            账户已锁定至 {lockedUntil()}
          </div>
        </Show>

        <Show
          when={mode() === 'login'}
          fallback={
            <form onSubmit={handleRegister} class="flex flex-col gap-4">
              <input
                type="text"
                placeholder="用户名"
                class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
                value={username()}
                onInput={(e) => setUsername(e.currentTarget.value)}
                autocomplete="username"
              />
              <input
                type="email"
                placeholder="邮箱"
                class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
                autocomplete="email"
              />
              <input
                type="password"
                placeholder="密码（至少 8 位，非纯数字）"
                class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
                autocomplete="new-password"
              />
              <input
                type="text"
                placeholder="昵称（选填）"
                class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
                value={nickname()}
                onInput={(e) => setNickname(e.currentTarget.value)}
                autocomplete="nickname"
              />
              <button
                type="submit"
                disabled={loading()}
                class="w-full py-3 rounded-xl bg-[rgb(var(--color-primary))] text-white font-medium hover:bg-[rgb(var(--color-primary-hover))] disabled:opacity-60"
              >
                {loading() ? '注册中…' : '注册'}
              </button>
            </form>
          }
        >
          <form onSubmit={handleLogin} class="flex flex-col gap-4">
            <input
              type="text"
              placeholder="用户名或邮箱"
              class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
              value={username()}
              onInput={(e) => setUsername(e.currentTarget.value)}
              autocomplete="username"
            />
            <input
              type="password"
              placeholder="密码"
              class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
              value={password()}
              onInput={(e) => setPassword(e.currentTarget.value)}
              autocomplete="current-password"
            />
            <button
              type="submit"
              disabled={loading()}
              class="w-full py-3 rounded-xl bg-[rgb(var(--color-primary))] text-white font-medium hover:bg-[rgb(var(--color-primary-hover))] disabled:opacity-60"
            >
              {loading() ? '登录中…' : '登录'}
            </button>
          </form>
        </Show>

        <div class="mt-6 pt-4 border-t border-white/30 text-center">
          <button
            type="button"
            class="text-[rgb(var(--color-text-secondary))] hover:text-[rgb(var(--color-primary))] underline"
            onClick={handleGuestContinue}
          >
            以游客继续
          </button>
        </div>

        {/* 预留企业微信等入口（设计文档 3.2） */}
        <div class="mt-4 text-center">
          <span class="text-sm text-[rgb(var(--color-text-secondary))]">后续可接入：</span>
          <button
            type="button"
            class="ml-2 text-sm text-[rgb(var(--color-text-secondary))] cursor-not-allowed"
            disabled
            aria-label="企业微信登录（待接入）"
          >
            使用企业微信登录
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
