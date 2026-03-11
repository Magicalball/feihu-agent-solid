import type { Component, JSX } from 'solid-js';
import { createContext, createEffect, createSignal, useContext, onCleanup, onMount, Show, splitProps } from 'solid-js';
import { FiChevronDown } from 'solid-icons/fi';

/** 受控 Select 的 context：value、onValueChange、open、setOpen、refs */
interface SelectContextValue {
  value: () => string;
  onValueChange: (value: string) => void;
  open: () => boolean;
  setOpen: (open: boolean) => void;
  triggerId: () => string | undefined;
  setTriggerId: (id: string | undefined) => void;
  contentRef: { current: HTMLElement | null };
  triggerRef: { current: HTMLElement | null };
}

const SelectContext = createContext<SelectContextValue | null>(null);

function useSelectContext(): SelectContextValue {
  const ctx = useContext(SelectContext);
  if (!ctx) throw new Error('Select components must be used within Select');
  return ctx;
}

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  children: JSX.Element;
}

/** 根组件，提供 value/onValueChange 与 open 状态 */
export const Select: Component<SelectProps> = (props) => {
  const [open, setOpen] = createSignal(false);
  const [triggerId, setTriggerId] = createSignal<string | undefined>(undefined);
  const contentRef: { current: HTMLElement | null } = { current: null };
  const triggerRef: { current: HTMLElement | null } = { current: null };

  const handleClickOutside = (e: MouseEvent) => {
    const target = e.target as Node;
    if (
      open() &&
      triggerRef.current && !triggerRef.current.contains(target) &&
      contentRef.current && !contentRef.current.contains(target)
    ) {
      setOpen(false);
    }
  };

  onMount(() => {
    document.addEventListener('mousedown', handleClickOutside);
  });
  onCleanup(() => {
    document.removeEventListener('mousedown', handleClickOutside);
  });

  const ctx: SelectContextValue = {
    value: () => props.value,
    onValueChange: props.onValueChange,
    open,
    setOpen,
    triggerId,
    setTriggerId,
    contentRef,
    triggerRef,
  };

  return (
    <SelectContext.Provider value={ctx}>
      <div class="relative">
        {props.children}
      </div>
    </SelectContext.Provider>
  );
};

export interface SelectTriggerProps extends JSX.HTMLAttributes<HTMLButtonElement> {
  class?: string;
  id?: string;
  children: JSX.Element;
}

/** 触发器：展示当前值或占位符，点击展开/收起 */
export const SelectTrigger: Component<SelectTriggerProps> = (props) => {
  const [local, rest] = splitProps(props, ['class', 'id', 'children']);
  const ctx = useSelectContext();
  createEffect(() => ctx.setTriggerId(local.id));

  return (
    <button
      type="button"
      role="combobox"
      aria-expanded={ctx.open()}
      aria-haspopup="listbox"
        aria-controls={ctx.triggerId() ? `${ctx.triggerId()}-listbox` : undefined}
      id={local.id}
      ref={(el) => { ctx.triggerRef.current = el; }}
      onClick={() => ctx.setOpen(!ctx.open())}
      onKeyDown={(e) => {
        if (e.key === 'Escape') ctx.setOpen(false);
      }}
      class={`flex h-10 w-full items-center justify-between rounded-md border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] px-3 py-2 text-sm text-[rgb(var(--color-text-primary))] focus:outline-none focus:ring-2 focus:ring-[rgb(var(--color-focus))] focus:ring-offset-2 ${local.class ?? ''}`}
      {...rest}
    >
      {local.children}
      <FiChevronDown
        class="h-4 w-4 shrink-0 opacity-50 transition-transform"
        classList={{ 'rotate-180': ctx.open() }}
      />
    </button>
  );
};

export interface SelectValueProps {
  placeholder?: string;
}

/** 占位符或当前选中项的展示文案 */
export const SelectValue: Component<SelectValueProps> = (props) => {
  const ctx = useSelectContext();
  const display = () => {
    const v = ctx.value();
    return v ? v : (props.placeholder ?? '');
  };
  return (
    <span class="block truncate text-left" classList={{ 'text-[rgb(var(--color-text-tertiary))]': !ctx.value() }}>
      {display()}
    </span>
  );
};

export interface SelectContentProps {
  class?: string;
  children: JSX.Element;
}

/** 下拉内容容器，绝对定位、圆角、阴影 */
export const SelectContent: Component<SelectContentProps> = (props) => {
  const ctx = useSelectContext();
  return (
    <Show when={ctx.open()}>
      <div
        ref={(el) => { ctx.contentRef.current = el; }}
        id={ctx.triggerId() ? `${ctx.triggerId()}-listbox` : undefined}
        role="listbox"
        class={`absolute z-50 mt-1 max-h-60 w-full min-w-[8rem] overflow-auto rounded-md border border-[rgb(var(--color-border))] bg-[rgb(var(--color-bg-primary))] py-1 shadow-lg animate-fade-in ${props.class ?? ''}`}
      >
        {props.children}
      </div>
    </Show>
  );
};

export interface SelectItemProps {
  value: string;
  class?: string;
  children: JSX.Element;
}

/** 单个选项，点击选中并关闭 */
export const SelectItem: Component<SelectItemProps> = (props) => {
  const ctx = useSelectContext();
  const isSelected = () => ctx.value() === props.value;

  return (
    <div
      role="option"
      aria-selected={isSelected()}
      tabIndex={-1}
      class={`relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-[rgb(var(--color-bg-tertiary))] focus:bg-[rgb(var(--color-bg-tertiary))] ${props.class ?? ''}`}
      classList={{ 'bg-[rgb(var(--color-bg-tertiary))]': isSelected() }}
      onClick={() => {
        ctx.onValueChange(props.value);
        ctx.setOpen(false);
      }}
    >
      {props.children}
    </div>
  );
};

/** 可选：分组标签，与 shadcn SelectLabel 一致 */
export interface SelectLabelProps {
  class?: string;
  children: JSX.Element;
}

export const SelectLabel: Component<SelectLabelProps> = (props) => (
  <div class={`px-2 py-1.5 text-xs font-medium text-[rgb(var(--color-text-tertiary))] ${props.class ?? ''}`}>
    {props.children}
  </div>
);

/** 可选：分组容器 */
export interface SelectGroupProps {
  class?: string;
  children: JSX.Element;
}

export const SelectGroup: Component<SelectGroupProps> = (props) => (
  <div class={props.class}>{props.children}</div>
);
