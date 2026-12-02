import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  categoriesListQueryOptions,
  useIncomeExpenseMutations,
} from '@/client/queries/financeQueries'
import {
  RECURRING_INTERVALS,
  type RecurringInterval,
} from '@/shared/constants/finance'
import type { ExpenseEntryDTO, IncomeEntryDTO } from '@/shared/types/finance'
import { getTodayISTDateKey } from '@/shared/utils/date'
import { paiseToRupeesString, tryRupeesToPaise } from '@/shared/utils/money'
import { Button } from '../ui/Button'
import {
  AmountInputField,
  InputField,
  SelectField,
  TextareaField,
} from '../ui/FormControls'
import { Modal } from '../ui/Modal'

export function IncomeExpenseFormModal({
  open,
  onClose,
  mode,
  editingIncome,
  editingExpense,
}: {
  open: boolean
  onClose: () => void
  mode: 'income' | 'expense'
  editingIncome?: IncomeEntryDTO | null
  editingExpense?: ExpenseEntryDTO | null
}) {
  const { data: categories = [] } = useQuery(categoriesListQueryOptions(mode))
  const { createIncome, updateIncome, createExpense, updateExpense } =
    useIncomeExpenseMutations()

  const [amountRupees, setAmountRupees] = useState('')
  const [dateKey, setDateKey] = useState(getTodayISTDateKey())
  const [categoryName, setCategoryName] = useState('')
  const [description, setDescription] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringInterval, setRecurringInterval] =
    useState<RecurringInterval>('monthly')
  const [syncToCashBook, setSyncToCashBook] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const editingItem = mode === 'income' ? editingIncome : editingExpense

  useEffect(() => {
    if (!open) return
    setError(null)
    if (mode === 'income' && editingIncome) {
      setAmountRupees(paiseToRupeesString(editingIncome.amountPaise))
      setDateKey(editingIncome.dateKey)
      setCategoryName(editingIncome.categoryName)
      setDescription(editingIncome.description)
      setSyncToCashBook(Boolean(editingIncome.linkedCashEntryId))
    } else if (mode === 'expense' && editingExpense) {
      setAmountRupees(paiseToRupeesString(editingExpense.amountPaise))
      setDateKey(editingExpense.dateKey)
      setCategoryName(editingExpense.categoryName)
      setDescription(editingExpense.description)
      setIsRecurring(editingExpense.isRecurring)
      setRecurringInterval(editingExpense.recurringInterval ?? 'monthly')
      setSyncToCashBook(Boolean(editingExpense.linkedCashEntryId))
    } else {
      setAmountRupees('')
      setDateKey(getTodayISTDateKey())
      setCategoryName(
        categories[0]?.name ?? (mode === 'income' ? 'Salary' : 'Food'),
      )
      setDescription('')
      setIsRecurring(false)
      setRecurringInterval('monthly')
      setSyncToCashBook(true)
    }
  }, [open, mode, editingIncome, editingExpense])

  useEffect(() => {
    if (open && !editingItem && !categoryName && categories[0]) {
      setCategoryName(categories[0].name)
    }
  }, [open, editingItem, categoryName, categories])

  const isPending =
    createIncome.isPending ||
    updateIncome.isPending ||
    createExpense.isPending ||
    updateExpense.isPending

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const paise = tryRupeesToPaise(amountRupees)
    if (paise === null || paise <= 0) {
      setError('Please enter a valid positive amount')
      return
    }
    const cat = categories.find((c) => c.name === categoryName)

    try {
      if (mode === 'income') {
        if (editingIncome) {
          await updateIncome.mutateAsync({
            id: editingIncome.id,
            amountPaise: paise,
            dateKey,
            categoryId: cat?.id ?? null,
            categoryName: categoryName || 'Other',
            description,
            syncToCashBook,
          })
          toast.success('Income entry updated')
        } else {
          await createIncome.mutateAsync({
            amountPaise: paise,
            dateKey,
            categoryId: cat?.id ?? null,
            categoryName: categoryName || 'Other',
            description,
            syncToCashBook,
          })
          toast.success('Income recorded')
        }
      } else {
        if (editingExpense) {
          await updateExpense.mutateAsync({
            id: editingExpense.id,
            amountPaise: paise,
            dateKey,
            categoryId: cat?.id ?? null,
            categoryName: categoryName || 'Other',
            description,
            isRecurring,
            recurringInterval: isRecurring ? recurringInterval : null,
            syncToCashBook,
          })
          toast.success('Expense entry updated')
        } else {
          await createExpense.mutateAsync({
            amountPaise: paise,
            dateKey,
            categoryId: cat?.id ?? null,
            categoryName: categoryName || 'Other',
            description,
            isRecurring,
            recurringInterval: isRecurring ? recurringInterval : null,
            syncToCashBook,
          })
          toast.success('Expense recorded')
        }
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingItem
          ? `Edit ${mode === 'income' ? 'Income' : 'Expense'}`
          : `Record ${mode === 'income' ? 'Income' : 'Expense'}`
      }
      subtitle={
        mode === 'income'
          ? 'Track salary, sales revenue, freelance earnings, and other income.'
          : 'Categorize spending and track recurring bills.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="ie-amount"
            label="Amount (INR)"
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <InputField
            id="ie-date"
            label="Date"
            type="date"
            required
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
          />
        </div>

        <SelectField
          id="ie-category"
          label="Category"
          value={categoryName}
          onChange={(e) => setCategoryName(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </SelectField>

        {mode === 'expense' && (
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <span>Recurring Expense (e.g. Rent, Subscriptions, Bills)</span>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#5537EE] focus:ring-[#5537EE]"
              />
            </label>
            {isRecurring && (
              <SelectField
                id="ie-recurring-interval"
                label="Billing Frequency"
                className="mt-2.5"
                value={recurringInterval}
                onChange={(e) =>
                  setRecurringInterval(e.target.value as RecurringInterval)
                }
              >
                {RECURRING_INTERVALS.map((interval) => (
                  <option key={interval} value={interval}>
                    {interval.charAt(0).toUpperCase() + interval.slice(1)}
                  </option>
                ))}
              </SelectField>
            )}
          </div>
        )}

        <TextareaField
          id="ie-desc"
          label="Description / Notes"
          placeholder={
            mode === 'income'
              ? 'Client name, invoice reference, or source'
              : 'Vendor, item, or expense memo'
          }
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40 cursor-pointer">
          <input
            type="checkbox"
            checked={syncToCashBook}
            onChange={(e) => setSyncToCashBook(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#5537EE] focus:ring-[#5537EE]"
          />
          <span>
            <strong className="block font-medium text-slate-800 dark:text-slate-200">
              Sync with CashBook ({mode === 'income' ? 'Cash In' : 'Cash Out'})
            </strong>
            <span className="text-slate-500 dark:text-slate-400">
              Updates your live cash balance automatically without double-counting.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={mode === 'income' ? 'success' : 'primary'}
            loading={isPending}
          >
            {editingItem
              ? 'Save Changes'
              : mode === 'income'
                ? 'Save Income'
                : 'Save Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
