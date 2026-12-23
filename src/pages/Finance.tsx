import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, CreditCard, DollarSign, FileText } from 'lucide-react';
import { ModulePageHeader } from '../components/common/ModulePageHeader';
import { ChartOfAccountsWorkspace } from '../components/finance/ChartOfAccountsWorkspace';
import { FinanceDashboardWidget } from '../components/finance/FinanceDashboardWidget';
import { FinancialTransactionsLedger } from '../components/finance/FinancialTransactionsLedger';
import { StudentFeeCollectionWorkspace } from '../components/finance/StudentFeeCollectionWorkspace';
import { useAppStore } from '../store/useAppStore';
import { useAuthStore } from '../store/useAuthStore';

type FinanceTab = 'ledger' | 'fees' | 'accounts';

const Finance: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeRole = useAuthStore((s) => s.activeRole);
  const isTeacherOnly = activeRole === 'teacher';
  const resolveTab = (raw: string | null): FinanceTab => {
    if (isTeacherOnly) return 'fees';
    if (raw === 'fees' || raw === 'accounts') return raw;
    return 'ledger';
  };

  const [activeTab, setActiveTab] = useState<FinanceTab>(() =>
    resolveTab(searchParams.get('tab'))
  );
  const isBn = useAppStore((s) => s.language === 'bn');

  useEffect(() => {
    setActiveTab(resolveTab(searchParams.get('tab')));
  }, [searchParams, isTeacherOnly]);

  const handleTabChange = (next: FinanceTab) => {
    setActiveTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  return (
    <div className="space-y-4">
      <ModulePageHeader
        icon={<DollarSign className="w-5 h-5 text-indigo-600" />}
        title={isBn ? 'অর্থ ও হিসাব ব্যবস্থাপনা' : 'Finance & Accounts'}
        subtitle={
          isBn
            ? 'দৈনিক আয়-ব্যয় ভাউচার খতিয়ান, শিক্ষার্থী ফি কালেকশন ও মানি রিসিপ্ট এবং ডাবল-এন্ট্রি চার্ট অব অ্যাকাউন্টস।'
            : 'Daily income-expense voucher ledger, student fee billing & money receipts, and double-entry Chart of Accounts.'
        }
        tabs={
          <div className="flex items-center gap-1.5">
            {!isTeacherOnly && (
              <button
                type="button"
                onClick={() => handleTabChange('ledger')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'ledger'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? 'লেনদেন ও ভাউচার লেজার' : 'Voucher Ledger'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleTabChange('fees')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'fees'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span>{isBn ? 'শিক্ষার্থী ফি ও বকেয়া আদায়' : 'Student Fees & Dues'}</span>
            </button>

            {!isTeacherOnly && (
              <button
                type="button"
                onClick={() => handleTabChange('accounts')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'accounts'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>{isBn ? 'চার্ট অব অ্যাকাউন্টস ও রেওয়ামিল' : 'Chart of Accounts'}</span>
              </button>
            )}
          </div>
        }
      />

      {!isTeacherOnly && <FinanceDashboardWidget />}

      {activeTab === 'ledger' && <FinancialTransactionsLedger />}
      {activeTab === 'fees' && <StudentFeeCollectionWorkspace />}
      {activeTab === 'accounts' && <ChartOfAccountsWorkspace />}
    </div>
  );
};

export default Finance;
