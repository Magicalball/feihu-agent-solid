/**
 * 独立登录/注册页。仅负责 UI 与用户输入；
 * 认证与跳转由 authService、appStore 完成。
 * 企业微信内打开时：进入登录页后走企业微信鉴权分支（有 code 换 token，无 code 跳转授权），可切回邮箱密码登录。
 */
import type { Component } from 'solid-js';
import { createSignal, Show, onMount } from 'solid-js';
import { Portal } from 'solid-js/web';
import { showChat, setPostLoginRedirectPath, setUserProfile, userProfile } from '../stores/appStore';
import {
  login,
  register,
  validatePassword,
  setHasStarted,
  forgotPassword,
  changePassword,
  loginWithWechatWorkCode,
  clearAuthStorage,
} from '../services/authService';
import type { LoginCredentials, RegisterPayload } from '../types/auth';
import { showToast } from '../stores/toastStore';
import { TOAST_PASSWORD_CHANGED } from '../constants/copy';
import { isFromWechatWork, getWechatWorkCodeFromUrl, getWechatWorkAuthUrl, isWechatWorkLoggedOut, clearWechatWorkLoggedOutFlag } from '../utils/wechatWork';
import { handlePostLoginRedirect } from '../services/adminAccess';
import { replacePath } from '../services/navigation';
import { POST_LOGIN_NOTICE } from '../constants/globalNotice';
import { showGlobalNotice } from '../stores/globalNoticeStore';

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

  // 忘记密码：二次确认 → 输入邮箱
  const [showForgotConfirm, setShowForgotConfirm] = createSignal(false);
  const [showForgotEmail, setShowForgotEmail] = createSignal(false);
  const [forgotEmailValue, setForgotEmailValue] = createSignal('');
  const [forgotLoading, setForgotLoading] = createSignal(false);
  const [forgotError, setForgotError] = createSignal<string | null>(null);

  // 登录后须修改密码弹窗（如忘记密码重置后）
  const [showChangePasswordModal, setShowChangePasswordModal] = createSignal(false);
  const [changePwdOld, setChangePwdOld] = createSignal('');
  const [changePwdNew, setChangePwdNew] = createSignal('');
  const [changePwdConfirm, setChangePwdConfirm] = createSignal('');
  const [changePwdError, setChangePwdError] = createSignal<string | null>(null);
  const [changePwdLoading, setChangePwdLoading] = createSignal(false);

  // 企业微信鉴权分支：为 true 时展示邮箱密码表单，否则在企业微信内展示鉴权中/跳转
  const [showAccountForm, setShowAccountForm] = createSignal(false);
  const [wechatLoading, setWechatLoading] = createSignal(false);
  const [wechatError, setWechatError] = createSignal<string | null>(null);

  const clearFormState = () => {
    setError(null);
    setLockedUntil(null);
  };

  const clearInputs = () => {
    setUsername('');
    setPassword('');
    setEmail('');
  };

  const switchMode = (newMode: FormMode) => {
    setMode(newMode);
    clearFormState();
    clearInputs();
  };

  onMount(() => {
    if (!isFromWechatWork() || showAccountForm()) return;
    const code = getWechatWorkCodeFromUrl();
    if (code) {
      setWechatLoading(true);
      setWechatError(null);
      loginWithWechatWorkCode(code)
        .then((user) => {
          setUserProfile(user);
          setHasStarted();
          clearWechatWorkLoggedOutFlag();
          if (user.mustChangePassword) {
            setShowAccountForm(true);
            setChangePwdOld('');
            setChangePwdNew('');
            setChangePwdConfirm('');
            setChangePwdError(null);
            setShowChangePasswordModal(true);
          } else {
            try {
              const u = new URL(window.location.href);
              u.searchParams.delete('code');
              u.searchParams.delete('state');
              window.history.replaceState({}, '', u.pathname + u.search);
            } catch {
              window.history.replaceState({}, '', window.location.pathname);
            }
            if (!handlePostLoginRedirect()) showChat();
            if (POST_LOGIN_NOTICE) showGlobalNotice(POST_LOGIN_NOTICE);
          }
        })
        .catch((err: unknown) => {
          const msg = (err as Error).message || '企业微信登录失败';
          setWechatError(msg);
          showToast(msg, 'error', 3000);
        })
        .finally(() => setWechatLoading(false));
      return;
    }
    if (isWechatWorkLoggedOut()) return;
    setWechatLoading(true);
    window.location.href = getWechatWorkAuthUrl();
  });

  const handleLogin = async (e: Event) => {
    e.preventDefault();
    clearFormState();
    const em = email().trim();
    const p = password();
    if (!em || !p) {
      setError('请输入邮箱和密码');
      return;
    }
    const pwdErr = validatePassword(p, em);
    if (pwdErr) {
      setError(pwdErr);
      return;
    }
    setLoading(true);
    try {
      const user = await login({ email: em, password: p });
      setUserProfile(user);
      setHasStarted();
      if (user.mustChangePassword) {
        setChangePwdOld(p);
        setChangePwdNew('');
        setChangePwdConfirm('');
        setChangePwdError(null);
        setShowChangePasswordModal(true);
      } else {
        clearWechatWorkLoggedOutFlag();
        if (!handlePostLoginRedirect()) showChat();
        if (POST_LOGIN_NOTICE) showGlobalNotice(POST_LOGIN_NOTICE);
      }
    } catch (err: unknown) {
      const ex = err as Error & { code?: number; data?: { lockedUntil?: string } };
      const msg = ex.message || '登录失败';
      setError(msg);
      // 400 登录接口失败（如邮箱或密码错误）：用后端 message 提示用户
      if (ex.code === 400 || ex.code === 401) {
        showToast(msg, 'error', 3000);
      }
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
    // 游客继续：确保不携带任何历史 token，避免被 401 拉回登录页
    clearAuthStorage();
    setPostLoginRedirectPath(null);
    setHasStarted();
    clearWechatWorkLoggedOutFlag();
    replacePath('/');
    showChat();
  };

  const openForgotConfirm = () => setShowForgotConfirm(true);
  const closeForgotConfirm = () => setShowForgotConfirm(false);
  const onForgotConfirmOk = () => {
    closeForgotConfirm();
    setForgotEmailValue('');
    setForgotError(null);
    setShowForgotEmail(true);
  };

  const closeForgotEmail = () => {
    setShowForgotEmail(false);
    setForgotEmailValue('');
    setForgotError(null);
  };
  const submitForgotPassword = async (e: Event) => {
    e.preventDefault();
    const em = forgotEmailValue().trim();
    if (!em) {
      setForgotError('请输入注册邮箱');
      return;
    }
    setForgotError(null);
    setForgotLoading(true);
    try {
      const message = await forgotPassword(em);
      showToast(message, 'info', 5000);
      closeForgotEmail();
    } catch (err: unknown) {
      setForgotError((err as Error).message || '提交失败');
    } finally {
      setForgotLoading(false);
    }
  };

  const closeChangePasswordModal = () => {
    setShowChangePasswordModal(false);
    setChangePwdOld('');
    setChangePwdNew('');
    setChangePwdConfirm('');
    setChangePwdError(null);
    clearWechatWorkLoggedOutFlag();
    if (!handlePostLoginRedirect()) showChat();
    if (POST_LOGIN_NOTICE) showGlobalNotice(POST_LOGIN_NOTICE);
  };

  const submitChangePassword = async (e: Event) => {
    e.preventDefault();
    setChangePwdError(null);
    const oldP = changePwdOld();
    const newP = changePwdNew();
    const confirmP = changePwdConfirm();
    if (!oldP || !newP || !confirmP) {
      setChangePwdError('请填写当前密码、新密码和确认密码');
      return;
    }
    if (newP !== confirmP) {
      setChangePwdError('两次输入的新密码不一致');
      return;
    }
    const userEmail = (userProfile()?.email ?? '').trim();
    const pwdErr = validatePassword(newP, userEmail);
    if (pwdErr) {
      setChangePwdError(pwdErr);
      return;
    }
    setChangePwdLoading(true);
    try {
      await changePassword(oldP, newP);
      const profile = userProfile();
      if (profile) setUserProfile({ ...profile, mustChangePassword: false });
      showToast(TOAST_PASSWORD_CHANGED, 'success', 2000);
      closeChangePasswordModal();
    } catch (err: unknown) {
      setChangePwdError((err as Error).message || '修改失败');
    } finally {
      setChangePwdLoading(false);
    }
  };

  const inWechatWorkBranch = () => isFromWechatWork() && !showAccountForm();

  return (
    <div class="flex flex-col items-center justify-center min-h-screen px-4 py-8 gap-6 md:gap-8">
      <div class="flex items-center gap-3">
        <img src="/logo.png" alt="Logo" class="w-10 h-10 md:w-12 md:h-12" />
        <span class="text-xl md:text-2xl font-semibold text-[rgb(var(--color-text-primary))]">FaeHive</span>
      </div>

      <Show
        when={!inWechatWorkBranch()}
        fallback={
          <div class="glass-sm rounded-2xl p-6 md:p-8 w-full max-w-md text-center">
            <p class="text-[rgb(var(--color-text-primary))] mb-4">
              {wechatLoading() ? '企业微信登录中…' : wechatError() ?? '请选择登录方式'}
            </p>
            <div class="flex flex-col gap-3">
              <Show when={!wechatLoading()}>
                <button
                  type="button"
                  class="w-full py-3 rounded-xl bg-[rgb(var(--color-primary))] text-white font-medium hover:bg-[rgb(var(--color-primary-hover))] transition-colors"
                  onClick={() => { window.location.href = getWechatWorkAuthUrl(); }}
                >
                  企业微信登录
                </button>
                <button
                  type="button"
                  class="w-full py-3 rounded-xl border border-[rgb(var(--color-border))] text-[rgb(var(--color-text-primary))] font-medium hover:bg-white/50 transition-colors"
                  onClick={() => setShowAccountForm(true)}
                >
                  使用邮箱密码登录
                </button>
                <button
                  type="button"
                  class="text-[rgb(var(--color-text-secondary))] hover:text-[rgb(var(--color-primary))] underline"
                  onClick={handleGuestContinue}
                >
                  先试试再说
                </button>
              </Show>
            </div>
          </div>
        }
      >
      <div class="glass-sm rounded-2xl p-6 md:p-8 w-full max-w-md">
        <div class="flex gap-4 mb-6">
          <button
            type="button"
            class={`px-4 py-2 rounded-lg font-medium transition-colors ${
              mode() === 'login'
                ? 'bg-[rgb(var(--color-primary))] text-white'
                : 'text-[rgb(var(--color-text-secondary))] hover:bg-white/50'
            }`}
            onClick={() => switchMode('login')}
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
            onClick={() => switchMode('register')}
          >
            注册
          </button>
        </div>

        <Show when={error()}>
          <div
            class="mb-4 p-3 rounded-lg text-sm"
            classList={{
              'bg-green-100 text-green-800': error() === '注册成功，请登录',
              'bg-red-100 text-red-800': error() !== '注册成功，请登录',
            }}
            role="alert"
          >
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
                placeholder="密码（6～20 位）"
                class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
                autocomplete="new-password"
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
              type="email"
              placeholder="邮箱"
              class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
              value={email()}
              onInput={(e) => setEmail(e.currentTarget.value)}
              autocomplete="email"
            />
            <input
              type="password"
              placeholder="密码"
              class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))]"
              value={password()}
              onInput={(e) => setPassword(e.currentTarget.value)}
              autocomplete="current-password"
            />
            <div class="-mt-1 text-left">
              <button
                type="button"
                class="text-sm text-[rgb(var(--color-text-tertiary))] hover:text-[rgb(var(--color-text-secondary))] active:text-[rgb(var(--color-text-primary))] hover:underline transition-colors duration-150 focus:outline-none"
                onClick={openForgotConfirm}
              >
                忘记密码
              </button>
            </div>
            <button
              type="submit"
              disabled={loading()}
              class="w-full py-3 rounded-xl bg-[rgb(var(--color-primary))] text-white font-medium hover:bg-[rgb(var(--color-primary-hover))] disabled:opacity-60"
            >
              {loading() ? '登录中…' : '登录'}
            </button>
          </form>
        </Show>

        {/* 忘记密码：二次确认弹窗（Portal 到 body，模糊整个页面） */}
        <Show when={showForgotConfirm()}>
          <Portal>
            <div
              class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
              onClick={closeForgotConfirm}
              role="dialog"
              aria-modal="true"
              aria-labelledby="forgot-confirm-title"
            />
            <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <div
                class="glass-sm rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in shadow-lg"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 id="forgot-confirm-title" class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-3">
                  忘记密码
                </h3>
                <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-5 leading-relaxed">
                  确定要申请重置密码吗？提交后将把该账号密码重置为临时密码，请使用注册邮箱和临时密码 <strong class="font-semibold text-[rgb(var(--color-text-primary))]">111111</strong> 登录，并在登录后按提示修改密码。
                </p>
                <div class="flex justify-end gap-2">
                  <button
                    type="button"
                    class="px-4 py-2 rounded-xl text-sm font-medium text-[rgb(var(--color-text-secondary))] hover:bg-white/50 transition-colors"
                    onClick={closeForgotConfirm}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    class="px-4 py-2 rounded-xl text-sm font-medium bg-[rgb(var(--color-primary))] text-white hover:bg-[rgb(var(--color-primary-hover))] transition-colors"
                    onClick={onForgotConfirmOk}
                  >
                    确定
                  </button>
                </div>
              </div>
            </div>
          </Portal>
        </Show>

        {/* 忘记密码：输入邮箱弹窗（Portal 到 body，模糊整个页面） */}
        <Show when={showForgotEmail()}>
          <Portal>
            <div
              class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
              onClick={closeForgotEmail}
              role="dialog"
              aria-modal="true"
              aria-labelledby="forgot-email-title"
            />
            <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <form
                class="glass-sm rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in shadow-lg"
                onClick={(e) => e.stopPropagation()}
                onSubmit={submitForgotPassword}
              >
                <h3 id="forgot-email-title" class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-3">
                  输入注册邮箱
                </h3>
                <input
                  type="email"
                  placeholder="注册时使用的邮箱"
                  class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))] text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] mb-3"
                  value={forgotEmailValue()}
                  onInput={(e) => setForgotEmailValue(e.currentTarget.value)}
                  autocomplete="email"
                  disabled={forgotLoading()}
                />
                <Show when={forgotError()}>
                  <p class="text-sm text-red-600 mb-3" role="alert">{forgotError()}</p>
                </Show>
                <div class="flex justify-end gap-2">
                  <button
                    type="button"
                    class="px-4 py-2 rounded-xl text-sm font-medium text-[rgb(var(--color-text-secondary))] hover:bg-white/50 transition-colors"
                    onClick={closeForgotEmail}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading()}
                    class="px-4 py-2 rounded-xl text-sm font-medium bg-[rgb(var(--color-primary))] text-white hover:bg-[rgb(var(--color-primary-hover))] disabled:opacity-60 transition-colors"
                  >
                    {forgotLoading() ? '提交中…' : '提交'}
                  </button>
                </div>
              </form>
            </div>
          </Portal>
        </Show>

        {/* 登录后须修改密码弹窗（Portal 到 body） */}
        <Show when={showChangePasswordModal()}>
          <Portal>
            <div
              class="fixed inset-0 z-50 bg-black/20 backdrop-blur-sm animate-fade-in"
              onClick={closeChangePasswordModal}
              role="dialog"
              aria-modal="true"
              aria-labelledby="change-password-title"
            />
            <div class="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
              <form
                class="glass-sm rounded-2xl p-6 max-w-sm w-full pointer-events-auto animate-fade-in shadow-lg"
                onClick={(e) => e.stopPropagation()}
                onSubmit={submitChangePassword}
              >
                <h3 id="change-password-title" class="text-lg font-semibold text-[rgb(var(--color-text-primary))] mb-3">
                  修改密码
                </h3>
                <p class="text-sm text-[rgb(var(--color-text-secondary))] mb-4">
                  检测到您使用临时密码登录，请设置新密码。
                </p>
                <input
                  type="password"
                  placeholder="当前密码"
                  class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))] text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] mb-3"
                  value={changePwdOld()}
                  onInput={(e) => setChangePwdOld(e.currentTarget.value)}
                  autocomplete="current-password"
                  disabled={changePwdLoading()}
                />
                <input
                  type="password"
                  placeholder="新密码（6～20 位）"
                  class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))] text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] mb-3"
                  value={changePwdNew()}
                  onInput={(e) => setChangePwdNew(e.currentTarget.value)}
                  autocomplete="new-password"
                  disabled={changePwdLoading()}
                />
                <input
                  type="password"
                  placeholder="确认新密码"
                  class="w-full px-4 py-3 rounded-xl border border-white/40 bg-white/60 focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-primary))] text-[rgb(var(--color-text-primary))] placeholder:text-[rgb(var(--color-text-tertiary))] mb-3"
                  value={changePwdConfirm()}
                  onInput={(e) => setChangePwdConfirm(e.currentTarget.value)}
                  autocomplete="new-password"
                  disabled={changePwdLoading()}
                />
                <Show when={changePwdError()}>
                  <p class="text-sm text-red-600 mb-3" role="alert">{changePwdError()}</p>
                </Show>
                <div class="flex justify-end gap-2 flex-wrap">
                  <button
                    type="button"
                    class="px-4 py-2 rounded-xl text-sm font-medium text-[rgb(var(--color-text-secondary))] hover:bg-white/50 transition-colors"
                    onClick={closeChangePasswordModal}
                  >
                    稍后修改
                  </button>
                  <button
                    type="submit"
                    disabled={changePwdLoading()}
                    class="px-4 py-2 rounded-xl text-sm font-medium bg-[rgb(var(--color-primary))] text-white hover:bg-[rgb(var(--color-primary-hover))] disabled:opacity-60 transition-colors"
                  >
                    {changePwdLoading() ? '提交中…' : '确认修改'}
                  </button>
                </div>
              </form>
            </div>
          </Portal>
        </Show>

        <div class="mt-6 pt-4 border-t border-white/30 text-center">
          <button
            type="button"
            class="text-[rgb(var(--color-text-secondary))] hover:text-[rgb(var(--color-primary))] underline"
            onClick={handleGuestContinue}
          >
            先试试再说
          </button>
        </div>
      </div>
      </Show>
    </div>
  );
};

export default LoginPage;
