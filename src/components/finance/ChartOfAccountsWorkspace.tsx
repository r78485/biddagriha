import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Lock,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useAppStore } from '../../store/useAppStore';
import { Account, FiscalPeriod } from '../../types/finance';
import { toBengaliNumber } from '../../utils/bengaliUtils';
import { generateId } from '../../utils/generateId';
import { exportInstitutionalTablePdf } from '../../utils/institutionalPrintPdf';
import { exportSecureSpreadsheet } from '../../utils/secureSpreadsheet';
import { toast } from '../../utils/toast';

export async function ensureDefaultChartOfAccounts(): Promise<void> {
  const count = await db.accounts.count();
  if (count === 0) {
    const defaults: Account[] = [
      { id: 'acc_cash', code: '1010', name: 'Cash in Hand', nameBn: 'হাতে নগদ তহবিল', type: 'asset' },
      { id: 'acc_bank', code: '1020', name: 'Institution Bank Account', nameBn: 'প্রতিষ্ঠান ব্যাংক হিসাব', type: 'asset', isBank: true },
      { id: 'acc_ar', code: '1200', name: 'Accounts Receivable (Students)', nameBn: 'শিক্ষার্থী প্রাপ্য হিসাব', type: 'asset' },
      { id: 'acc_advance', code: '2100', name: 'Student Advance Deposits', nameBn: 'শিক্ষার্থী অগ্রিম জমা', type: 'liability' },
      { id: 'acc_equity', code: '3000', name: 'General Institutional Fund', nameBn: 'সাধারণ প্রাতিষ্ঠানিক তহবিল', type: 'equity' },
      { id: 'acc_tuition', code: '4010', name: 'Tuition Fee Income', nameBn: 'মাসিক বেতন আয়', type: 'income' },
      { id: 'acc_admission', code: '4020', name: 'Admission & Session Fee Income', nameBn: 'ভর্তি ও সেশন ফি আয়', type: 'income' },
      { id: 'acc_exam_fee', code: '4030', name: 'Examination Fee Income', nameBn: 'পরীক্ষার ফি আয়', type: 'income' },
      { id: 'acc_hostel_income', code: '4200', name: 'Hostel & Boarding Fee Income', nameBn: 'হোস্টেল ও আবাসন ফি আয়', type: 'income' },
      { id: 'acc_payroll_expense', code: '5010', name: 'Staff Salary & Allowances', nameBn: 'শিক্ষক-কর্মচারী বেতন ও ভাতা ব্যয়', type: 'expense' },
      { id: 'acc_general_expense', code: '5020', name: 'General Operational Expense', nameBn: 'সাধারণ পরিচালন ও অফিস ব্যয়', type: 'expense' },
    ];
    await db.accounts.bulkPut(defaults);
  }

  const yr = new Date().getFullYear();
  const periodId = `fp_${yr}`;
  const existingPeriod = await db.fiscalPeriods.get(periodId);
  if (!existingPeriod) {
    await db.fiscalPeriods.put({
      id: periodId,
      name: `Fiscal Year ${yr}`,
      startDate: `${yr}-01-01`,
      endDate: `${yr}-12-31`,
      isClosed: false,
    });
  }
}

