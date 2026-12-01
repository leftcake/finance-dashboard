'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Metrics from '@/components/Metrics';
import TransactionForm from '@/components/TransactionForm';
import Charts from '@/components/Charts';
import TopToast from '@/components/TopToast';
import TransactionList from '@/components/TransactionList';
import Goals from '@/components/Goals';
import ShortcutSetup from '@/components/ShortcutSetup';
import BudgetRecurring from '@/components/BudgetRecurring';
import { Transaction, Goal, type TransactionSaveInput } from '@/lib/types';
import { logoutSession } from '@/lib/auth';
import {
  loadTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  deleteTransactions,
  loadGoals,
  addGoal,
  deleteGoal,
} from '@/lib/database';
import {
  getAvailableMonths,
  filterByMonth,
  calculateMetrics,
  calculateAccumulatedBalance,
  prepareMonthlyChartData,
  prepareMonthlyInvestmentChartData,
  prepareBreakdownData,
  prepareBreakdownDataAllCategories,
} from '@/lib/utils';

export interface DashboardUser {
  id: string;
  email: string;
  username?: string | null;
}

export default function DashboardClient({ user }: { user: DashboardUser }) {
  const router = useRouter();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [addTransactionToast, setAddTransactionToast] = useState<string | null>(null);
  const toastClearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadUserData = useCallback(async () => {
    try {
      const txPromise = loadTransactions();
      const goalsPromise = loadGoals();
      const loadedTxs = await txPromise;
      setTransactions(loadedTxs);
      const months = getAvailableMonths(loadedTxs);
      setAvailableMonths(months);
      if (months.length > 0) {
        setSelectedMonth(months[0]);
      }
      setLoading(false);
      goalsPromise
        .then((loadedGoals) => setGoals(loadedGoals))
        .catch(() => setGoals([]));
    } catch {
      setTransactions([]);
      setGoals([]);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    loadUserData();
  }, [user.id, loadUserData]);

  useEffect(() => {
    return () => {
      if (toastClearRef.current) clearTimeout(toastClearRef.current);
    };
  }, []);

  const handleLogout = async () => {
    await logoutSession();
    router.replace('/login');
  };

  const filteredTransactions = filterByMonth(transactions, selectedMonth);
  const metrics = calculateMetrics(filteredTransactions);
  const accumulatedBalance = calculateAccumulatedBalance(transactions, selectedMonth);
  const chartMonths = availableMonths.slice(0, 6).reverse();
  const monthlyDataAll = prepareMonthlyChartData(transactions, chartMonths);
  const monthlyDataInvestment = prepareMonthlyInvestmentChartData(transactions, chartMonths);
  const breakdownDataAll = prepareBreakdownDataAllCategories(filteredTransactions);
  const investmentMonthTxs = filteredTransactions.filter((t) => t.isInvestment);
  const invMonthMetrics = calculateMetrics(investmentMonthTxs);
  const breakdownDataInvestment = prepareBreakdownData(
    invMonthMetrics.income,
    invMonthMetrics.expense,
    invMonthMetrics.savings,
    invMonthMetrics.investment
  );
  const viewingMonthLabel = selectedMonth
    ? new Date(selectedMonth + '-01').toLocaleDateString('en-SG', {
        month: 'long',
        year: 'numeric',
      })
    : '';

  const handleAddTransaction = async (tx: TransactionSaveInput) => {
    const newTx = await addTransaction(tx);
    if (newTx) {
      setTransactions((prev) => {
        const next = [newTx, ...prev];
        setAvailableMonths(getAvailableMonths(next));
        return next;
      });
      if (toastClearRef.current) clearTimeout(toastClearRef.current);
      setAddTransactionToast('已添加记账');
      toastClearRef.current = setTimeout(() => {
        setAddTransactionToast(null);
        toastClearRef.current = null;
      }, 1000);
      loadGoals()
        .then((nextGoals) => setGoals(nextGoals))
        .catch(() => {
          /* keep existing goals when refresh fails */
        });
    }
  };

  const handleUpdateTransaction = async (
    id: string,
    data: TransactionSaveInput
  ): Promise<boolean> => {
    if (!data.desc?.trim() || data.amt <= 0) {
      alert('Description and a positive amount are required.');
      return false;
    }
    const updated = await updateTransaction(id, data);
    if (!updated) {
      alert('Could not save changes.');
      return false;
    }
    setTransactions((prev) => {
      const next = prev.map((t) => (t.id === id ? updated : t));
      setAvailableMonths(getAvailableMonths(next));
      return next;
    });
    setGoals(await loadGoals());
    return true;
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!confirm('Delete this transaction?')) return;
    const success = await deleteTransaction(id);
    if (success) {
      setTransactions((t) => {
        const next = t.filter((x) => x.id !== id);
        setAvailableMonths(getAvailableMonths(next));
        return next;
      });
      setGoals(await loadGoals());
    }
  };

  const handleDeleteTransactions = async (ids: string[]): Promise<boolean> => {
    const success = await deleteTransactions(ids);
    if (!success) {
      alert('删除失败，请稍后重试。');
      return false;
    }
    setTransactions((current) => {
      const next = current.filter((transaction) => !ids.includes(transaction.id));
      setAvailableMonths(getAvailableMonths(next));
      return next;
    });
    setGoals(await loadGoals());
    return true;
  };

  const handleDeleteCurrentMonth = async () => {
    if (!selectedMonth || filteredTransactions.length === 0) return;
    const monthLabel = new Date(`${selectedMonth}-01`).toLocaleDateString('zh-SG', {
      month: 'long',
      year: 'numeric',
    });
    if (!confirm(`确定要删除 ${monthLabel} 的全部 ${filteredTransactions.length} 条记账吗？此操作无法撤销。`)) {
      return;
    }
    await handleDeleteTransactions(filteredTransactions.map((transaction) => transaction.id));
  };

  const handleExportCurrentMonth = () => {
    if (!selectedMonth || filteredTransactions.length === 0) {
      alert('当前月份没有可导出的记账。');
      return;
    }

    const headers = ['日期', '说明', '分类', '金额', '投资', '记录时间'];
    const categoryLabels: Record<string, string> = {
      income: '收入',
      expense: '支出',
      savings: '储蓄',
    };
    const escapeCsv = (value: string | number) => {
      const text = String(value).replace(/"/g, '""');
      return /[",\n]/.test(text) ? `"${text}"` : text;
    };
    const rows = filteredTransactions.map((transaction) => [
      transaction.date,
      transaction.desc,
      categoryLabels[transaction.cat] ?? transaction.cat,
      transaction.amt.toFixed(2),
      transaction.isInvestment ? '是' : '否',
      transaction.createdAt,
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `finance-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddGoal = async (name: string, target: number) => {
    const newGoal = await addGoal(name, target);
    if (newGoal) {
      setGoals((g) => [newGoal, ...g]);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    if (!confirm('Remove this goal?')) return;
    const success = await deleteGoal(id);
    if (success) {
      setGoals((g) => g.filter((x) => x.id !== id));
    }
  };

  if (loading) {
    return (
      <div className="container-custom flex min-h-screen items-center justify-center">
        <div className="text-[var(--text-secondary)]">Loading...</div>
      </div>
    );
  }

  return (
    <>
      <TopToast message={addTransactionToast} />
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-[var(--border)] bg-[var(--bg-primary)] px-4 py-6 md:flex">
        <div className="mb-8 px-3">
          <div className="text-base font-semibold text-[var(--text-primary)]">Finance Dashboard</div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">Personal finance</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 text-sm">
          <a href="#top" className="rounded-lg px-3 py-2.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]">总览</a>
          <a href="#history" className="rounded-lg px-3 py-2.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]">Transaction History</a>
          <a href="#budget" className="rounded-lg px-3 py-2.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]">Budget</a>
          <a href="#recurring" className="rounded-lg px-3 py-2.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]">Fixed monthly expenses</a>
        </nav>
        <div className="border-t border-[var(--border)] px-3 pt-4 text-xs text-[var(--text-secondary)]">
          {user.username || user.email.split('@')[0]}
        </div>
      </aside>
      <div className="container-custom pb-24 md:ml-60 md:max-w-none md:px-8 md:pb-12 lg:px-12">
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-[var(--border)] bg-[var(--bg-primary)]/95 px-2 py-2 text-xs backdrop-blur md:hidden">
        <a href="#top" className="px-3 py-1.5 text-[var(--text-secondary)]">总览</a>
        <a href="#history" className="px-3 py-1.5 text-[var(--text-secondary)]">记录</a>
        <a href="#budget" className="px-3 py-1.5 text-[var(--text-secondary)]">预算</a>
        <a href="#recurring" className="px-3 py-1.5 text-[var(--text-secondary)]">固定开销</a>
      </nav>
      <div id="top">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-medium">Finance Dashboard</h1>
          <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Welcome back, {user.username || user.email.split('@')[0]}
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            <span className="text-xs text-[var(--text-secondary)]">Viewing</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-9 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] px-2.5 text-sm text-[var(--text-primary)] sm:w-auto sm:min-w-[12rem] sm:flex-none"
            >
              {availableMonths.map((month) => (
                <option key={month} value={month}>
                  {new Date(month).toLocaleDateString('en-SG', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleDeleteCurrentMonth}
            disabled={filteredTransactions.length === 0}
            className="h-9 w-full rounded-md border border-red-200 bg-[var(--bg-secondary)] px-3 py-1.5 text-sm text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            删除本月记账
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] px-3 py-1.5 text-sm text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tertiary)] sm:w-auto"
          >
            Logout
          </button>
        </div>
      </div>

      <TransactionForm goals={goals} onAdd={handleAddTransaction} />
      <ShortcutSetup />
      <Metrics {...metrics} accumulatedBalance={accumulatedBalance} />
      <BudgetRecurring month={selectedMonth} expense={metrics.expense} savings={metrics.savings} />

      <div id="history" className="card mb-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
            Transaction history
          </div>
          <button
            type="button"
            onClick={handleExportCurrentMonth}
            disabled={filteredTransactions.length === 0}
            className="rounded-md border border-[var(--border)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-tertiary)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            导出本月 CSV
          </button>
        </div>
        <TransactionList
          transactions={filteredTransactions}
          goals={goals}
          onDelete={handleDeleteTransaction}
          onDeleteMany={handleDeleteTransactions}
          onUpdate={handleUpdateTransaction}
        />
      </div>

      <Goals goals={goals} onAdd={handleAddGoal} onDelete={handleDeleteGoal} />

      <Charts
        monthlyDataAll={monthlyDataAll}
        breakdownDataAll={breakdownDataAll}
        monthlyDataInvestment={monthlyDataInvestment}
        breakdownDataInvestment={breakdownDataInvestment}
        viewingMonthLabel={viewingMonthLabel}
      />
      </div>
    </div>
    </>
  );
}
