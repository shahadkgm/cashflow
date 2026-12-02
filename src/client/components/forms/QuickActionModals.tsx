import { ArrowDownLeft, ArrowUpRight, BookOpen, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useUIStore } from '@/client/store/uiStore'
import { Modal } from '../ui/Modal'
import { CashEntryFormModal } from './CashEntryFormModal'
import { IncomeExpenseFormModal } from './IncomeExpenseFormModal'
import { KhataEntryFormModal } from './KhataEntryFormModal'
import { PartyFormModal } from './PartyFormModal'

export function QuickActionModals() {
  const { quickModal, closeQuickModal, openQuickModal } = useUIStore()
  const [incomeExpenseMode, setIncomeExpenseMode] = useState<'income' | 'expense' | null>(null)

  if (!quickModal && !incomeExpenseMode) return null

  return (
    <>
      <PartyFormModal
        open={quickModal?.kind === 'customer' || quickModal?.kind === 'supplier'}
        defaultType={quickModal?.kind === 'supplier' ? 'supplier' : 'customer'}
        onClose={closeQuickModal}
      />

      <KhataEntryFormModal
        open={quickModal?.kind === 'you_gave' || quickModal?.kind === 'you_got'}
        defaultType={quickModal?.kind === 'you_got' ? 'you_got' : 'you_gave'}
        fixedPartyId={quickModal?.preselectedPartyId}
        onClose={closeQuickModal}
      />

      <CashEntryFormModal
        open={quickModal?.kind === 'cash_in' || quickModal?.kind === 'cash_out'}
        defaultType={quickModal?.kind === 'cash_out' ? 'cash_out' : 'cash_in'}
        onClose={closeQuickModal}
      />

      <Modal
        open={quickModal?.kind === 'transaction'}
        onClose={closeQuickModal}
        title="Add Transaction"
        subtitle="Choose the ledger or cash flow entry type you want to record."
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => openQuickModal('cash_in')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-800 dark:hover:bg-emerald-950/30 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cash In
              </div>
              <div className="text-xs text-slate-500">Money received into CashBook</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openQuickModal('cash_out')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-rose-400 hover:bg-rose-50/50 dark:border-slate-800 dark:hover:bg-rose-950/30 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400">
              <ArrowUpRight className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cash Out
              </div>
              <div className="text-xs text-slate-500">Money paid out of CashBook</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openQuickModal('you_gave')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-[#5537EE] hover:bg-[#5537EE]/5 dark:border-slate-800 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#5537EE]/10 text-[#5537EE]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Khata — You Gave
              </div>
              <div className="text-xs text-slate-500">Credit given to customer / paid supplier</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openQuickModal('you_got')}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-800 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Khata — You Got
              </div>
              <div className="text-xs text-slate-500">Payment collected from party</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              closeQuickModal()
              setIncomeExpenseMode('income')
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-emerald-400 hover:bg-emerald-50/50 dark:border-slate-800 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Record Income
              </div>
              <div className="text-xs text-slate-500">Salary, business revenue, interest</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              closeQuickModal()
              setIncomeExpenseMode('expense')
            }}
            className="flex items-center gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-amber-400 hover:bg-amber-50/50 dark:border-slate-800 cursor-pointer"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
              <Receipt className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Record Expense
              </div>
              <div className="text-xs text-slate-500">Bills, food, rent, business spend</div>
            </div>
          </button>
        </div>
      </Modal>

      {incomeExpenseMode && (
        <IncomeExpenseFormModal
          open={Boolean(incomeExpenseMode)}
          mode={incomeExpenseMode}
          onClose={() => setIncomeExpenseMode(null)}
        />
      )}
    </>
  )
}