export const ChartOfAccountsWorkspace: React.FC = () => {
  const language = useAppStore((s) => s.language);
  const institution = useAppStore((s) => s.institution);
  const staff = useAppStore((s) => s.staff);
  const isBn = language === 'bn';
  const fmt = (v: string | number) => (isBn ? toBengaliNumber(v) : String(v));

  useEffect(() => {
    ensureDefaultChartOfAccounts().catch(console.error);
  }, []);

  const accounts =
    useLiveQuery(async () => {
      const list = await db.accounts.toArray();
      return list.sort((a, b) => a.code.localeCompare(b.code));
    }, []) || [];

  const periods =
    useLiveQuery(async () => {
      const list = await db.fiscalPeriods.toArray();
      return list.sort((a, b) => b.startDate.localeCompare(a.startDate));
    }, []) || [];

  const journals = useLiveQuery(() => db.journals.toArray(), []) || [];
  const journalLines = useLiveQuery(() => db.journalLines.toArray(), []) || [];

  const [subView, setSubView] = useState<'trial_balance' | 'accounts' | 'periods'>(
    'trial_balance'
  );

  // Account Modal
  const [isAccModalOpen, setIsAccModalOpen] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accCode, setAccCode] = useState('');
  const [accName, setAccName] = useState('');
  const [accNameBn, setAccNameBn] = useState('');
  const [accType, setAccType] = useState<Account['type']>('income');
  const [accIsBank, setAccIsBank] = useState(false);

  // Period Modal
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [pName, setPName] = useState('');
  const [pStart, setPStart] = useState(`${new Date().getFullYear()}-01-01`);
  const [pEnd, setPEnd] = useState(`${new Date().getFullYear()}-12-31`);

  const typeLabel = (t: Account['type']) => {
    const map: Record<Account['type'], [string, string]> = {
      asset: ['সম্পদ (Asset)', 'Asset'],
      liability: ['দায় (Liability)', 'Liability'],
      equity: ['মূলধন/তহবিল (Equity)', 'Equity'],
      income: ['আয় (Income)', 'Income'],
      expense: ['ব্যয় (Expense)', 'Expense'],
    };
    return isBn ? map[t][0] : map[t][1];
  };

  const trialBalance = useMemo(() => {
    const postedIds = new Set(
      journals.filter((j) => j.status === 'posted').map((j) => j.id)
    );
    const sums = new Map<string, { debitMinor: number; creditMinor: number }>();

    journalLines.forEach((line) => {
      if (!postedIds.has(line.journalId)) return;
      const cur = sums.get(line.accountId) || { debitMinor: 0, creditMinor: 0 };
      cur.debitMinor += line.debitMinor || 0;
      cur.creditMinor += line.creditMinor || 0;
      sums.set(line.accountId, cur);
    });

    let totalDebitMinor = 0;
    let totalCreditMinor = 0;

    const rows = accounts.map((acc) => {
      const s = sums.get(acc.id) || { debitMinor: 0, creditMinor: 0 };
      totalDebitMinor += s.debitMinor;
      totalCreditMinor += s.creditMinor;
      return {
        account: acc,
        debitBdt: s.debitMinor / 100,
        creditBdt: s.creditMinor / 100,
        netBdt: (s.debitMinor - s.creditMinor) / 100,
      };
    });

    return {
      rows,
      totalDebitBdt: totalDebitMinor / 100,
      totalCreditBdt: totalCreditMinor / 100,
      isBalanced: totalDebitMinor === totalCreditMinor,
    };
  }, [accounts, journals, journalLines]);

  const openAccModal = (acc?: Account) => {
    if (acc) {
      setEditingAccId(acc.id);
      setAccCode(acc.code);
      setAccName(acc.name);
      setAccNameBn(acc.nameBn || '');
      setAccType(acc.type);
      setAccIsBank(Boolean(acc.isBank));
    } else {
      setEditingAccId(null);
      setAccCode('');
      setAccName('');
      setAccNameBn('');
      setAccType('income');
      setAccIsBank(false);
    }
    setIsAccModalOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accCode.trim() || !accName.trim()) return;
    const dup = accounts.find(
      (a) => a.code === accCode.trim() && a.id !== editingAccId
    );
    if (dup) {
      toast.error(isBn ? 'এই হিসাব কোডটি ইতোমধ্যে ব্যবহৃত।' : 'Account code already exists.');
      return;
    }
    await db.accounts.put({
      id: editingAccId || generateId('acc_'),
      code: accCode.trim(),
      name: accName.trim(),
      nameBn: accNameBn.trim() || undefined,
      type: accType,
      isBank: accIsBank,
    });
    toast.success(isBn ? 'হিসাব খাত সংরক্ষিত হয়েছে।' : 'Account saved.');
    setIsAccModalOpen(false);
  };

  const handleDeleteAccount = async (acc: Account) => {
    const usedInLines = await db.journalLines.where('accountId').equals(acc.id).count();
    const usedInHeads = await db.feeHeads.where('accountId').equals(acc.id).count();
    if (usedInLines > 0 || usedInHeads > 0) {
      toast.error(
        isBn
          ? 'এই হিসাব খাতে লেনদেন বিদ্যমান থাকায় মুছে ফেলা যাবে না।'
          : 'Cannot delete account with existing journal entries or fee heads.'
      );
      return;
    }
    await db.accounts.delete(acc.id);
    toast.success(isBn ? 'হিসাব খাত মুছে ফেলা হয়েছে।' : 'Account deleted.');
  };

  const handleSavePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    const period: FiscalPeriod = {
      id: `fp_${pStart.slice(0, 4)}_${Date.now().toString().slice(-4)}`,
      name: pName.trim(),
      startDate: pStart,
      endDate: pEnd,
      isClosed: false,
    };
    await db.fiscalPeriods.put(period);
    toast.success(isBn ? 'অর্থবছর যুক্ত হয়েছে।' : 'Fiscal period created.');
    setIsPeriodModalOpen(false);
  };

  const handleExportTrialBalancePdf = async () => {
    await exportInstitutionalTablePdf({
      institution,
      staff,
      isBn,
      title: isBn
        ? 'ডাবল-এন্ট্রি রেওয়ামিল (Trial Balance) ও চার্ট অব অ্যাকাউন্টস'
        : 'Double-Entry Trial Balance & Chart of Accounts',
      columns: [
        { header: isBn ? 'কোড' : 'Code', align: 'center', width: '75px' },
        { header: isBn ? 'হিসাব খাতের নাম' : 'Account Title' },
        { header: isBn ? 'শ্রেণি' : 'Type', width: '125px' },
        { header: isBn ? 'ডেবিট (৳)' : 'Debit (BDT)', align: 'right', width: '115px' },
        { header: isBn ? 'ক্রেডিট (৳)' : 'Credit (BDT)', align: 'right', width: '115px' },
      ],
      rows: [
        ...trialBalance.rows.map((r) => [
          r.account.code,
          isBn ? r.account.nameBn || r.account.name : r.account.name,
          typeLabel(r.account.type),
          fmt(r.debitBdt.toFixed(2)),
          fmt(r.creditBdt.toFixed(2)),
        ]),
        [
          '',
          isBn ? 'সর্বমোট' : 'Total',
          '',
          fmt(trialBalance.totalDebitBdt.toFixed(2)),
          fmt(trialBalance.totalCreditBdt.toFixed(2)),
        ],
      ],
      filename: 'Trial_Balance_Report.pdf',
      leftSignLabel: isBn ? 'হিসাবরক্ষকের স্বাক্ষর' : 'Accountant',
    });
  };

  const handleExportTrialBalanceExcel = () => {
    const header = ['Account Code', 'Account Name', 'Account Name (BN)', 'Type', 'Debit (BDT)', 'Credit (BDT)'];
    const rows = trialBalance.rows.map((r) => [
      r.account.code,
      r.account.name,
      r.account.nameBn || '',
      r.account.type,
      r.debitBdt,
      r.creditBdt,
    ]);
    exportSecureSpreadsheet([header, ...rows], 'TrialBalance', 'Trial_Balance.xlsx');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setSubView('trial_balance')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'trial_balance' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            {isBn ? 'রেওয়ামিল (Trial Balance)' : 'Trial Balance'}
          </button>
          <button
            type="button"
            onClick={() => setSubView('accounts')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'accounts' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            {isBn
              ? `চার্ট অব অ্যাকাউন্টস (${fmt(accounts.length)})`
              : `Chart of Accounts (${accounts.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubView('periods')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
              subView === 'periods' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
            }`}
          >
            {isBn ? `অর্থবছর (${fmt(periods.length)})` : `Fiscal Periods (${periods.length})`}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {subView === 'trial_balance' && (
            <>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  trialBalance.isBalanced
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {trialBalance.isBalanced
                  ? isBn
                    ? 'ডেবিট ও ক্রেডিট সমতুল্য'
                    : 'Ledger Balanced'
                  : isBn
                  ? 'অসমতা বিদ্যমান'
                  : 'Imbalanced'}
              </span>
              <button
                type="button"
                onClick={handleExportTrialBalancePdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={handleExportTrialBalanceExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </>
          )}

          {subView === 'accounts' && (
            <button
              type="button"
              onClick={() => openAccModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'নতুন হিসাব খাত' : 'Add Account'}</span>
            </button>
          )}

          {subView === 'periods' && (
            <button
              type="button"
              onClick={() => {
                const yr = new Date().getFullYear() + 1;
                setPName(`Fiscal Year ${yr}`);
                setPStart(`${yr}-01-01`);
                setPEnd(`${yr}-12-31`);
                setIsPeriodModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{isBn ? 'নতুন অর্থবছর' : 'New Fiscal Period'}</span>
            </button>
          )}
        </div>
      </div>

      {subView === 'trial_balance' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-24">{isBn ? 'কোড' : 'Code'}</th>
                  <th className="py-2.5 px-3">{isBn ? 'হিসাব খাতের নাম' : 'Account Title'}</th>
                  <th className="py-2.5 px-3">{isBn ? 'শ্রেণি' : 'Category'}</th>
                  <th className="py-2.5 px-3 text-right">{isBn ? 'ডেবিট (৳)' : 'Debit (BDT)'}</th>
                  <th className="py-2.5 px-3 text-right">{isBn ? 'ক্রেডিট (৳)' : 'Credit (BDT)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trialBalance.rows.map((r) => (
                  <tr key={r.account.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold text-slate-700">
                      {r.account.code}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800">
                      {isBn ? r.account.nameBn || r.account.name : r.account.name}
                    </td>
                    <td className="py-2 px-3 text-slate-600">{typeLabel(r.account.type)}</td>
                    <td className="py-2 px-3 text-right font-mono">
                      {fmt(r.debitBdt.toLocaleString(undefined, { minimumFractionDigits: 2 }))}
                    </td>
                    <td className="py-2 px-3 text-right font-mono">
                      {fmt(r.creditBdt.toLocaleString(undefined, { minimumFractionDigits: 2 }))}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-bold text-slate-900">
                  <td className="py-2.5 px-3" colSpan={3}>
                    {isBn ? 'সর্বমোট রেওয়ামিল যোগফল' : 'Total Trial Balance'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                    ৳
                    {fmt(
                      trialBalance.totalDebitBdt.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                    ৳
                    {fmt(
                      trialBalance.totalCreditBdt.toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                      })
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'accounts' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">{isBn ? 'হিসাব কোড' : 'Code'}</th>
                  <th className="py-2.5 px-3">{isBn ? 'নাম (বাংলা)' : 'Name (BN)'}</th>
                  <th className="py-2.5 px-3">{isBn ? 'নাম (ইংরেজি)' : 'Name (EN)'}</th>
                  <th className="py-2.5 px-3">{isBn ? 'ধরন' : 'Type'}</th>
                  <th className="py-2.5 px-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3 font-mono font-bold">{acc.code}</td>
                    <td className="py-2 px-3 font-semibold text-slate-800">
                      {acc.nameBn || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{acc.name}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                        {typeLabel(acc.type)}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openAccModal(acc)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAccount(acc)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'periods' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{isBn ? 'অর্থবছরের নাম' : 'Fiscal Period'}</th>
                <th className="py-2.5 px-3">{isBn ? 'শুরুর তারিখ' : 'Start Date'}</th>
                <th className="py-2.5 px-3">{isBn ? 'সমাপ্তির তারিখ' : 'End Date'}</th>
                <th className="py-2.5 px-3 text-center">{isBn ? 'অবস্থা' : 'Status'}</th>
                <th className="py-2.5 px-3 text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periods.map((fp) => (
                <tr key={fp.id}>
                  <td className="py-2.5 px-3 font-bold text-slate-800">{fp.name}</td>
                  <td className="py-2.5 px-3 font-mono">{fmt(fp.startDate)}</td>
                  <td className="py-2.5 px-3 font-mono">{fmt(fp.endDate)}</td>
                  <td className="py-2.5 px-3 text-center">
                    {fp.isClosed ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                        {isBn ? 'বন্ধ (Closed)' : 'Closed'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                        {isBn ? 'চলমান (Open)' : 'Open'}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={async () => {
                        await db.fiscalPeriods.update(fp.id, { isClosed: !fp.isClosed });
                        toast.success(
                          isBn ? 'অর্থবছরের অবস্থা পরিবর্তিত হয়েছে' : 'Period status updated'
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
                    >
                      {fp.isClosed ? (
                        <>
                          <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{isBn ? 'পুনরায় খুলুন' : 'Reopen'}</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{isBn ? 'ক্লোজ করুন' : 'Close Period'}</span>
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Account Modal */}
      {isAccModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                <span>
                  {editingAccId
                    ? isBn
                      ? 'হিসাব খাত সম্পাদনা'
                      : 'Edit Account'
                    : isBn
                    ? 'নতুন হিসাব খাত যোগ করুন'
                    : 'New Chart Account'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAccModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'হিসাব কোড *' : 'Code *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={accCode}
                    onChange={(e) => setAccCode(e.target.value)}
                    placeholder="4050"
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'খাতের শ্রেণি' : 'Type'}
                  </label>
                  <select
                    value={accType}
                    onChange={(e) => setAccType(e.target.value as Account['type'])}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                  >
                    <option value="asset">{typeLabel('asset')}</option>
                    <option value="liability">{typeLabel('liability')}</option>
                    <option value="equity">{typeLabel('equity')}</option>
                    <option value="income">{typeLabel('income')}</option>
                    <option value="expense">{typeLabel('expense')}</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'খাতের নাম (ইংরেজি) *' : 'Account Name (EN) *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'খাতের নাম (বাংলা)' : 'Account Name (BN)'}
                  </label>
                  <input
                    type="text"
                    value={accNameBn}
                    onChange={(e) => setAccNameBn(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAccModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  {isBn ? 'সংরক্ষণ করুন' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fiscal Period Modal */}
      {isPeriodModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {isBn ? 'নতুন অর্থবছর তৈরি' : 'Create Fiscal Period'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPeriodModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePeriod} className="p-5 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {isBn ? 'অর্থবছরের নাম *' : 'Period Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'শুরুর তারিখ *' : 'Start Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={pStart}
                    onChange={(e) => setPStart(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {isBn ? 'সমাপ্তির তারিখ *' : 'End Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={pEnd}
                    onChange={(e) => setPEnd(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPeriodModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
                >
                  {isBn ? 'সংরক্ষণ করুন' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
