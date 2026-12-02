import { useQuery } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  partiesListQueryOptions,
  useKhataMutations,
} from '@/client/queries/financeQueries'
import type { KhataEntryDTO, KhataEntryType } from '@/shared/types/finance'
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

export function KhataEntryFormModal({
  open,
  onClose,
  fixedPartyId,
  defaultType = 'you_gave',
  editingEntry,
}: {
  open: boolean
  onClose: () => void
  fixedPartyId?: string
  defaultType?: KhataEntryType
  editingEntry?: KhataEntryDTO | null
}) {
  const { data: partiesData } = useQuery(
    partiesListQueryOptions({ type: 'all', includeArchived: false }),
  )
  const { createEntry, updateEntry } = useKhataMutations()

  const [partyId, setPartyId] = useState(fixedPartyId ?? '')
  const [type, setType] = useState<KhataEntryType>(defaultType)
  const [amountRupees, setAmountRupees] = useState('')
  const [dateKey, setDateKey] = useState(getTodayISTDateKey())
  const [description, setDescription] = useState('')
  const [attachmentNote, setAttachmentNote] = useState('')
  const [syncToCashBook, setSyncToCashBook] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parties = partiesData?.parties ?? []

  useEffect(() => {
    if (!open) return
    setError(null)
    if (editingEntry) {
      setPartyId(editingEntry.partyId)
      setType(editingEntry.type)
      setAmountRupees(paiseToRupeesString(editingEntry.amountPaise))
      setDateKey(editingEntry.dateKey)
      setDescription(editingEntry.description)
      setAttachmentNote(editingEntry.attachmentNote)
      setSyncToCashBook(Boolean(editingEntry.linkedCashEntryId))
    } else {
      setPartyId(fixedPartyId ?? parties[0]?.id ?? '')
      setType(defaultType)
      setAmountRupees('')
      setDateKey(getTodayISTDateKey())
      setDescription('')
      setAttachmentNote('')
      setSyncToCashBook(false)
    }
  }, [open, editingEntry, fixedPartyId, defaultType])

  useEffect(() => {
    if (open && !editingEntry && !partyId && parties[0]) {
      setPartyId(fixedPartyId ?? parties[0].id)
    }
  }, [open, editingEntry, partyId, parties, fixedPartyId])

  const isPending = createEntry.isPending || updateEntry.isPending

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!partyId) {
      setError('Please select a party first')
      return
    }
    const paise = tryRupeesToPaise(amountRupees)
    if (paise === null || paise <= 0) {
      setError('Please enter a valid positive amount')
      return
    }

    try {
      if (editingEntry) {
        await updateEntry.mutateAsync({
          id: editingEntry.id,
          partyId,
          type,
          amountPaise: paise,
          dateKey,
          description,
          attachmentNote,
          syncToCashBook,
        })
        toast.success('Khata entry updated')
      } else {
        await createEntry.mutateAsync({
          partyId,
          type,
          amountPaise: paise,
          dateKey,
          description,
          attachmentNote,
          syncToCashBook,
        })
        toast.success(
          type === 'you_gave'
            ? 'Recorded "You Gave" entry'
            : 'Recorded "You Got" entry',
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
      title={editingEntry ? 'Edit Khata Entry' : 'Record Khata Entry'}
      subtitle="You Gave increases what they owe you. You Got reduces what they owe you."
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
            onClick={() => setType('you_gave')}
            className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
              type === 'you_gave'
                ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-xs font-semibold">You Gave (-)</div>
            <div className="text-[11px] opacity-80">Money given / credit sale</div>
          </button>
          <button
            type="button"
            onClick={() => setType('you_got')}
            className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
              type === 'you_got'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-xs font-semibold">You Got (+)</div>
            <div className="text-[11px] opacity-80">Payment received / credit taken</div>
          </button>
        </div>

        {!fixedPartyId && (
          <SelectField
            id="khata-party"
            label="Party"
            required
            value={partyId}
            onChange={(e) => setPartyId(e.target.value)}
          >
            <option value="">Select Customer or Supplier...</option>
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.type})
              </option>
            ))}
          </SelectField>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="khata-amount"
            label="Amount (INR)"
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <InputField
            id="khata-date"
            label="Transaction Date"
            type="date"
            required
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
          />
        </div>

        <InputField
          id="khata-attachment"
          label="Bill / Reference No. (optional)"
          placeholder="e.g. INV-104 or receipt ref"
          value={attachmentNote}
          onChange={(e) => setAttachmentNote(e.target.value)}
        />

        <TextareaField
          id="khata-desc"
          label="Description / Notes"
          placeholder="Item details or settlement remarks"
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
              Also update CashBook ({type === 'you_got' ? 'Cash In' : 'Cash Out'})
            </strong>
            <span className="text-slate-500 dark:text-slate-400">
              Linked safely so consolidated reports never double-count this transaction.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={type === 'you_got' ? 'success' : 'danger'}
            loading={isPending}
          >
            {editingEntry ? 'Update Entry' : 'Save Entry'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
