import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { usePartyMutations } from '@/client/queries/financeQueries'
import type { KhataEntryType, PartyDTO, PartyType } from '@/shared/types/finance'
import { paiseToRupeesString, rupeesToPaise } from '@/shared/utils/money'
import { Button } from '../ui/Button'
import {
  AmountInputField,
  InputField,
  SelectField,
  TextareaField,
} from '../ui/FormControls'
import { Modal } from '../ui/Modal'

export function PartyFormModal({
  open,
  onClose,
  defaultType = 'customer',
  editingParty,
}: {
  open: boolean
  onClose: () => void
  defaultType?: PartyType
  editingParty?: PartyDTO | null
}) {
  const { createParty, updateParty } = usePartyMutations()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [type, setType] = useState<PartyType>(defaultType)
  const [openingRupees, setOpeningRupees] = useState('0.00')
  const [openingDirection, setOpeningDirection] =
    useState<KhataEntryType>('you_gave')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (editingParty) {
      setName(editingParty.name)
      setPhone(editingParty.phone)
      setEmail(editingParty.email)
      setAddress(editingParty.address)
      setType(editingParty.type)
      setOpeningRupees(paiseToRupeesString(editingParty.openingBalancePaise))
      setOpeningDirection(editingParty.openingBalanceDirection)
      setNotes(editingParty.notes)
    } else {
      setName('')
      setPhone('')
      setEmail('')
      setAddress('')
      setType(defaultType)
      setOpeningRupees('0.00')
      setOpeningDirection(defaultType === 'customer' ? 'you_gave' : 'you_got')
      setNotes('')
    }
  }, [open, editingParty, defaultType])

  const isPending = createParty.isPending || updateParty.isPending

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      setError('Party name must be at least 2 characters')
      return
    }
    let paise: number
    try {
      paise = rupeesToPaise(openingRupees.trim() ? openingRupees : '0')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Opening balance must be a valid non-negative rupee amount',
      )
      return
    }
    if (paise < 0) {
      setError('Opening balance must be a valid non-negative rupee amount')
      return
    }

    try {
      if (editingParty) {
        await updateParty.mutateAsync({
          id: editingParty.id,
          name: trimmedName,
          phone,
          email,
          address,
          type,
          openingBalancePaise: paise,
          openingBalanceDirection: openingDirection,
          notes,
        })
        toast.success(`${trimmedName} updated`)
      } else {
        await createParty.mutateAsync({
          name: trimmedName,
          phone,
          email,
          address,
          type,
          openingBalancePaise: paise,
          openingBalanceDirection: openingDirection,
          notes,
        })
        toast.success(`${trimmedName} added to KhataBook`)
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save party')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingParty ? 'Edit Party' : `Add ${type === 'customer' ? 'Customer' : 'Supplier'}`}
      subtitle="Manage customer receivables and supplier payables accurately."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {(['customer', 'supplier'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t)
                if (!editingParty) {
                  setOpeningDirection(t === 'customer' ? 'you_gave' : 'you_got')
                }
              }}
              className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition cursor-pointer ${
                type === t
                  ? 'border-[#5537EE] bg-[#5537EE]/10 text-[#5537EE]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="party-name"
            label="Party Name"
            required
            placeholder="e.g. Sharma Traders"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <InputField
            id="party-phone"
            label="Phone Number"
            placeholder="e.g. 9876543210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <InputField
            id="party-email"
            label="Email (optional)"
            type="email"
            placeholder="party@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <InputField
            id="party-address"
            label="Address (optional)"
            placeholder="City, Area"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="party-opening"
            label="Opening Balance (₹)"
            value={openingRupees}
            onChange={(e) => setOpeningRupees(e.target.value)}
          />
          <SelectField
            id="party-opening-dir"
            label="Opening Balance Type"
            value={openingDirection}
            onChange={(e) => setOpeningDirection(e.target.value as KhataEntryType)}
          >
            <option value="you_gave">Cash Out — Receivable (They owe you)</option>
            <option value="you_got">Cash In — Payable (You owe them)</option>
          </SelectField>
        </div>

        <TextareaField
          id="party-notes"
          label="Notes"
          placeholder="Optional payment terms or remarks"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" loading={isPending}>
            {editingParty ? 'Save Changes' : 'Create Party'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
