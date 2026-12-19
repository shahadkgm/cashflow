import { ObjectId } from 'mongodb'
import type { KhataEntryType, PartyType } from '@/shared/constants/finance'
import type {
  CategoryAmountSummaryDTO,
  PartyDTO,
  PartySummaryDTO,
} from '@/shared/types/finance'
import { ConflictError, NotFoundError } from '../errors'
import type { PartyDoc } from '../db/mongo'
import { khataRepository, type PartyLedgerAggregate } from '../repositories/khataRepository'
import { partyRepository } from '../repositories/partyRepository'
import { reminderRepository } from '../repositories/reminderRepository'
import { toPartyDTO } from './mappers'

/**
 * Pure Tally-style cash balance calculation:
 * Balance = Cash In - Cash Out (including opening balance direction).
 * Positive net balance = Cash In exceeds Cash Out (Advance / Surplus).
 * Negative net balance = Cash Out exceeds Cash In (Due / Receivable).
 */
export function computePartySignedOpeningPaise(
  openingBalancePaise: number,
  openingBalanceDirection: KhataEntryType,
): number {
  return openingBalanceDirection === 'you_got'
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
  return signedOpening + params.totalYouGotPaise - params.totalYouGavePaise
}

export function buildPartySummary(
  doc: PartyDoc,
  agg?: PartyLedgerAggregate,
  options?: { includeOpeningBalance?: boolean },
): PartySummaryDTO {
  const includeOpeningBalance = options?.includeOpeningBalance ?? true
  const totalYouGavePaise = agg?.totalYouGavePaise ?? 0
  const totalYouGotPaise = agg?.totalYouGotPaise ?? 0
  const netBalancePaise = computePartyNetBalancePaise({
    openingBalancePaise: includeOpeningBalance ? doc.openingBalancePaise : 0,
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
    maxDecimalPlaces: agg?.maxDecimalPlaces ?? 2,
  }
}

export interface PartyPortfolioSummary {
  parties: PartySummaryDTO[]
  categorySummaries: CategoryAmountSummaryDTO[]
  totalCashInPaise: number
  totalCashOutPaise: number
  netCashBalancePaise: number
  maxDecimalPlaces: number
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
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<PartyPortfolioSummary> {
    const hasDateFilter = Boolean(filters?.startDateKey || filters?.endDateKey)
    const [partyDocs, aggregateMap, allTimeAggregateMap, categorySummaries] =
      await Promise.all([
        partyRepository.listByOwner(ownerId, filters),
        khataRepository.aggregateByPartyForOwner(ownerId, {
          startDateKey: filters?.startDateKey,
          endDateKey: filters?.endDateKey,
        }),
        hasDateFilter
          ? khataRepository.aggregateByPartyForOwner(ownerId)
          : Promise.resolve(null),
        khataRepository.aggregateByCategoryForOwner(ownerId, {
          startDateKey: filters?.startDateKey,
          endDateKey: filters?.endDateKey,
        }),
      ])

    const parties = partyDocs.map((doc) => {
      const idHex = doc._id.toHexString()
      const summary = buildPartySummary(doc, aggregateMap.get(idHex), {
        includeOpeningBalance: !hasDateFilter,
      })
      if (!hasDateFilter) {
        return {
          ...summary,
          allTimeBalancePaise: summary.netBalancePaise,
          allTimeMaxDecimalPlaces: summary.maxDecimalPlaces,
        }
      }
      const allTimeAgg = allTimeAggregateMap?.get(idHex)
      const allTimeBalancePaise = computePartyNetBalancePaise({
        openingBalancePaise: doc.openingBalancePaise,
        openingBalanceDirection: doc.openingBalanceDirection,
        totalYouGavePaise: allTimeAgg?.totalYouGavePaise ?? 0,
        totalYouGotPaise: allTimeAgg?.totalYouGotPaise ?? 0,
      })
      return {
        ...summary,
        allTimeBalancePaise,
        allTimeMaxDecimalPlaces: allTimeAgg?.maxDecimalPlaces ?? 2,
      }
    })

    const balanceRank = (val: number) => (val > 0 ? 0 : val < 0 ? 1 : 2)
    parties.sort((a, b) => {
      const rankDiff =
        balanceRank(a.netBalancePaise) - balanceRank(b.netBalancePaise)
      if (rankDiff !== 0) return rankDiff
      const absDiff = Math.abs(b.netBalancePaise) - Math.abs(a.netBalancePaise)
      if (absDiff !== 0) return absDiff
      const turnoverDiff =
        Math.max(b.totalYouGotPaise, b.totalYouGavePaise) -
        Math.max(a.totalYouGotPaise, a.totalYouGavePaise)
      if (turnoverDiff !== 0) return turnoverDiff
      return a.name.localeCompare(b.name)
    })

    // Totals across active (non-archived) parties for accurate balance sheet figures
    const activeParties = filters?.includeArchived
      ? parties.filter((p) => !p.isArchived)
      : parties

    let totalCashInPaise = 0
    let totalCashOutPaise = 0
    let maxDecimalPlaces = 2
    let totalReceivablePaise = 0
    let totalPayablePaise = 0
    let customerReceivablePaise = 0
    let supplierPayablePaise = 0

    for (const party of activeParties) {
      maxDecimalPlaces = Math.max(maxDecimalPlaces, party.maxDecimalPlaces ?? 2)
      totalCashInPaise +=
        party.totalYouGotPaise +
        (!hasDateFilter && party.openingBalanceDirection === 'you_got'
          ? party.openingBalancePaise
          : 0)
      totalCashOutPaise +=
        party.totalYouGavePaise +
        (!hasDateFilter && party.openingBalanceDirection === 'you_gave'
          ? party.openingBalancePaise
          : 0)

      // In Tally (Cash In - Cash Out): negative = Cash Out > Cash In (Receivable), positive = Cash In > Cash Out (Payable/Advance)
      if (party.netBalancePaise < 0) {
        const receivable = Math.abs(party.netBalancePaise)
        totalReceivablePaise += receivable
        if (party.type === 'customer') {
          customerReceivablePaise += receivable
        }
      } else if (party.netBalancePaise > 0) {
        totalPayablePaise += party.netBalancePaise
        if (party.type === 'supplier') {
          supplierPayablePaise += party.netBalancePaise
        }
      }
    }

    const netCashBalancePaise = totalCashInPaise - totalCashOutPaise

    return {
      parties,
      categorySummaries,
      totalCashInPaise,
      totalCashOutPaise,
      netCashBalancePaise,
      maxDecimalPlaces,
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
