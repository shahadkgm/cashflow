import { MongoClient, ObjectId, type Collection, type Db } from 'mongodb'
import type {
  CashEntryType,
  CategoryScope,
  KhataEntryType,
  PartyType,
  RecurringInterval,
} from '@/shared/constants/finance'
import { getServerEnv } from '../env'

export interface UserDoc {
  _id: ObjectId
  name: string
  username: string
  email: string
  passwordHash: string
  createdAt: Date
  updatedAt: Date
}

export interface PartyDoc {
  _id: ObjectId
  ownerId: ObjectId
  name: string
  phone: string
  email: string
  address: string
  type: PartyType
  openingBalancePaise: number
  openingBalanceDirection: KhataEntryType
  notes: string
  isArchived: boolean
  createdAt: Date
  updatedAt: Date
}

export interface KhataEntryDoc {
  _id: ObjectId
  ownerId: ObjectId
  partyId: ObjectId
  type: KhataEntryType
  amountPaise: number
  decimalPlaces?: number
  dateKey: string
  description: string
  notes?: string
  linkedCashEntryId: ObjectId | null
  createdAt: Date
  updatedAt: Date
}

export interface NoteOptionDoc {
  _id: ObjectId
  ownerId: ObjectId
  label: string
  createdAt: Date
  updatedAt: Date
}

export interface CashEntryDoc {
  _id: ObjectId
  ownerId: ObjectId
  type: CashEntryType
  amountPaise: number
  dateKey: string
  categoryId: ObjectId | null
  categoryName: string
  description: string
  partyId: ObjectId | null
  linkedSourceType: 'khata' | 'income' | 'expense' | null
  linkedSourceId: ObjectId | null
  createdAt: Date
  updatedAt: Date
}

export interface IncomeEntryDoc {
  _id: ObjectId
  ownerId: ObjectId
  amountPaise: number
  dateKey: string
  categoryId: ObjectId | null
  categoryName: string
  description: string
  linkedCashEntryId: ObjectId | null
  createdAt: Date
  updatedAt: Date
}

export interface ExpenseEntryDoc {
  _id: ObjectId
  ownerId: ObjectId
  amountPaise: number
  dateKey: string
  categoryId: ObjectId | null
  categoryName: string
  description: string
  isRecurring: boolean
  recurringInterval: RecurringInterval | null
  linkedCashEntryId: ObjectId | null
  createdAt: Date
  updatedAt: Date
}

export interface CategoryDoc {
  _id: ObjectId
  ownerId: ObjectId
  name: string
  scope: CategoryScope
  color: string
  isDefault: boolean
  createdAt: Date
  updatedAt: Date
}

export interface ReminderDoc {
  _id: ObjectId
  ownerId: ObjectId
  partyId: ObjectId
  amountPaise: number
  dueDateKey: string
  direction: 'receivable' | 'payable'
  notes: string
  completedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface Collections {
  users: Collection<UserDoc>
  parties: Collection<PartyDoc>
  khataEntries: Collection<KhataEntryDoc>
  cashEntries: Collection<CashEntryDoc>
  incomeEntries: Collection<IncomeEntryDoc>
  expenseEntries: Collection<ExpenseEntryDoc>
  categories: Collection<CategoryDoc>
  reminders: Collection<ReminderDoc>
  noteOptions: Collection<NoteOptionDoc>
}

interface MongoGlobalState {
  clientPromise?: Promise<MongoClient>
  indexesReady?: Promise<void>
  overrideDb?: Db | null
}

const globalForMongo = globalThis as typeof globalThis & {
  __cashbookMongo?: MongoGlobalState
}

function getGlobalState(): MongoGlobalState {
  if (!globalForMongo.__cashbookMongo) {
    globalForMongo.__cashbookMongo = {}
  }
  return globalForMongo.__cashbookMongo
}

/**
 * Allows tests to inject a dedicated MongoDB database instance cleanly.
 */
export function setTestDbOverride(db: Db | null): void {
  const state = getGlobalState()
  state.overrideDb = db
  state.indexesReady = undefined
}

export async function getMongoClient(): Promise<MongoClient> {
  const state = getGlobalState()
  if (!state.clientPromise) {
    const env = getServerEnv()
    const client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 20,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 5000,
    })
    state.clientPromise = client.connect()
  }
  return state.clientPromise
}

export async function getDb(): Promise<Db> {
  const state = getGlobalState()
  if (state.overrideDb) {
    return state.overrideDb
  }
  const client = await getMongoClient()
  const env = getServerEnv()
  const db = client.db(env.MONGODB_DB)
  if (!state.indexesReady) {
    state.indexesReady = ensureDatabaseIndexes(db).catch((err) => {
      state.indexesReady = undefined
      throw err
    })
  }
  await state.indexesReady
  return db
}

export async function getCollections(): Promise<Collections> {
  const db = await getDb()
  return {
    users: db.collection<UserDoc>('users'),
    parties: db.collection<PartyDoc>('parties'),
    khataEntries: db.collection<KhataEntryDoc>('khataEntries'),
    cashEntries: db.collection<CashEntryDoc>('cashEntries'),
    incomeEntries: db.collection<IncomeEntryDoc>('incomeEntries'),
    expenseEntries: db.collection<ExpenseEntryDoc>('expenseEntries'),
    categories: db.collection<CategoryDoc>('categories'),
    reminders: db.collection<ReminderDoc>('reminders'),
    noteOptions: db.collection<NoteOptionDoc>('noteOptions'),
  }
}

export async function ensureDatabaseIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true },
      { key: { username: 1 }, unique: true },
    ]),
    db.collection('parties').createIndexes([
      { key: { ownerId: 1, isArchived: 1, type: 1, name: 1 } },
      { key: { ownerId: 1, phone: 1 } },
    ]),
    db.collection('khataEntries').createIndexes([
      { key: { ownerId: 1, partyId: 1, dateKey: -1, createdAt: -1 } },
      { key: { ownerId: 1, dateKey: -1 } },
      { key: { ownerId: 1, linkedCashEntryId: 1 } },
    ]),
    db.collection('cashEntries').createIndexes([
      { key: { ownerId: 1, dateKey: -1, createdAt: -1 } },
      { key: { ownerId: 1, type: 1, dateKey: -1 } },
      { key: { ownerId: 1, categoryName: 1, dateKey: -1 } },
      { key: { ownerId: 1, linkedSourceType: 1, linkedSourceId: 1 } },
    ]),
    db.collection('incomeEntries').createIndexes([
      { key: { ownerId: 1, dateKey: -1, createdAt: -1 } },
      { key: { ownerId: 1, categoryName: 1, dateKey: -1 } },
    ]),
    db.collection('expenseEntries').createIndexes([
      { key: { ownerId: 1, dateKey: -1, createdAt: -1 } },
      { key: { ownerId: 1, categoryName: 1, dateKey: -1 } },
    ]),
    db.collection('categories').createIndexes([
      { key: { ownerId: 1, scope: 1, name: 1 }, unique: true },
    ]),
    db.collection('reminders').createIndexes([
      { key: { ownerId: 1, completedAt: 1, dueDateKey: 1 } },
      { key: { ownerId: 1, partyId: 1 } },
    ]),
    db.collection('noteOptions').createIndexes([
      { key: { ownerId: 1, label: 1 }, unique: true },
    ]),
  ])
}

export function toObjectId(id: string): ObjectId {
  return new ObjectId(id)
}
