'use client';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';

/** Toast + panel bus: the original app's `toast()` / `openModal()` behaviour, kept as-is. */
export function toast(message: string, type: ToastKind = 'info') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('zik:toast', { detail: { message, type } }));
}

export type PanelName = 'drawer' | 'settings' | 'profile' | 'model' | 'auth';

export function openPanel(name: PanelName) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('zik:open', { detail: name }));
}

export function formatTime(ts: number | string | Date = Date.now()): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(ts: number | string | Date): string {
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today ' + formatTime(ts);
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday ' + formatTime(ts);
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}
