import type { Component } from 'solid-js';
import { createSignal, onMount, onCleanup, Show } from 'solid-js';
import { userProfile, setUserProfile } from '../stores/appStore';
import { TOAST_PROFILE_NAME_UPDATED } from '../constants/copy';
import { showToast } from '../stores/toastStore';
import { updateProfileRemote } from '../services/authService';
import SettingsContent from './SettingsContent';
import SettingsDrawer from './SettingsDrawer';
import SettingsSheet from './SettingsSheet';

const MEDIA_MD = '(min-width: 768px)';

interface SettingsPanelProps {
  open: boolean;
  onClose: () => void;
}

const SettingsPanel: Component<SettingsPanelProps> = (props) => {
  const [isMd, setIsMd] = createSignal(
    typeof window !== 'undefined' && window.matchMedia(MEDIA_MD).matches
  );

  onMount(() => {
    const mql = window.matchMedia(MEDIA_MD);
    const handle = () => setIsMd(mql.matches);
    mql.addEventListener('change', handle);
    onCleanup(() => mql.removeEventListener('change', handle));
  });

  const handleUpdateName = async (nickname: string): Promise<void> => {
    try {
      const updated = await updateProfileRemote({ nickname });
      setUserProfile(updated);
      showToast(TOAST_PROFILE_NAME_UPDATED, 'success', 2000);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '更新失败';
      showToast(msg || '更新失败', 'error', 2500);
      throw e;
    }
  };

  return (
    <Show when={props.open}>
      <Show
        when={isMd()}
        fallback={
          <SettingsDrawer open={props.open} onClose={props.onClose}>
            <SettingsContent
              profile={userProfile()}
              onUpdateName={handleUpdateName}
            />
          </SettingsDrawer>
        }
      >
        <SettingsSheet open={props.open} onClose={props.onClose}>
          <SettingsContent
            profile={userProfile()}
            onUpdateName={handleUpdateName}
          />
        </SettingsSheet>
      </Show>
    </Show>
  );
};

export default SettingsPanel;
