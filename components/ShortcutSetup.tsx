'use client';

import { useState } from 'react';

export default function ShortcutSetup() {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);

  const generateToken = async () => {
    if (!confirm('生成新 Token 后，旧的 iPhone 快捷指令 Token 会立即失效。继续吗？')) return;
    setBusy(true);
    const response = await fetch('/api/shortcut/token', { method: 'POST' });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) {
      alert(data.error ?? '生成失败');
      return;
    }
    setToken(data.shortcutToken);
  };

  const copyToken = async () => {
    await navigator.clipboard.writeText(token);
    alert('Token 已复制，请粘贴到 iPhone 快捷指令的 Authorization 字段。');
  };

  return (
    <div className="card mb-6">
      <div className="mb-1 text-sm font-medium">iPhone 快捷记账</div>
      <p className="mb-3 text-xs text-[var(--text-secondary)]">
        生成一次 Token 后，可在锁屏快捷指令中直接记录支出或储蓄。Token 只显示在生成后，请妥善保存。
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={generateToken} disabled={busy} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs disabled:opacity-50">
          {busy ? '生成中…' : token ? '重新生成 Token' : '生成快捷指令 Token'}
        </button>
        {token && (
          <button type="button" onClick={copyToken} className="rounded-md bg-[var(--text-primary)] px-3 py-1.5 text-xs text-[var(--bg-primary)]">
            复制 Token
          </button>
        )}
      </div>
      {token && <code className="mt-3 block break-all rounded bg-[var(--bg-secondary)] p-2 text-[10px]">{token}</code>}
    </div>
  );
}
