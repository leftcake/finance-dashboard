'use client';
import { useEffect, useState } from 'react';
import { formatCurrency } from '@/lib/utils';

type Item = { id: string; name: string; amount: number; category: string; day: number; active: boolean };
type Budget = { id: string; month: string; category: string; amount: number };
const label = (c: string) => c === 'expense' ? '支出' : c === 'savings' ? '储蓄' : '收入';

export default function BudgetRecurring({ month, expense, savings }: { month: string; expense: number; savings: number }) {
  const [budgets, setBudgets] = useState<Budget[]>([]); const [items, setItems] = useState<Item[]>([]);
  const [budgetAmount, setBudgetAmount] = useState(''); const [budgetCat, setBudgetCat] = useState('expense');
  const [name, setName] = useState(''); const [amount, setAmount] = useState(''); const [day, setDay] = useState('1'); const [editingId, setEditingId] = useState<string | null>(null);
  const load = async () => { const [b, r] = await Promise.all([fetch('/api/budgets'), fetch('/api/recurring')]); setBudgets(await b.json()); setItems(await r.json()); };
  useEffect(() => { load(); }, []);
  const saveBudget = async () => { if (!budgetAmount) return; await fetch('/api/budgets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ month, category: budgetCat, amount: Number(budgetAmount) }) }); setBudgetAmount(''); load(); };
  const saveItem = async () => { if (!name || !amount) return; await fetch('/api/recurring', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: editingId ?? undefined, name, amount: Number(amount), category: 'expense', day: Number(day) }) }); setName(''); setAmount(''); setDay('1'); setEditingId(null); load(); };
  const remove = async (url: string) => { if (!confirm('确定删除吗？')) return; await fetch(url, { method: 'DELETE' }); load(); };
  const current = budgets.filter((b) => b.month === month);
  return <div id="budget" className="mb-6 grid gap-6 lg:grid-cols-2">
    <section className="card"><div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">Monthly budget</h2><span className="text-xs text-[var(--text-secondary)]">{month}</span></div>
      <div className="flex flex-wrap gap-2"><select value={budgetCat} onChange={e => setBudgetCat(e.target.value)} className="h-9 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 text-sm"><option value="expense">支出</option><option value="savings">储蓄</option></select><input value={budgetAmount} onChange={e => setBudgetAmount(e.target.value)} type="number" placeholder="预算金额" className="h-9 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 text-sm"/><button onClick={saveBudget} className="rounded bg-[var(--text-primary)] px-3 text-xs text-[var(--bg-primary)]">保存预算</button></div>
      <div className="mt-4 space-y-3">{current.map(b => { const used = b.category === 'expense' ? expense : savings; const pct = Math.min(100, used / b.amount * 100); return <div key={b.id}><div className="flex justify-between text-sm"><span>{label(b.category)}</span><span>{formatCurrency(used)} / {formatCurrency(b.amount)} <button onClick={() => remove(`/api/budgets?id=${b.id}`)} className="ml-2 text-xs text-red-600">删除</button></span></div><div className="mt-1 h-2 rounded bg-[var(--bg-secondary)]"><div className={`h-2 rounded ${pct >= 100 ? 'bg-red-500' : 'bg-[#378ADD]'}`} style={{ width: `${pct}%` }}/></div></div> })}</div>
    </section>
    <section id="recurring" className="card"><h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">Fixed monthly expenses</h2><div className="grid grid-cols-2 gap-2"><input value={name} onChange={e => setName(e.target.value)} placeholder="名称，如房租" className="h-9 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 text-sm"/><input value={amount} onChange={e => setAmount(e.target.value)} type="number" placeholder="金额" className="h-9 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 text-sm"/><input value={day} onChange={e => setDay(e.target.value)} type="number" min="1" max="31" placeholder="每月几号" className="h-9 rounded border border-[var(--border)] bg-[var(--bg-primary)] px-2 text-sm"/><button onClick={saveItem} className="rounded bg-[var(--text-primary)] px-3 text-xs text-[var(--bg-primary)]">{editingId ? '保存修改' : '添加固定开销'}</button></div><div className="mt-4 space-y-2">{items.map(i => <div key={i.id} className="flex items-center justify-between rounded bg-[var(--bg-secondary)] px-3 py-2 text-sm"><span>{i.name} · 每月{i.day}日</span><span>{formatCurrency(i.amount)} <button onClick={() => { setEditingId(i.id); setName(i.name); setAmount(String(i.amount)); setDay(String(i.day)); }} className="ml-2 text-xs text-[#378ADD]">编辑</button><button onClick={() => remove(`/api/recurring?id=${i.id}`)} className="ml-2 text-xs text-red-600">删除</button></span></div>)}</div></section>
  </div>;
}
