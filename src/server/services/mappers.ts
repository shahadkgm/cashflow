import type {
  AuthUserDTO,
  CashEntryDTO,
  CategoryDTO,
  ExpenseEntryDTO,
  IncomeEntryDTO,
  KhataEntryDTO,
  PartyDTO,
  ReminderDTO,
} from '@/shared/types/finance'
import { computeReminderStatus, getTodayISTDateKey } from '@/shared/utils/date'
import type {
  CashEntryDoc,
  CategoryDoc,
  ExpenseEntryDoc,
  IncomeEntryDoc,
  KhataEntryDoc,
  PartyDoc,
  ReminderDoc,
  UserDoc,
} from '../db/mongo'

export function toAuthUserDTO(doc: UserDoc): AuthUserDTO {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    username: doc.username,
    email: doc.email,
    createdAt: doc.createdAt.toISOString(),
  }
}

export function toPartyDTO(doc: PartyDoc): PartyDTO {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    phone: doc.phone,
    email: doc.email,
    address: doc.address,
    type: doc.type,
    openingBalancePaise: doc.openingBalancePaise,
    openingBalanceDirection: doc.openingBalanceDirection,
    notes: doc.notes,
    isArchived: doc.isArchived,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toKhataEntryDTO(
  doc: KhataEntryDoc,
  extra?: {
    partyName?: string
    partyType?: PartyDTO['type']
    runningBalancePaise?: number
  },
): KhataEntryDTO {
  return {
    id: doc._id.toHexString(),
    partyId: doc.partyId.toHexString(),
    partyName: extra?.partyName,
    partyType: extra?.partyType,
    type: doc.type,
    amountPaise: doc.amountPaise,
    decimalPlaces: doc.decimalPlaces,
    dateKey: doc.dateKey,
    description: doc.description,
    notes: doc.notes ?? '',
    linkedCashEntryId: doc.linkedCashEntryId
      ? doc.linkedCashEntryId.toHexString()
      : null,
    runningBalancePaise: extra?.runningBalancePaise,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toCashEntryDTO(
  doc: CashEntryDoc,
  partyName: string | null = null,
): CashEntryDTO {
  return {
    id: doc._id.toHexString(),
    type: doc.type,
    amountPaise: doc.amountPaise,
    dateKey: doc.dateKey,
    categoryId: doc.categoryId ? doc.categoryId.toHexString() : null,
    categoryName: doc.categoryName,
    description: doc.description,
    partyId: doc.partyId ? doc.partyId.toHexString() : null,
    partyName,
    linkedSourceType: doc.linkedSourceType,
    linkedSourceId: doc.linkedSourceId ? doc.linkedSourceId.toHexString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toIncomeEntryDTO(doc: IncomeEntryDoc): IncomeEntryDTO {
  return {
    id: doc._id.toHexString(),
    amountPaise: doc.amountPaise,
    dateKey: doc.dateKey,
    categoryId: doc.categoryId ? doc.categoryId.toHexString() : null,
    categoryName: doc.categoryName,
    description: doc.description,
    linkedCashEntryId: doc.linkedCashEntryId
      ? doc.linkedCashEntryId.toHexString()
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toExpenseEntryDTO(doc: ExpenseEntryDoc): ExpenseEntryDTO {
  return {
    id: doc._id.toHexString(),
    amountPaise: doc.amountPaise,
    dateKey: doc.dateKey,
    categoryId: doc.categoryId ? doc.categoryId.toHexString() : null,
    categoryName: doc.categoryName,
    description: doc.description,
    isRecurring: doc.isRecurring,
    recurringInterval: doc.recurringInterval,
    linkedCashEntryId: doc.linkedCashEntryId
      ? doc.linkedCashEntryId.toHexString()
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toCategoryDTO(doc: CategoryDoc): CategoryDTO {
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    scope: doc.scope,
    color: doc.color,
    isDefault: doc.isDefault,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export function toReminderDTO(
  doc: ReminderDoc,
  party: Pick<PartyDoc, 'name' | 'type' | 'phone'> | null,
  todayKey: string = getTodayISTDateKey(),
): ReminderDTO {
  const completedAtIso = doc.completedAt ? doc.completedAt.toISOString() : null
  return {
    id: doc._id.toHexString(),
    partyId: doc.partyId.toHexString(),
    partyName: party?.name ?? 'Unknown Party',
    partyType: party?.type ?? 'customer',
    partyPhone: party?.phone ?? '',
    amountPaise: doc.amountPaise,
    dueDateKey: doc.dueDateKey,
    direction: doc.direction,
    notes: doc.notes,
    completedAt: completedAtIso,
    status: computeReminderStatus(doc.dueDateKey, completedAtIso, todayKey),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}
