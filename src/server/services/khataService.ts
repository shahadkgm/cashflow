import { ObjectId } from 'mongodb'
import type { KhataEntryType } from '@/shared/constants/finance'
import type { KhataEntryDTO, PartySummaryDTO } from '@/shared/types/finance'
import { NotFoundError } from '../errors'
import { cashRepository } from '../repositories/cashRepository'
import { categoryRepository } from '../repositories/categoryRepository'
import { khataRepository } from '../repositories/khataRepository'
import { partyRepository } from '../repositories/partyRepository'
import { toKhataEntryDTO } from './mappers'
import { computePartySignedOpeningPaise, partyService } from './partyService'

export interface PartyLedgerResponse {
  party: PartySummaryDTO
  entries: KhataEntryDTO[]
}

export const khataService = {
  async getPartyLedger(
    ownerId: ObjectId,
    filters: {
      partyId: ObjectId
      search?: string
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<PartyLedgerResponse> {
    const party = await partyService.getPartyDetail(ownerId, filters.partyId)

    // Always compute running balance across full chronological history
    const allEntries = await khataRepository.listByOwner(ownerId, {
      partyId: filters.partyId,
    })

    let runningBalance = computePartySignedOpeningPaise(
      party.openingBalancePaise,
      party.openingBalanceDirection,
    )

    const withRunningBalance: KhataEntryDTO[] = allEntries.map((doc) => {
      if (doc.type === 'you_got') {
        runningBalance += doc.amountPaise
      } else {
        runningBalance -= doc.amountPaise
      }
      return toKhataEntryDTO(doc, {
        partyName: party.name,
        partyType: party.type,
        runningBalancePaise: runningBalance,
      })
    })

    // Apply search and date filters after running balance calculation
    const term = filters.search?.trim().toLowerCase() ?? ''
    const filtered = withRunningBalance.filter((entry) => {
      if (filters.startDateKey && entry.dateKey < filters.startDateKey) {
        return false
      }
      if (filters.endDateKey && entry.dateKey > filters.endDateKey) {
        return false
      }
      if (term) {
        const hay = `${entry.description} ${entry.notes}`.toLowerCase()
        if (!hay.includes(term)) return false
      }
      return true
    })

    // Return newest-first for UI display while keeping runningBalancePaise exact
    return {
      party,
      entries: filtered.reverse(),
    }
  },

  async createEntry(
    ownerId: ObjectId,
    input: {
      partyId: ObjectId
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      syncToCashBook: boolean
    },
  ): Promise<KhataEntryDTO> {
    const party = await partyRepository.findById(ownerId, input.partyId)
    if (!party) {
      throw new NotFoundError('Party not found')
    }

    const khataDoc = await khataRepository.create(ownerId, {
      partyId: input.partyId,
      type: input.type,
      amountPaise: input.amountPaise,
      decimalPlaces: input.decimalPlaces,
      dateKey: input.dateKey,
      description: input.description,
      notes: input.notes ?? '',
      linkedCashEntryId: null,
    })

    let linkedCashEntryId: ObjectId | null = null
    if (input.syncToCashBook) {
      const settlementCat = await categoryRepository.findByScopeAndName(
        ownerId,
        'cashbook',
        'Party Settlement',
      )
      const cashType = input.type === 'you_got' ? 'cash_in' : 'cash_out'
      const fallbackDesc = `${party.name} — ${input.type === 'you_got' ? 'Cash In' : 'Cash Out'}`

      try {
        const cashDoc = await cashRepository.create(ownerId, {
          type: cashType,
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: settlementCat?._id ?? null,
          categoryName: settlementCat?.name ?? 'Party Settlement',
          description: input.description.trim() || fallbackDesc,
          partyId: party._id,
          linkedSourceType: 'khata',
          linkedSourceId: khataDoc._id,
        })
        linkedCashEntryId = cashDoc._id
        await khataRepository.update(ownerId, khataDoc._id, {
          partyId: input.partyId,
          type: input.type,
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          description: input.description,
          notes: input.notes ?? '',
          linkedCashEntryId,
        })
      } catch (err) {
        await khataRepository.deleteById(ownerId, khataDoc._id)
        throw err
      }
    }

    const finalDoc = {
      ...khataDoc,
      linkedCashEntryId,
    }
    return toKhataEntryDTO(finalDoc, {
      partyName: party.name,
      partyType: party.type,
    })
  },

  async updateEntry(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      partyId: ObjectId
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      syncToCashBook: boolean
    },
  ): Promise<KhataEntryDTO> {
    const existing = await khataRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Khata entry not found')
    }
    const party = await partyRepository.findById(ownerId, input.partyId)
    if (!party) {
      throw new NotFoundError('Party not found')
    }

    let nextLinkedCashId = existing.linkedCashEntryId
    const cashType = input.type === 'you_got' ? 'cash_in' : 'cash_out'
    const fallbackDesc = `${party.name} — ${input.type === 'you_got' ? 'Cash In' : 'Cash Out'}`

    if (input.syncToCashBook) {
      const settlementCat = await categoryRepository.findByScopeAndName(
        ownerId,
        'cashbook',
        'Party Settlement',
      )
      if (existing.linkedCashEntryId) {
        const updatedCash = await cashRepository.update(
          ownerId,
          existing.linkedCashEntryId,
          {
            type: cashType,
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: settlementCat?._id ?? null,
            categoryName: settlementCat?.name ?? 'Party Settlement',
            description: input.description.trim() || fallbackDesc,
            partyId: party._id,
            linkedSourceType: 'khata',
            linkedSourceId: existing._id,
          },
        )
        if (!updatedCash) {
          const recreated = await cashRepository.create(ownerId, {
            type: cashType,
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: settlementCat?._id ?? null,
            categoryName: settlementCat?.name ?? 'Party Settlement',
            description: input.description.trim() || fallbackDesc,
            partyId: party._id,
            linkedSourceType: 'khata',
            linkedSourceId: existing._id,
          })
          nextLinkedCashId = recreated._id
        }
      } else {
        const createdCash = await cashRepository.create(ownerId, {
          type: cashType,
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: settlementCat?._id ?? null,
          categoryName: settlementCat?.name ?? 'Party Settlement',
          description: input.description.trim() || fallbackDesc,
          partyId: party._id,
          linkedSourceType: 'khata',
          linkedSourceId: existing._id,
        })
        nextLinkedCashId = createdCash._id
      }
    } else if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
      nextLinkedCashId = null
    }

    const updated = await khataRepository.update(ownerId, id, {
      partyId: input.partyId,
      type: input.type,
      amountPaise: input.amountPaise,
      decimalPlaces: input.decimalPlaces,
      dateKey: input.dateKey,
      description: input.description,
      notes: input.notes ?? '',
      linkedCashEntryId: nextLinkedCashId,
    })

    if (!updated) {
      throw new NotFoundError('Khata entry not found')
    }

    return toKhataEntryDTO(updated, {
      partyName: party.name,
      partyType: party.type,
    })
  },

  async deleteEntry(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const existing = await khataRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Khata entry not found')
    }
    if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
    }
    await khataRepository.deleteById(ownerId, id)
  },
}
