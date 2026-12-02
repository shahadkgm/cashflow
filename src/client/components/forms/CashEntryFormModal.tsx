import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  categoriesListQueryOptions,
  partiesListQueryOptions,
  useCashMutations,
} from '@/client/queries/financeQueries'
import type { CashEntryDTO, CashEntryType } from '@/shared/types/finance'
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

export function CashEntryFormModal({
  open,
  onClose,
  defaultType = 'cash_in',
  editingEntry,
}: {
  open: boolean
  onClose: () => void
  defaultType?: CashEntryType
  editingEntry?: CashEntryDTO | null
}) {
  const { data: categories = [] } = useQuery(categoriesListQueryOptions('cashbook'))
  const { data: partiesData } = useQuery(
    partiesListQueryOptions({ type: 'all', includeArchived: false }),
  )
  const { createEntry, updateEntry } = useCashMutations()

  const [type, setType] = useState<CashEntryType>(defaultType)
  const [amountRupees, setAmountRupees] = useState('')
  const [dateKey, setDateKey] = useState(getTodayISTDateKey())
  const [categoryName, setCategoryName] = useState('General')
  const [description, setDescription] = useState('')
  const [partyId, setPartyId] = useState('')
  const [syncToKhata, setSyncToKhata] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parties = partiesData?.parties ?? []

  useEffect(() => {
    if (!open) return
    setError(null)
    if (editingEntry) {
      setType(editingEntry.type)
      setAmountRupees(paiseToRupeesString(editingEntry.amountPaise))
      setDateKey(editingEntry.dateKey)
      setCategoryName(editingEntry.categoryName)
      setDescription(editingEntry.description)
      setPartyId(editingEntry.partyId ?? '')
      setSyncToKhata(editingEntry.linkedSourceType === 'khata')
    } else {
      setType(defaultType)
      setAmountRupees('')
      setDateKey(getTodayISTDateKey())
      setCategoryName(categories[0]?.name ?? 'General')
      setDescription('')
      setPartyId('')
      setSyncToKhata(false)
    }
  }, [open, editingEntry, defaultType])

  const isPending = createEntry.isPending || updateEntry.isPending

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const paise = tryRupeesToPaise(amountRupees)
    if (paise === null || paise <= 0) {
      setError('Please enter a valid positive amount')
      return
    }
    if (syncToKhata && !partyId) {
      setError('Select a linked party to sync with KhataBook')
      return
    }

    const matchedCat = categories.find((c) => c.name === categoryName)

    try {
      if (editingEntry) {
        await updateEntry.mutateAsync({
          id: editingEntry.id,
          type,
          amountPaise: paise,
          dateKey,
          categoryId: matchedCat?.id ?? null,
          categoryName,
          description,
          partyId: partyId || null,
          syncToKhata: Boolean(partyId && syncToKhata),
        })
        toast.success('CashBook entry updated')
      } else {
        await createEntry.mutateAsync({
          type,
          amountPaise: paise,
          dateKey,
          categoryId: matchedCat?.id ?? null,
          categoryName,
          description,
          partyId: partyId || null,
          syncToKhata: Boolean(partyId && syncToKhata),
        })
        toast.success(
          type === 'cash_in' ? 'Cash In recorded' : 'Cash Out recorded',
        )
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
      title={editingEntry ? 'Edit CashBook Entry' : type === 'cash_in' ? 'Cash In' : 'Cash Out'}
      subtitle="Track daily cash, UPI, bank, and card inflow/outflow."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setType('cash_in')}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              type === 'cash_in'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            + Cash In
          </button>
          <button
            type="button"
            onClick={() => setType('cash_out')}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
              type === 'cash_out'
                ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            - Cash Out
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="cash-amount"
            label="Amount (INR)"
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <InputField
            id="cash-date"
            label="Date"
            type="date"
            required
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
          />
        </div>

        <SelectField
          id="cash-category"
          label="Category"
          value={categoryName}
          onChange={(e) => setCategoryName(e.target.value)}
        >
          {categories.length === 0 ? (
            <option value="General">General</option>
          ) : (
            categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))
          )}
        </SelectField>

        <SelectField
          id="cash-party"
          label="Linked Party (optional)"
          value={partyId}
          onChange={(e) => {
            setPartyId(e.target.value)
            if (!e.target.value) setSyncToKhata(false)
          }}
        >
          <option value="">None</option>
          {parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.type})
            </option>
          ))}
        </SelectField>

        {partyId && (
          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/40 cursor-pointer">
            <input
              type="checkbox"
              checked={syncToKhata}
              onChange={(e) => setSyncToKhata(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#5537EE] focus:ring-[#5537EE]"
            />
            <span>
              <strong className="block font-medium text-slate-800 dark:text-slate-200">
                Also record in Party Khata ({type === 'cash_in' ? 'You Got' : 'You Gave'})
              </strong>
              <span className="text-slate-500 dark:text-slate-400">
                Updates the selected party&apos;s balance without double-counting.
              </span>
            </span>
          </label>
        )}

        <TextareaField
          id="cash-desc"
          label="Description"
          placeholder="What was this cash movement for?"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={type === 'cash_in' ? 'success' : 'danger'}
            loading={isPending}
          >
            {editingEntry ? 'Update Entry' : 'Save Cash Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
