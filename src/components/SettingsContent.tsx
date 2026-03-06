import type { Component } from 'solid-js';
import type { UserProfile } from '../types/auth';
import AboutSection from './settings/AboutSection';
import AccountSection from './settings/AccountSection';

interface SettingsContentProps {
  profile?: UserProfile | null;
  onUpdateName?: (nickname: string) => Promise<void>;
}

const SettingsContent: Component<SettingsContentProps> = (props) => {
  return (
    <div class="space-y-6">
      <AccountSection
        profile={props.profile ?? null}
        onUpdateName={props.onUpdateName}
      />
      <AboutSection />
    </div>
  );
};

export default SettingsContent;
