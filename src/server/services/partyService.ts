import { ObjectId } from 'mongodb'
import type { KhataEntryType, PartyType } from '@/shared/constants/finance'
import type { PartyDTO, PartySummaryDTO } from '@/shared/types/finance'
import { ConflictError, NotFoundError } from '../errors'
import type { PartyDoc } from '../db/mongo'
import { khataRepository, type PartyLedgerAggregate } from '../repositories/khataRepository'
import { partyRepository } from '../repositories/partyRepository'
import { reminderRepository } from '../repositories/reminderRepository'
import { toPartyDTO } from './mappers'

/**
 * Pure balance calculation:
 * Positive net balance = party owes owner (Receivable).
 * Negative net balance = owner owes party (Payable).
 */
export function computePartySignedOpeningPaise(
  openingBalancePaise: number,
  openingBalanceDirection: KhataEntryType,
): number {
  return openingBalanceDirection === 'you_gave'
    ? openingBalancePaise
    : -openingBalancePaise
}

export function computePartyNetBalancePaise(params: {
  openingBalancePaise: number
  openingBalanceDirection: KhataEntryType
  totalYouGavePaise: number
  totalYouGotPaise: number
}): number {
  const signedOpening = computePartySignedOpeningPaise(
    params.openingBalancePaise,
    params.openingBalanceDirection,
  )
  return signedOpening + params.totalYouGavePaise - params.totalYouGotPaise
}

export function buildPartySummary(
  doc: PartyDoc,
  agg?: PartyLedgerAggregate,
): PartySummaryDTO {
  const totalYouGavePaise = agg?.totalYouGavePaise ?? 0
  const totalYouGotPaise = agg?.totalYouGotPaise ?? 0
  const netBalancePaise = computePartyNetBalancePaise({
    openingBalancePaise: doc.openingBalancePaise,
    openingBalanceDirection: doc.openingBalanceDirection,
    totalYouGavePaise,
    totalYouGotPaise,
  })
  return {
    ...toPartyDTO(doc),
    totalYouGavePaise,
    totalYouGotPaise,
    netBalancePaise,
    lastTransactionDateKey: agg?.lastTransactionDateKey ?? null,
    entryCount: agg?.entryCount ?? 0,
  }
}

export interface PartyPortfolioSummary {
  parties: PartySummaryDTO[]
  totalReceivablePaise: number
  totalPayablePaise: number
  customerReceivablePaise: number
  supplierPayablePaise: number
}

export const partyService = {
  async listPartiesWithBalances(
    ownerId: ObjectId,
    filters?: {
      search?: string
      type?: 'all' | PartyType
      includeArchived?: boolean
    },
  ): Promise<PartyPortfolioSummary> {
    const [partyDocs, aggregateMap] = await Promise.all([
      partyRepository.listByOwner(ownerId, filters),
      khataRepository.aggregateByPartyForOwner(ownerId),
    ])

    const parties = partyDocs.map((doc) =>
      buildPartySummary(doc, aggregateMap.get(doc._id.toHexString())),
    )

    // Totals across active (non-archived) parties for accurate balance sheet figures
    const activeParties = filters?.includeArchived
      ? parties.filter((p) => !p.isArchived)
      : parties

    let totalReceivablePaise = 0
    let totalPayablePaise = 0
    let customerReceivablePaise = 0
    let supplierPayablePaise = 0

    for (const party of activeParties) {
      if (party.netBalancePaise > 0) {
        totalReceivablePaise += party.netBalancePaise
        if (party.type === 'customer') {
          customerReceivablePaise += party.netBalancePaise
        }
      } else if (party.netBalancePaise < 0) {
        const payable = Math.abs(party.netBalancePaise)
        totalPayablePaise += payable
        if (party.type === 'supplier') {
          supplierPayablePaise += payable
        }
      }
    }

    return {
      parties,
      totalReceivablePaise,
      totalPayablePaise,
      customerReceivablePaise,
      supplierPayablePaise,
    }
  },

  async getAllActivePartySummaries(ownerId: ObjectId): Promise<PartyPortfolioSummary> {
    return this.listPartiesWithBalances(ownerId, {
      type: 'all',
      includeArchived: false,
    })
  },

  async getPartyDetail(ownerId: ObjectId, partyId: ObjectId): Promise<PartySummaryDTO> {
    const doc = await partyRepository.findById(ownerId, partyId)
    if (!doc) {
      throw new NotFoundError('Party not found')
    }
    const aggMap = await khataRepository.aggregateByPartyForOwner(ownerId)
    return buildPartySummary(doc, aggMap.get(partyId.toHexString()))
  },

  async createParty(
    ownerId: ObjectId,
    input: {
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    },
  ): Promise<PartyDTO> {
    const created = await partyRepository.create(ownerId, input)
    return toPartyDTO(created)
  },

  async updateParty(
    ownerId: ObjectId,
    partyId: ObjectId,
    input: {
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    },
  ): Promise<PartyDTO> {
    const updated = await partyRepository.update(ownerId, partyId, input)
    if (!updated) {
      throw new NotFoundError('Party not found')
    }
    return toPartyDTO(updated)
  },

  async setArchived(
    ownerId: ObjectId,
    partyId: ObjectId,
    isArchived: boolean,
  ): Promise<PartyDTO> {
    const updated = await partyRepository.setArchived(ownerId, partyId, isArchived)
    if (!updated) {
      throw new NotFoundError('Party not found')
    }
    return toPartyDTO(updated)
  },

  async deletePartySafely(ownerId: ObjectId, partyId: ObjectId): Promise<void> {
    const party = await partyRepository.findById(ownerId, partyId)
    if (!party) {
      throw new NotFoundError('Party not found')
    }
    const entryCount = await khataRepository.countByParty(ownerId, partyId)
    if (entryCount > 0) {
      throw new ConflictError(
        `Cannot delete "${party.name}" because ${entryCount} ledger entries exist. Archive the party instead or remove its entries first.`,
      )
    }
    await reminderRepository.deleteByParty(ownerId, partyId)
    await partyRepository.deleteById(ownerId, partyId)
  },
}
