import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Download,
  Edit2,
  Eye,
  FileDown,
  Mail,
  MapPin,
  Phone,
  Search,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { KhataEntryFormModal } from '@/client/components/forms/KhataEntryFormModal'
import { Badge } from '@/client/components/ui/Badge'
import { Button } from '@/client/components/ui/Button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/client/components/ui/Card'
import { ConfirmDialog } from '@/client/components/ui/ConfirmDialog'
import { Modal } from '@/client/components/ui/Modal'
import {
  EmptyState,
  ErrorState,
  PageLoadingSkeleton,
} from '@/client/components/ui/States'
import { downloadCsvFile, downloadPartyLedgerPdf } from '@/client/utils/download'
import {
  partyLedgerQueryOptions,
  useKhataMutations,
} from '@/client/queries/financeQueries'
import type { KhataEntryDTO, KhataEntryType } from '@/shared/types/finance'
import { formatDateTimeIST, formatDisplayDate } from '@/shared/utils/date'
import { formatINR } from '@/shared/utils/money'

export const Route = createFileRoute('/_app/khata/$partyId')({
  component: PartyLedgerDetailPage,
})

function PartyLedgerDetailPage() {
  const { partyId } = Route.useParams()
  const [search, setSearch] = useState('')
  const [startDateKey, setStartDateKey] = useState('')
  const [endDateKey, setEndDateKey] = useState('')
  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [entryDefaultType, setEntryDefaultType] = useState<KhataEntryType>('you_gave')
  const [editingEntry, setEditingEntry] = useState<KhataEntryDTO | null>(null)
  const [viewingEntry, setViewingEntry] = useState<KhataEntryDTO | null>(null)
  const [deletingEntry, setDeletingEntry] = useState<KhataEntryDTO | null>(null)

  const ledgerQuery = useQuery(
    partyLedgerQueryOptions({
      partyId,
      search: search || undefined,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    }),
  )
  const { deleteEntry } = useKhataMutations()

  if (ledgerQuery.isLoading) {
    return <PageLoadingSkeleton />
  }

  if (ledgerQuery.isError || !ledgerQuery.data) {
    return (
      <ErrorState
        message={ledgerQuery.error?.message}
        onRetry={() => ledgerQuery.refetch()}
      />
    )
  }

  const { party, entries } = ledgerQuery.data
  const net = party.netBalancePaise

  const handleExportCsv = () => {
    const orderedChronological = [...entries].reverse()
    downloadCsvFile(
      `${party.name.toLowerCase().replaceAll(/\s+/g, '-')}-ledger.csv`,
      [
        'Date',
        'Type',
        'Amount (INR)',
        'Description',
        'Reference',
        'Running Balance (INR)',
        'CashBook Synced',
      ],
      orderedChronological.map((e) => [
        e.dateKey,
        e.type === 'you_gave' ? 'You Gave' : 'You Got',
        (e.amountPaise / 100).toFixed(2),
        e.description,
        e.attachmentNote,
        ((e.runningBalancePaise ?? 0) / 100).toFixed(2),
        e.linkedCashEntryId ? 'Yes' : 'No',
      ]),
    )
    toast.success('Party ledger CSV exported')
  }

  const handleDownloadPdf = () => {
    downloadPartyLedgerPdf({
      party,
      entries,
      startDateKey: startDateKey || undefined,
      endDateKey: endDateKey || undefined,
    })
    toast.success('Party ledger PDF downloaded')
  }

  const handleDeleteConfirm = async () => {
    if (!deletingEntry) return
    try {
      await deleteEntry.mutateAsync({ id: deletingEntry.id })
      toast.success('Khata entry reversed and deleted')
      setDeletingEntry(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete entry')
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/khata"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#5537EE] dark:text-slate-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Parties
        </Link>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<FileDown className="h-3.5 w-3.5" />}
            onClick={handleDownloadPdf}
          >
            Download PDF
          </Button>
          <Button
            size="sm"
            variant="danger"
            leftIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingEntry(null)
              setEntryDefaultType('you_gave')
              setEntryModalOpen(true)
            }}
          >
            You Gave
          </Button>
          <Button
            size="sm"
            variant="success"
            leftIcon={<ArrowDownLeft className="h-3.5 w-3.5" />}
            onClick={() => {
              setEditingEntry(null)
              setEntryDefaultType('you_got')
              setEntryModalOpen(true)
            }}
          >
            You Got
          </Button>
        </div>
      </div>

      {/* Party Profile & Balance Header */}
      <Card className="p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {party.name}
              </h2>
              <Badge tone={party.type === 'customer' ? 'brand' : 'orange'}>
                {party.type === 'customer' ? 'Customer' : 'Supplier'}
              </Badge>
              {party.isArchived && <Badge tone="neutral">Archived</Badge>}
            </div>
            <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
              {party.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {party.phone}
                </span>
              )}
              {party.email && (
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" /> {party.email}
                </span>
              )}
              {party.address && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {party.address}
                </span>
              )}
            </div>
            {party.notes && (
              <p className="mt-2 text-xs text-slate-500">Note: {party.notes}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">Opening Balance</div>
              <div className="mt-1 text-sm font-semibold tabular-nums">
                {formatINR(party.openingBalancePaise)}
              </div>
              <div className="text-[10px] text-slate-400">
                {party.openingBalanceDirection === 'you_gave'
                  ? 'You will get'
                  : 'You will give'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">Total You Gave</div>
              <div className="mt-1 text-sm font-semibold text-rose-600 tabular-nums">
                {formatINR(party.totalYouGavePaise)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="text-[11px] text-slate-500">Total You Got</div>
              <div className="mt-1 text-sm font-semibold text-emerald-600 tabular-nums">
                {formatINR(party.totalYouGotPaise)}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                net > 0
                  ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
                  : net < 0
                    ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30'
                    : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Current Balance
              </div>
              <div
                className={`mt-1 text-sm font-bold tabular-nums ${
                  net > 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : net < 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-600'
                }`}
              >
                {formatINR(Math.abs(net))}
              </div>
              <div className="text-[10px] font-medium text-slate-500">
                {net > 0
                  ? 'You will get'
                  : net < 0
                    ? 'You will give'
                    : 'Settled'}
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <Card className="no-print p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, bill ref, mode..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#5537EE] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
          <input
            type="date"
            value={startDateKey}
            onChange={(e) => setStartDateKey(e.target.value)}
            aria-label="From date"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={endDateKey}
              onChange={(e) => setEndDateKey(e.target.value)}
              aria-label="To date"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {(search || startDateKey || endDateKey) && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch('')
                  setStartDateKey('')
                  setEndDateKey('')
                }}
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Ledger Table */}
      <Card>
        <CardHeader>
          <CardTitle>Date-wise Ledger ({entries.length} entries)</CardTitle>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <EmptyState
              title="No ledger entries yet"
              description={`Record a "You Gave" or "You Got" entry for ${party.name} to track running balances.`}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400 dark:border-slate-800">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Details</th>
                    <th className="pb-3 text-right font-medium">You Gave</th>
                    <th className="pb-3 text-right font-medium">You Got</th>
                    <th className="pb-3 text-right font-medium">Balance</th>
                    <th className="no-print pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entries.map((entry) => {
                    const rb = entry.runningBalancePaise ?? 0
                    return (
                      <tr key={entry.id}>
                        <td className="py-3.5 whitespace-nowrap text-slate-500">
                          <div>{formatDisplayDate(entry.dateKey)}</div>
                        </td>
                        <td className="py-3.5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {entry.description || '—'}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            {entry.attachmentNote && (
                              <span>Ref: {entry.attachmentNote}</span>
                            )}
                            {entry.linkedCashEntryId && (
                              <Badge tone="blue">Synced to CashBook</Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 text-right font-semibold tabular-nums text-rose-600">
                          {entry.type === 'you_gave'
                            ? formatINR(entry.amountPaise)
                            : '—'}
                        </td>
                        <td className="py-3.5 text-right font-semibold tabular-nums text-emerald-600">
                          {entry.type === 'you_got'
                            ? formatINR(entry.amountPaise)
                            : '—'}
                        </td>
                        <td className="py-3.5 text-right tabular-nums">
                          <div
                            className={`font-semibold ${
                              rb > 0
                                ? 'text-emerald-600'
                                : rb < 0
                                  ? 'text-amber-600'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatINR(Math.abs(rb))}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {rb > 0 ? 'Get' : rb < 0 ? 'Give' : 'Settled'}
                          </div>
                        </td>
                        <td className="no-print py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="View details"
                              onClick={() => setViewingEntry(entry)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Edit entry"
                              onClick={() => {
                                setEditingEntry(entry)
                                setEntryModalOpen(true)
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Reverse / Delete entry"
                              onClick={() => setDeletingEntry(entry)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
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

      <KhataEntryFormModal
        open={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        fixedPartyId={party.id}
        defaultType={entryDefaultType}
        editingEntry={editingEntry}
      />

      <Modal
        open={Boolean(viewingEntry)}
        onClose={() => setViewingEntry(null)}
        title="Ledger Entry Details"
      >
        {viewingEntry && (
          <div className="space-y-3 text-xs">
            <DetailRow label="Party" value={party.name} />
            <DetailRow
              label="Entry Type"
              value={viewingEntry.type === 'you_gave' ? 'You Gave' : 'You Got'}
            />
            <DetailRow
              label="Amount"
              value={formatINR(viewingEntry.amountPaise)}
            />
            <DetailRow
              label="Transaction Date"
              value={formatDisplayDate(viewingEntry.dateKey)}
            />
            <DetailRow
              label="Description"
              value={viewingEntry.description || '—'}
            />
            <DetailRow
              label="Bill / Reference"
              value={viewingEntry.attachmentNote || '—'}
            />
            <DetailRow
              label="CashBook Link"
              value={
                viewingEntry.linkedCashEntryId
                  ? 'Linked (CashBook updated automatically)'
                  : 'Not synced to CashBook'
              }
            />
            <DetailRow
              label="Created At"
              value={formatDateTimeIST(viewingEntry.createdAt)}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleteEntry.isPending}
        title="Reverse & Delete Entry"
        confirmLabel="Reverse Entry"
        message="Deleting this Khata entry will also remove any linked CashBook entry and recalculate the party balance."
      />
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-medium text-slate-900 dark:text-slate-100">
        {value}
      </span>
    </div>
  )
}
