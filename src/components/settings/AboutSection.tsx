import type { Component } from 'solid-js';
import { For } from 'solid-js';
import { CHANGELOG } from '../../constants/changelog';

const AboutSection: Component = () => {
  return (
    <section class="space-y-3">
      <h3 class="text-sm font-semibold text-[rgb(var(--color-text-primary))]">更新日志</h3>
      <div class="space-y-4 text-sm text-[rgb(var(--color-text-secondary))]">
        <For each={CHANGELOG}>
          {(entry) => (
            <div class="rounded-lg border border-[rgb(var(--color-border-subtle))] p-3">
              <div class="mb-2 font-medium text-[rgb(var(--color-text-primary))]">
                {entry.version}
                <span class="ml-2 text-xs font-normal text-[rgb(var(--color-text-tertiary))]">
                  {entry.date}
                </span>
              </div>
              <ul class="list-inside list-disc space-y-1">
                <For each={entry.entries}>
                  {(item) => <li>{item}</li>}
                </For>
              </ul>
            </div>
          )}
        </For>
      </div>
    </section>
  );
};

export default AboutSection;
