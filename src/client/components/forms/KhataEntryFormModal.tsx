import { useQuery } from '@tanstack/react-query'
import { Check, Edit2, Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  noteOptionsListQueryOptions,
  partiesListQueryOptions,
  useKhataMutations,
  useNoteOptionMutations,
} from '@/client/queries/financeQueries'
import type { KhataEntryDTO, KhataEntryType } from '@/shared/types/finance'
import { getTodayISTDateKey } from '@/shared/utils/date'
import {
  getInputDecimalPlaces,
  paiseToRupeesString,
  rupeesToPaise,
} from '@/shared/utils/money'
import { Button } from '../ui/Button'
import {
  AmountInputField,
  FieldLabel,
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
  const { data: noteOptions = [] } = useQuery(noteOptionsListQueryOptions())
  const { createEntry, updateEntry } = useKhataMutations()
  const { createOption, updateOption, deleteOption } = useNoteOptionMutations()

  const [partyId, setPartyId] = useState(fixedPartyId ?? '')
  const [type, setType] = useState<KhataEntryType>(defaultType)
  const [amountRupees, setAmountRupees] = useState('')
  const [dateKey, setDateKey] = useState(getTodayISTDateKey())
  const [description, setDescription] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const [optionMode, setOptionMode] = useState<'idle' | 'add' | 'edit'>('idle')
  const [optionDraft, setOptionDraft] = useState('')
  const [categorySearch, setCategorySearch] = useState('')

  const parties = partiesData?.parties ?? []
  const selectedOptionObj = noteOptions.find((o) => o.label === description) ?? null

  useEffect(() => {
    if (!open) return
    setError(null)
    setOptionMode('idle')
    setOptionDraft('')
    setCategorySearch('')
    if (editingEntry) {
      setPartyId(editingEntry.partyId)
      setType(editingEntry.type)
      setAmountRupees(
        paiseToRupeesString(
          editingEntry.amountPaise,
          editingEntry.decimalPlaces,
        ),
      )
      setDateKey(editingEntry.dateKey)
      setDescription(editingEntry.description)
      setNotes(editingEntry.notes ?? '')
    } else {
      setPartyId(fixedPartyId ?? parties[0]?.id ?? '')
      setType(defaultType)
      setAmountRupees('')
      setDateKey(getTodayISTDateKey())
      setDescription(noteOptions[0]?.label ?? '')
      setNotes('')
    }
  }, [open, editingEntry, fixedPartyId, defaultType])

  useEffect(() => {
    if (open && !editingEntry && !partyId && parties[0]) {
      setPartyId(fixedPartyId ?? parties[0].id)
    }
  }, [open, editingEntry, partyId, parties, fixedPartyId])

  useEffect(() => {
    if (open && !editingEntry && !description && noteOptions[0]) {
      setDescription(noteOptions[0].label)
    }
  }, [open, editingEntry, description, noteOptions])

  const isPending = createEntry.isPending || updateEntry.isPending
  const isOptionBusy =
    createOption.isPending || updateOption.isPending || deleteOption.isPending

  const handleSaveOption = async () => {
    const trimmed = optionDraft.trim()
    if (!trimmed) {
      setError('Please enter a category name')
      return
    }
    setError(null)
    try {
      if (optionMode === 'add') {
        const created = await createOption.mutateAsync({ label: trimmed })
        setDescription(created.label)
        toast.success(`Added "${created.label}"`)
      } else if (optionMode === 'edit' && selectedOptionObj) {
        const updated = await updateOption.mutateAsync({
          id: selectedOptionObj.id,
          label: trimmed,
        })
        setDescription(updated.label)
        toast.success(`Renamed to "${updated.label}"`)
      }
      setOptionMode('idle')
      setOptionDraft('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save option')
    }
  }

  const handleDeleteOption = async () => {
    if (!selectedOptionObj) return
    setError(null)
    try {
      await deleteOption.mutateAsync({ id: selectedOptionObj.id })
      toast.success(`Deleted "${selectedOptionObj.label}"`)
      const remaining = noteOptions.filter((o) => o.id !== selectedOptionObj.id)
      setDescription(remaining[0]?.label ?? '')
      setOptionMode('idle')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete option')
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!partyId) {
      setError('Please select a party first')
      return
    }
    let paise: number
    try {
      paise = rupeesToPaise(amountRupees)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Please enter a valid positive amount',
      )
      return
    }
    if (paise <= 0) {
      setError('Please enter a valid positive amount')
      return
    }
    if (!description.trim()) {
      setError('Please select or add a category')
      return
    }

    const decimalPlaces = getInputDecimalPlaces(amountRupees)
    try {
      if (editingEntry) {
        await updateEntry.mutateAsync({
          id: editingEntry.id,
          partyId,
          type,
          amountPaise: paise,
          decimalPlaces,
          dateKey,
          description: description.trim(),
          notes: notes.trim(),
          syncToCashBook: false,
        })
        toast.success('Entry updated')
      } else {
        await createEntry.mutateAsync({
          partyId,
          type,
          amountPaise: paise,
          decimalPlaces,
          dateKey,
          description: description.trim(),
          notes: notes.trim(),
          syncToCashBook: false,
        })
        toast.success(
          type === 'you_got' ? 'Debit recorded' : 'Credit recorded',
        )
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry')
    }
  }

  const COMMON_CATEGORY_SUGGESTIONS = [
    'Advance',
    'Bill Payment',
    'Commission',
    'Delivery',
    'Electricity',
    'Food',
    'Fuel',
    'Maintenance',
    'Material',
    'Other',
    'Purchase',
    'Refund',
    'Rent',
    'Salary',
    'Sales',
    'Transport',
  ]

  const existingLabelsLower = new Set(
    noteOptions.map((o) => o.label.trim().toLowerCase()),
  )
  const allSuggestions = Array.from(
    new Set([
      ...noteOptions.map((o) => o.label),
      ...COMMON_CATEGORY_SUGGESTIONS,
    ]),
  )
  const draftLower = optionDraft.trim().toLowerCase()
  const filteredSuggestions = (
    draftLower
      ? allSuggestions.filter(
          (s) =>
            s.toLowerCase().includes(draftLower) &&
            s.toLowerCase() !== draftLower,
        )
      : allSuggestions.filter(
          (s) => !existingLabelsLower.has(s.toLowerCase()),
        )
  ).slice(0, 8)

  // Keep any historical custom label visible if editing an older entry
  const hasCurrentInOptions = noteOptions.some((o) => o.label === description)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingEntry ? 'Edit Entry' : 'Record Debit / Credit'}
      subtitle="Debit (+) adds money received. Credit (-) records money paid."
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
            onClick={() => setType('you_got')}
            className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
              type === 'you_got'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-xs font-semibold">Debit (+)</div>
            <div className="text-[11px] opacity-80">Money received</div>
          </button>
          <button
            type="button"
            onClick={() => setType('you_gave')}
            className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
              type === 'you_gave'
                ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="text-xs font-semibold">Credit (-)</div>
            <div className="text-[11px] opacity-80">Money paid / given</div>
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
          <div className="min-w-0">
            <AmountInputField
              id="khata-amount"
              label="Amount (up to 4 decimals)"
              required
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <InputField
              id="khata-date"
              label="Date"
              type="date"
              required
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
            />
          </div>
        </div>

        {/* Dropdown with Add / Edit / Delete options */}
        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
            <FieldLabel label="Category" required htmlFor="khata-note-select" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                title="Add new category"
                onClick={() => {
                  setOptionMode('add')
                  setOptionDraft('')
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-[#5537EE] hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
              <button
                type="button"
                title="Edit selected category"
                disabled={!selectedOptionObj}
                onClick={() => {
                  if (!selectedOptionObj) return
                  setOptionMode('edit')
                  setOptionDraft(selectedOptionObj.label)
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Edit2 className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                title="Delete selected category"
                disabled={!selectedOptionObj || isOptionBusy}
                onClick={handleDeleteOption}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            </div>
          </div>

          {noteOptions.length > 3 ? (
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  id="khata-note-select"
                  type="text"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder={`Search categories (${description ? `selected: ${description}` : 'none selected'})...`}
                  className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-8 text-xs text-slate-900 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                {categorySearch && (
                  <button
                    type="button"
                    onClick={() => setCategorySearch('')}
                    aria-label="Clear category search"
                    className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-950">
                {(() => {
                  const allCategoryLabels = [
                    ...(!hasCurrentInOptions && description
                      ? [{ id: '__historical__', label: description }]
                      : []),
                    ...noteOptions,
                  ]
                  const q = categorySearch.trim().toLowerCase()
                  const matches = q
                    ? allCategoryLabels.filter((o) =>
                        o.label.toLowerCase().includes(q),
                      )
                    : allCategoryLabels
                  if (matches.length === 0) {
                    return (
                      <div className="px-2.5 py-2 text-center text-xs text-slate-400">
                        No matching category — click + Add to create "{categorySearch.trim()}"
                      </div>
                    )
                  }
                  return matches.map((opt) => {
                    const active = opt.label === description
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDescription(opt.label)}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                          active
                            ? 'bg-[#5537EE]/10 font-semibold text-[#5537EE] dark:bg-[#5537EE]/20 dark:text-indigo-300'
                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    )
                  })
                })()}
              </div>
            </div>
          ) : (
            <SelectField
              id="khata-note-select"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            >
              {noteOptions.length === 0 && !description && (
                <option value="">No categories yet — click + Add</option>
              )}
              {!hasCurrentInOptions && description && (
                <option value={description}>{description}</option>
              )}
              {noteOptions.map((opt) => (
                <option key={opt.id} value={opt.label}>
                  {opt.label}
                </option>
              ))}
            </SelectField>
          )}

          {optionMode !== 'idle' && (
            <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={optionDraft}
                  onChange={(e) => setOptionDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void handleSaveOption()
                    }
                  }}
                  placeholder={
                    optionMode === 'add'
                      ? 'New category name...'
                      : 'Rename selected category...'
                  }
                  className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={isOptionBusy}
                  onClick={handleSaveOption}
                  className="inline-flex items-center gap-1 rounded-md bg-[#5537EE] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#4628D8] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionMode('idle')
                    setOptionDraft('')
                  }}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 cursor-pointer"
                  aria-label="Cancel option edit"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {filteredSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] font-medium text-slate-400">
                    Suggestions:
                  </span>
                  {filteredSuggestions.map((suggestion) => {
                    const isExisting = existingLabelsLower.has(
                      suggestion.toLowerCase(),
                    )
                    return (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          if (optionMode === 'add' && isExisting) {
                            const matched = noteOptions.find(
                              (o) =>
                                o.label.toLowerCase() ===
                                suggestion.toLowerCase(),
                            )
                            if (matched) {
                              setDescription(matched.label)
                              setOptionMode('idle')
                              setOptionDraft('')
                              return
                            }
                          }
                          setOptionDraft(suggestion)
                        }}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 hover:border-[#5537EE] hover:text-[#5537EE] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                      >
                        {suggestion}
                        {isExisting ? ' (saved)' : ''}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <TextareaField
          id="khata-entry-notes"
          label="Description (Optional)"
          placeholder="Write any extra details or remarks..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="flex flex-wrap justify-end gap-2.5 pt-2">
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
