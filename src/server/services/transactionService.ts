import { ObjectId } from 'mongodb'
import type {
  PaginatedResult,
  UnifiedTransactionDTO,
  UnifiedTransactionSource,
} from '@/shared/types/finance'
import { getCollections } from '../db/mongo'
import { cashService } from './cashService'
import { incomeExpenseService } from './incomeExpenseService'
import { khataService } from './khataService'

export const transactionService = {
  async listUnified(
    ownerId: ObjectId,
    filters: {
      search?: string
      source?: 'all' | UnifiedTransactionSource
      flow?: 'all' | 'inflow' | 'outflow'
      partyId?: string
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      sortOrder?: 'newest' | 'oldest'
      page: number
      pageSize: number
    },
  ): Promise<PaginatedResult<UnifiedTransactionDTO>> {
    const {
      parties,
      khataEntries,
      cashEntries,
      incomeEntries,
      expenseEntries,
    } = await getCollections()

    const dateQuery: { $gte?: string; $lte?: string } = {}
    if (filters.startDateKey) dateQuery.$gte = filters.startDateKey
    if (filters.endDateKey) dateQuery.$lte = filters.endDateKey
    const hasDateRange = Boolean(filters.startDateKey || filters.endDateKey)

    const sourceFilter = filters.source ?? 'all'
    const baseMatch = hasDateRange
      ? { ownerId, dateKey: dateQuery }
      : { ownerId }

    const [partyDocs, khataDocs, cashDocs, incomeDocs, expenseDocs] =
      await Promise.all([
        parties.find({ ownerId }).toArray(),
        sourceFilter === 'all' || sourceFilter === 'khata'
          ? khataEntries.find(baseMatch).toArray()
          : Promise.resolve([]),
        sourceFilter === 'all' || sourceFilter === 'cashbook'
          ? cashEntries.find(baseMatch).toArray()
          : Promise.resolve([]),
        sourceFilter === 'all' || sourceFilter === 'income'
          ? incomeEntries.find(baseMatch).toArray()
          : Promise.resolve([]),
        sourceFilter === 'all' || sourceFilter === 'expense'
          ? expenseEntries.find(baseMatch).toArray()
          : Promise.resolve([]),
      ])

    const partyMap = new Map(partyDocs.map((p) => [p._id.toHexString(), p]))
    const rows: UnifiedTransactionDTO[] = []

    for (const doc of khataDocs) {
      const party = partyMap.get(doc.partyId.toHexString())
      rows.push({
        id: doc._id.toHexString(),
        source: 'khata',
        flow: doc.type === 'you_got' ? 'inflow' : 'outflow',
        subTypeLabel: doc.type === 'you_got' ? 'You Got' : 'You Gave',
        amountPaise: doc.amountPaise,
        dateKey: doc.dateKey,
        description:
          doc.description ||
          `${party?.name ?? 'Party'} (${doc.type === 'you_got' ? 'You Got' : 'You Gave'})`,
        categoryName: doc.linkedCashEntryId ? 'Party Settlement' : null,
        partyId: doc.partyId.toHexString(),
        partyName: party?.name ?? 'Unknown Party',
        isLinkedWithCashBook: Boolean(doc.linkedCashEntryId),
        linkedCashEntryId: doc.linkedCashEntryId
          ? doc.linkedCashEntryId.toHexString()
          : null,
        createdAt: doc.createdAt.toISOString(),
      })
    }

    for (const doc of incomeDocs) {
      rows.push({
        id: doc._id.toHexString(),
        source: 'income',
        flow: 'inflow',
        subTypeLabel: 'Income',
        amountPaise: doc.amountPaise,
        dateKey: doc.dateKey,
        description: doc.description || `Income: ${doc.categoryName}`,
        categoryName: doc.categoryName,
        partyId: null,
        partyName: null,
        isLinkedWithCashBook: Boolean(doc.linkedCashEntryId),
        linkedCashEntryId: doc.linkedCashEntryId
          ? doc.linkedCashEntryId.toHexString()
          : null,
        createdAt: doc.createdAt.toISOString(),
      })
    }

    for (const doc of expenseDocs) {
      rows.push({
        id: doc._id.toHexString(),
        source: 'expense',
        flow: 'outflow',
        subTypeLabel: 'Expense',
        amountPaise: doc.amountPaise,
        dateKey: doc.dateKey,
        description: doc.description || `Expense: ${doc.categoryName}`,
        categoryName: doc.categoryName,
        partyId: null,
        partyName: null,
        isLinkedWithCashBook: Boolean(doc.linkedCashEntryId),
        linkedCashEntryId: doc.linkedCashEntryId
          ? doc.linkedCashEntryId.toHexString()
          : null,
        createdAt: doc.createdAt.toISOString(),
      })
    }

    for (const doc of cashDocs) {
      // Avoid double-counting when viewing consolidated ('all') transactions:
      // linked CashBook mirror entries are already represented by their Khata/Income/Expense row.
      if (sourceFilter === 'all' && doc.linkedSourceType && doc.linkedSourceId) {
        continue
      }
      const pName = doc.partyId
        ? (partyMap.get(doc.partyId.toHexString())?.name ?? null)
        : null
      rows.push({
        id: doc._id.toHexString(),
        source: 'cashbook',
        flow: doc.type === 'cash_in' ? 'inflow' : 'outflow',
        subTypeLabel: doc.type === 'cash_in' ? 'Cash In' : 'Cash Out',
        amountPaise: doc.amountPaise,
        dateKey: doc.dateKey,
        description: doc.description || `${doc.categoryName}`,
        categoryName: doc.categoryName,
        partyId: doc.partyId ? doc.partyId.toHexString() : null,
        partyName: pName,
        isLinkedWithCashBook: Boolean(doc.linkedSourceType),
        linkedCashEntryId: doc._id.toHexString(),
        createdAt: doc.createdAt.toISOString(),
      })
    }

    const searchTerm = filters.search?.trim().toLowerCase() ?? ''
    const filtered = rows.filter((row) => {
      if (filters.flow && filters.flow !== 'all' && row.flow !== filters.flow) {
        return false
      }
      if (filters.partyId && row.partyId !== filters.partyId) {
        return false
      }
      if (
        filters.categoryName &&
        filters.categoryName !== 'all' &&
        row.categoryName !== filters.categoryName
      ) {
        return false
      }
      if (searchTerm) {
        const hay = `${row.description} ${row.partyName ?? ''} ${row.categoryName ?? ''} ${row.subTypeLabel}`.toLowerCase()
        if (!hay.includes(searchTerm)) return false
      }
      return true
    })

    const direction = filters.sortOrder === 'oldest' ? 1 : -1
    filtered.sort((a, b) => {
      if (a.dateKey !== b.dateKey) {
        return a.dateKey < b.dateKey ? -direction : direction
      }
      return a.createdAt < b.createdAt ? -direction : direction
    })

    const total = filtered.length
    const start = (filters.page - 1) * filters.pageSize
    const items = filtered.slice(start, start + filters.pageSize)

    return {
      items,
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    }
  },

  async deleteUnifiedTransaction(
    ownerId: ObjectId,
    source: UnifiedTransactionSource,
    id: ObjectId,
  ): Promise<void> {
    switch (source) {
      case 'khata':
        await khataService.deleteEntry(ownerId, id)
        return
      case 'income':
        await incomeExpenseService.deleteIncome(ownerId, id)
        return
      case 'expense':
        await incomeExpenseService.deleteExpense(ownerId, id)
        return
      case 'cashbook':
        await cashService.deleteEntry(ownerId, id)
        return
    }
  },
}
