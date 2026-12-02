import { ObjectId } from 'mongodb'
import type { CashEntryType } from '@/shared/constants/finance'
import type {
  CashBookSummaryDTO,
  CashEntryDTO,
  DailyCashLedgerDTO,
  PaginatedResult,
} from '@/shared/types/finance'
import { getMonthRangeIST, getTodayISTDateKey } from '@/shared/utils/date'
import { NotFoundError, ValidationError } from '../errors'
import { cashRepository } from '../repositories/cashRepository'
import { expenseRepository } from '../repositories/expenseRepository'
import { incomeRepository } from '../repositories/incomeRepository'
import { khataRepository } from '../repositories/khataRepository'
import { partyRepository } from '../repositories/partyRepository'
import { toCashEntryDTO } from './mappers'

export const cashService = {
  async getSummary(
    ownerId: ObjectId,
    todayKey: string = getTodayISTDateKey(),
  ): Promise<CashBookSummaryDTO> {
    const monthRange = getMonthRangeIST(todayKey)
    const [allTime, todayTotals, monthTotals] = await Promise.all([
      cashRepository.aggregateTotals(ownerId),
      cashRepository.aggregateTotals(ownerId, {
        startDateKey: todayKey,
        endDateKey: todayKey,
      }),
      cashRepository.aggregateTotals(ownerId, {
        startDateKey: monthRange.startDateKey,
        endDateKey: monthRange.endDateKey,
      }),
    ])

    return {
      currentCashBalancePaise: allTime.cashInPaise - allTime.cashOutPaise,
      todayCashInPaise: todayTotals.cashInPaise,
      todayCashOutPaise: todayTotals.cashOutPaise,
      todayNetCashFlowPaise: todayTotals.cashInPaise - todayTotals.cashOutPaise,
      monthCashInPaise: monthTotals.cashInPaise,
      monthCashOutPaise: monthTotals.cashOutPaise,
      monthNetCashFlowPaise: monthTotals.cashInPaise - monthTotals.cashOutPaise,
    }
  },

  async getDailyLedger(
    ownerId: ObjectId,
    dateKey: string,
  ): Promise<DailyCashLedgerDTO> {
    const [priorTotals, dayDocs] = await Promise.all([
      cashRepository.aggregateTotals(ownerId, { beforeDateKey: dateKey }),
      cashRepository.listByDate(ownerId, dateKey),
    ])

    const openingBalancePaise = priorTotals.cashInPaise - priorTotals.cashOutPaise
    let totalCashInPaise = 0
    let totalCashOutPaise = 0

    const partyIds = Array.from(
      new Set(dayDocs.map((d) => d.partyId?.toHexString()).filter((v): v is string => Boolean(v))),
    ).map((id) => new ObjectId(id))

    const parties = await partyRepository.findByIds(ownerId, partyIds)
    const partyNameMap = new Map(parties.map((p) => [p._id.toHexString(), p.name]))

    const entries: CashEntryDTO[] = dayDocs.map((doc) => {
      if (doc.type === 'cash_in') {
        totalCashInPaise += doc.amountPaise
      } else {
        totalCashOutPaise += doc.amountPaise
      }
      const pName = doc.partyId
        ? (partyNameMap.get(doc.partyId.toHexString()) ?? null)
        : null
      return toCashEntryDTO(doc, pName)
    })

    const closingBalancePaise =
      openingBalancePaise + totalCashInPaise - totalCashOutPaise

    return {
      dateKey,
      openingBalancePaise,
      totalCashInPaise,
      totalCashOutPaise,
      closingBalancePaise,
      entries,
    }
  },

  async listEntries(
    ownerId: ObjectId,
    filters: {
      search?: string
      type?: 'all' | CashEntryType
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      page: number
      pageSize: number
    },
  ): Promise<PaginatedResult<CashEntryDTO>> {
    const { items, total } = await cashRepository.listByOwner(ownerId, filters)
    const partyIds = Array.from(
      new Set(items.map((d) => d.partyId?.toHexString()).filter((v): v is string => Boolean(v))),
    ).map((id) => new ObjectId(id))
    const parties = await partyRepository.findByIds(ownerId, partyIds)
    const partyNameMap = new Map(parties.map((p) => [p._id.toHexString(), p.name]))

    return {
      items: items.map((doc) =>
        toCashEntryDTO(
          doc,
          doc.partyId ? (partyNameMap.get(doc.partyId.toHexString()) ?? null) : null,
        ),
      ),
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    }
  },

  async createEntry(
    ownerId: ObjectId,
    input: {
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      partyId: ObjectId | null
      syncToKhata: boolean
    },
  ): Promise<CashEntryDTO> {
    let partyName: string | null = null
    if (input.partyId) {
      const party = await partyRepository.findById(ownerId, input.partyId)
      if (!party) {
        throw new NotFoundError('Linked party not found')
      }
      partyName = party.name
    } else if (input.syncToKhata) {
      throw new ValidationError('Select a party to sync this entry with KhataBook')
    }

    const cashDoc = await cashRepository.create(ownerId, {
      type: input.type,
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      partyId: input.partyId,
      linkedSourceType: null,
      linkedSourceId: null,
    })

    if (input.syncToKhata && input.partyId) {
      try {
        const khataType = input.type === 'cash_in' ? 'you_got' : 'you_gave'
        const khataDoc = await khataRepository.create(ownerId, {
          partyId: input.partyId,
          type: khataType,
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          description: input.description || `CashBook: ${input.categoryName}`,
          attachmentNote: '',
          linkedCashEntryId: cashDoc._id,
        })
        const updatedCash = await cashRepository.update(ownerId, cashDoc._id, {
          type: input.type,
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description,
          partyId: input.partyId,
          linkedSourceType: 'khata',
          linkedSourceId: khataDoc._id,
        })
        return toCashEntryDTO(updatedCash ?? cashDoc, partyName)
      } catch (err) {
        await cashRepository.deleteById(ownerId, cashDoc._id)
        throw err
      }
    }

    return toCashEntryDTO(cashDoc, partyName)
  },

  async updateEntry(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      partyId: ObjectId | null
      syncToKhata: boolean
    },
  ): Promise<CashEntryDTO> {
    const existing = await cashRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('CashBook entry not found')
    }

    let partyName: string | null = null
    if (input.partyId) {
      const party = await partyRepository.findById(ownerId, input.partyId)
      if (!party) {
        throw new NotFoundError('Linked party not found')
      }
      partyName = party.name
    } else if (input.syncToKhata) {
      throw new ValidationError('Select a party to sync this entry with KhataBook')
    }

    let nextLinkedSourceType = existing.linkedSourceType
    let nextLinkedSourceId = existing.linkedSourceId

    if (existing.linkedSourceType === 'khata' && existing.linkedSourceId) {
      if (input.syncToKhata && input.partyId) {
        await khataRepository.update(ownerId, existing.linkedSourceId, {
          partyId: input.partyId,
          type: input.type === 'cash_in' ? 'you_got' : 'you_gave',
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          description: input.description || `CashBook: ${input.categoryName}`,
          attachmentNote: '',
          linkedCashEntryId: existing._id,
        })
      } else {
        await khataRepository.deleteById(ownerId, existing.linkedSourceId)
        nextLinkedSourceType = null
        nextLinkedSourceId = null
      }
    } else if (!existing.linkedSourceType && input.syncToKhata && input.partyId) {
      const khataDoc = await khataRepository.create(ownerId, {
        partyId: input.partyId,
        type: input.type === 'cash_in' ? 'you_got' : 'you_gave',
        amountPaise: input.amountPaise,
        dateKey: input.dateKey,
        description: input.description || `CashBook: ${input.categoryName}`,
        attachmentNote: '',
        linkedCashEntryId: existing._id,
      })
      nextLinkedSourceType = 'khata'
      nextLinkedSourceId = khataDoc._id
    }

    const updated = await cashRepository.update(ownerId, id, {
      type: input.type,
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      partyId: input.partyId,
      linkedSourceType: nextLinkedSourceType,
      linkedSourceId: nextLinkedSourceId,
    })

    if (!updated) {
      throw new NotFoundError('CashBook entry not found')
    }
    return toCashEntryDTO(updated, partyName)
  },

  async deleteEntry(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const existing = await cashRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('CashBook entry not found')
    }
    if (existing.linkedSourceType === 'khata') {
      await khataRepository.clearLinkedCashEntryId(ownerId, existing._id)
    } else if (existing.linkedSourceType === 'income') {
      await incomeRepository.clearLinkedCashEntryId(ownerId, existing._id)
    } else if (existing.linkedSourceType === 'expense') {
      await expenseRepository.clearLinkedCashEntryId(ownerId, existing._id)
    }
    await cashRepository.deleteById(ownerId, id)
  },
}
