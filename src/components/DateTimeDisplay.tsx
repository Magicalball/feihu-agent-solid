/**
 * 日期时间展示：第一行年月日周（小），第二行 HH:MM（大），使用主题主色。
 * 每秒更新，适用于文档检索等需要当前时间的场景。
 */
import type { Component } from 'solid-js';
import { createSignal, onCleanup, onMount } from 'solid-js';

const WEEKDAY_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

function formatDateLine(d: Date): string {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 周${WEEKDAY_NAMES[d.getDay()]}`;
}

function formatTimeLine(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

const DateTimeDisplay: Component = () => {
  const [now, setNow] = createSignal(new Date());

  onMount(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 1000);
    onCleanup(() => clearInterval(id));
  });

  return (
    <div class="text-center">
      <div class="text-xl sm:text-2xl text-[rgb(var(--color-text-primary))] tracking-wide">
        {formatDateLine(now())}
      </div>
      <div class="text-5xl sm:text-6xl font-medium text-[rgb(var(--color-text-primary))] tracking-tight mt-2.5">
        {formatTimeLine(now())}
      </div>
    </div>
  );
};

export default DateTimeDisplay;
