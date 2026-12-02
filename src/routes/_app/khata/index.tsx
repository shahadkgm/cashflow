import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  Archive,
  ArchiveRestore,
  Bell,
  CheckCircle2,
  Edit2,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { PartyFormModal } from '@/client/components/forms/PartyFormModal'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { ConfirmDialog } from '@/client/components/ui/ConfirmDialog'
import {
  AmountInputField,
  InputField,
  SelectField,
  TextareaField,
} from '@/client/components/ui/FormControls'
import { Modal } from '@/client/components/ui/Modal'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
} from '@/client/components/ui/States'
import {
  partiesListQueryOptions,
  remindersListQueryOptions,
  usePartyMutations,
  useReminderMutations,
} from '@/client/queries/financeQueries'
import type { PartyDTO, PartySummaryDTO, PartyType } from '@/shared/types/finance'
import { formatDisplayDate, getTodayISTDateKey } from '@/shared/utils/date'
import { formatINR, tryRupeesToPaise } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/khata/')({
  component: KhataPartiesPage,
})

function KhataPartiesPage() {
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | PartyType>('all')
  const [includeArchived, setIncludeArchived] = useState(false)
  const [partyModalOpen, setPartyModalOpen] = useState(false)
  const [defaultPartyType, setDefaultPartyType] = useState<PartyType>('customer')
  const [editingParty, setEditingParty] = useState<PartyDTO | null>(null)
  const [deletingParty, setDeletingParty] = useState<PartySummaryDTO | null>(null)
  const [reminderModalOpen, setReminderModalOpen] = useState(false)

  const partiesQuery = useQuery(
    partiesListQueryOptions({ search, type: typeFilter, includeArchived }),
  )
  const remindersQuery = useQuery(remindersListQueryOptions())
  const { archiveParty, deleteParty } = usePartyMutations()
  const { toggleCompleted, deleteReminder } = useReminderMutations()

  if (partiesQuery.isLoading) {
    return <PageLoadingSkeleton />
  }

  if (partiesQuery.isError || !partiesQuery.data) {
    return (
      <ErrorState
        message={partiesQuery.error?.message}
        onRetry={() => partiesQuery.refetch()}
      />
    )
  }

  const data = partiesQuery.data
  const reminders = remindersQuery.data ?? []
  const activeReminders = reminders.filter((r) => r.status !== 'paid')

  const handleConfirmDelete = async () => {
    if (!deletingParty) return
    try {
      await deleteParty.mutateAsync({ id: deletingParty.id })
      toast.success(`${deletingParty.name} deleted`)
      setDeletingParty(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete party')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            KhataBook — Customers & Suppliers
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage party ledgers, credit balances, and payment reminders
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Bell className="h-3.5 w-3.5 text-amber-500" />}
            onClick={() => setReminderModalOpen(true)}
          >
            Add Reminder
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Users className="h-3.5 w-3.5 text-amber-600" />}
            onClick={() => {
              setEditingParty(null)
              setDefaultPartyType('supplier')
              setPartyModalOpen(true)
            }}
          >
            + Supplier
          </Button>
          <Button
            size="sm"
            leftIcon={<UserPlus className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingParty(null)
              setDefaultPartyType('customer')
              setPartyModalOpen(true)
            }}
          >
            + Customer
          </Button>
        </div>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Total Receivable</div>
          <div className="mt-1.5 text-xl font-bold text-emerald-600 tabular-nums">
            {formatINR(data.totalReceivablePaise)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Money people owe you
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Total Payable</div>
          <div className="mt-1.5 text-xl font-bold text-amber-600 tabular-nums">
            {formatINR(data.totalPayablePaise)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Money you owe others
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Customer Receivable</div>
          <div className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatINR(data.customerReceivablePaise)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">From customer accounts</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs font-medium text-slate-500">Supplier Payable</div>
          <div className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatINR(data.supplierPayablePaise)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Owed to suppliers</div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by party name or phone..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              {(['all', 'customer', 'supplier'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                    typeFilter === t
                      ? 'bg-[#5537EE] text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {t === 'all' ? 'All Parties' : `${t}s`}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="rounded border-slate-300 text-[#5537EE]"
              />
              Show Archived
            </label>
          </div>
        </div>
      </Card>

      {/* Parties List */}
      <Card>
        <CardHeader>
          <CardTitle>Party Ledgers ({data.parties.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {data.parties.length === 0 ? (
            <EmptyState
              title="No parties found"
              description="Add a customer or supplier to begin tracking money given and received."
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingParty(null)
                    setDefaultPartyType('customer')
                    setPartyModalOpen(true)
                  }}
                >
                  + Add First Party
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                    <th className="pb-3 font-medium">Party</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 text-right font-medium">You Gave</th>
                    <th className="pb-3 text-right font-medium">You Got</th>
                    <th className="pb-3 text-right font-medium">Net Balance</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.parties.map((party) => {
                    const isReceivable = party.netBalancePaise > 0
                    const isPayable = party.netBalancePaise < 0
                    return (
                      <tr
                        key={party.id}
                        className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                      >
                        <td className="py-3.5">
                          <Link
                            to="/khata/$partyId"
                            params={{ partyId: party.id }}
                            className="block"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-900 group-hover:text-[#5537EE] dark:text-slate-100">
                                {party.name}
                              </span>
                              {party.isArchived && <Badge tone="neutral">Archived</Badge>}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {party.phone || 'No phone'}
                              {party.lastTransactionDateKey &&
                                ` • Last activity ${formatDisplayDate(party.lastTransactionDateKey)}`}
                            </div>
                          </Link>
                        </td>
                        <td className="py-3.5">
                          <Badge tone={party.type === 'customer' ? 'brand' : 'orange'}>
                            {party.type === 'customer' ? 'Customer' : 'Supplier'}
                          </Badge>
                        </td>
                        <td className="py-3.5 text-right tabular-nums text-rose-600">
                          {formatINR(party.totalYouGavePaise)}
                        </td>
                        <td className="py-3.5 text-right tabular-nums text-emerald-600">
                          {formatINR(party.totalYouGotPaise)}
                        </td>
                        <td className="py-3.5 text-right">
                          <div
                            className={`font-bold tabular-nums ${
                              isReceivable
                                ? 'text-emerald-600'
                                : isPayable
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatINR(Math.abs(party.netBalancePaise))}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isReceivable
                              ? 'You will get'
                              : isPayable
                                ? 'You will give'
                                : 'Settled'}
                          </div>
                        </td>
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to="/khata/$partyId"
                              params={{ partyId: party.id }}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-white dark:border-slate-700 dark:text-slate-200"
                            >
                              Ledger
                            </Link>
                            <button
                              type="button"
                              title="Edit party"
                              onClick={() => {
                                setEditingParty(party)
                                setPartyModalOpen(true)
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title={party.isArchived ? 'Restore party' : 'Archive party'}
                              onClick={async () => {
                                await archiveParty.mutateAsync({
                                  id: party.id,
                                  isArchived: !party.isArchived,
                                })
                                toast.success(
                                  party.isArchived ? 'Party restored' : 'Party archived',
                                )
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {party.isArchived ? (
                                <ArchiveRestore className="h-3.5 w-3.5" />
                              ) : (
                                <Archive className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              title="Delete party"
                              onClick={() => setDeletingParty(party)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment Reminders Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-500" />
            <CardTitle>
              Payment Reminders ({activeReminders.length} active)
            </CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => setReminderModalOpen(true)}
          >
            New Reminder
          </Button>
        </CardHeader>
        <CardContent>
          {reminders.length === 0 ? (
            <EmptyState
              title="No payment reminders"
              description="Add due-date reminders for pending customer collections or supplier bills."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        to="/khata/$partyId"
                        params={{ partyId: rem.partyId }}
                        className="font-semibold text-slate-900 hover:text-[#5537EE] dark:text-slate-100"
                      >
                        {rem.partyName}
                      </Link>
                      <Badge
                        tone={
                          rem.status === 'paid'
                            ? 'green'
                            : rem.status === 'overdue'
                              ? 'red'
                              : rem.status === 'due_soon'
                                ? 'orange'
                                : 'blue'
                        }
                      >
                        {rem.status.replace('_', ' ')}
                      </Badge>
                      <Badge tone="neutral">
                        {rem.direction === 'receivable' ? 'To Collect' : 'To Pay'}
                      </Badge>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">
                      Due {formatDisplayDate(rem.dueDateKey)}
                      {rem.notes ? ` • ${rem.notes}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(rem.amountPaise)}
                    </span>
                    <Button
                      size="sm"
                      variant={rem.status === 'paid' ? 'outline' : 'success'}
                      leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      onClick={async () => {
                        await toggleCompleted.mutateAsync({
                          id: rem.id,
                          completed: rem.status !== 'paid',
                        })
                        toast.success(
                          rem.status === 'paid'
                            ? 'Reminder reopened'
                            : 'Reminder marked as paid',
                        )
                      }}
                    >
                      {rem.status === 'paid' ? 'Reopen' : 'Mark Paid'}
                    </Button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteReminder.mutateAsync({ id: rem.id })
                        toast.success('Reminder deleted')
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <PartyFormModal
        open={partyModalOpen}
        onClose={() => setPartyModalOpen(false)}
        defaultType={defaultPartyType}
        editingParty={editingParty}
      />

      <ReminderCreateModal
        open={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        parties={data.parties}
      />

      <ConfirmDialog
        open={Boolean(deletingParty)}
        onClose={() => setDeletingParty(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteParty.isPending}
        title="Delete Party"
        message={
          deletingParty
            ? `Are you sure you want to permanently delete "${deletingParty.name}"? Parties with existing ledger entries cannot be deleted — archive them instead to preserve history.`
            : ''
        }
      />
    </div>
  )
}

function ReminderCreateModal({
  open,
  onClose,
  parties,
}: {
  open: boolean
  onClose: () => void
  parties: PartySummaryDTO[]
}) {
  const { createReminder } = useReminderMutations()
  const [partyId, setPartyId] = useState(parties[0]?.id ?? '')
  const [amountRupees, setAmountRupees] = useState('')
  const [dueDateKey, setDueDateKey] = useState(getTodayISTDateKey())
  const [direction, setDirection] = useState<'receivable' | 'payable'>('receivable')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const selectedPartyId = partyId || parties[0]?.id
    if (!selectedPartyId) {
      setError('Add a party first before creating a reminder')
      return
    }
    const paise = tryRupeesToPaise(amountRupees)
    if (paise === null || paise <= 0) {
      setError('Enter a valid positive amount')
      return
    }
    try {
      await createReminder.mutateAsync({
        partyId: selectedPartyId,
        amountPaise: paise,
        dueDateKey,
        direction,
        notes,
      })
      toast.success('Payment reminder created')
      setAmountRupees('')
      setNotes('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create reminder')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Set Payment Reminder"
      subtitle="Track due dates for collections and payables."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}
        <SelectField
          id="rem-party"
          label="Party"
          required
          value={partyId || parties[0]?.id || ''}
          onChange={(e) => setPartyId(e.target.value)}
        >
          {parties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.type})
            </option>
          ))}
        </SelectField>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AmountInputField
            id="rem-amount"
            label="Pending Amount"
            required
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <InputField
            id="rem-date"
            label="Due Date"
            type="date"
            required
            value={dueDateKey}
            onChange={(e) => setDueDateKey(e.target.value)}
          />
        </div>
        <SelectField
          id="rem-dir"
          label="Direction"
          value={direction}
          onChange={(e) =>
            setDirection(e.target.value as 'receivable' | 'payable')
          }
        >
          <option value="receivable">Receivable (Money to collect)</option>
          <option value="payable">Payable (Money to pay)</option>
        </SelectField>
        <TextareaField
          id="rem-notes"
          label="Notes"
          placeholder="Invoice number or reminder details"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={createReminder.isPending}>
            Save Reminder
          </Button>
        </div>
      </form>
    </Modal>
  )
}
