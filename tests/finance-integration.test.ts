import { MongoClient, ObjectId, type Db } from 'mongodb'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { signAuthToken, verifyAuthToken } from '@/server/auth/jwt'
import { hashPassword, verifyPassword } from '@/server/auth/password'
import {
  ensureDatabaseIndexes,
  setTestDbOverride,
} from '@/server/db/mongo'
import { authService } from '@/server/services/authService'
import { cashService } from '@/server/services/cashService'
import { dashboardService } from '@/server/services/dashboardService'
import { incomeExpenseService } from '@/server/services/incomeExpenseService'
import { khataService } from '@/server/services/khataService'
import { noteOptionService } from '@/server/services/noteOptionService'
import { partyService } from '@/server/services/partyService'
import { reportService } from '@/server/services/reportService'
import { transactionService } from '@/server/services/transactionService'

let client: MongoClient
let testDb: Db
const testDbName = `khatabook_vitest_${Date.now()}`

beforeAll(async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017'
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  await client.connect()
  testDb = client.db(testDbName)
  setTestDbOverride(testDb)
  await ensureDatabaseIndexes(testDb)
})

beforeEach(async () => {
  const collections = await testDb.collections()
  await Promise.all(collections.map((c) => c.deleteMany({})))
})

afterAll(async () => {
  setTestDbOverride(null)
  if (testDb) {
    await testDb.dropDatabase()
  }
  if (client) {
    await client.close()
  }
})

describe('Authentication Crypto & JWT', () => {
  it('hashes and verifies passwords and signs/verifies JWT tokens', async () => {
    const hash = await hashPassword('StrongPass@2026')
    expect(hash).not.toContain('StrongPass@2026')
    expect(await verifyPassword('StrongPass@2026', hash)).toBe(true)
    expect(await verifyPassword('WrongPass', hash)).toBe(false)

    const token = await signAuthToken({
      sub: new ObjectId().toHexString(),
      username: 'owner',
      email: 'owner@cashbook.local',
    })
    const payload = await verifyAuthToken(token)
    expect(payload?.username).toBe('owner')
    expect(await verifyAuthToken('invalid.jwt.token')).toBeNull()
  })

  it('bootstraps the seed owner once when users collection is empty and SEED_OWNER_* env is set', async () => {
    const prevUser = process.env.SEED_OWNER_USERNAME
    const prevEmail = process.env.SEED_OWNER_EMAIL
    const prevPass = process.env.SEED_OWNER_PASSWORD
    process.env.SEED_OWNER_USERNAME = 'najad'
    process.env.SEED_OWNER_EMAIL = 'najad@example.com'
    process.env.SEED_OWNER_PASSWORD = 'SecretPass@2026'

    try {
      await expect(
        authService.login('najad', 'WrongPass@2026'),
      ).rejects.toThrow()

      const owner = await authService.login('najad', 'SecretPass@2026')
      expect(owner.username).toBe('najad')

      // Once an owner exists, another unknown user cannot bootstrap
      await expect(
        authService.login('otheruser', 'SecretPass@2026'),
      ).rejects.toThrow()
    } finally {
      process.env.SEED_OWNER_USERNAME = prevUser
      process.env.SEED_OWNER_EMAIL = prevEmail
      process.env.SEED_OWNER_PASSWORD = prevPass
    }
  })
})

describe('Financial Domain & MongoDB Integration', () => {
  it('handles empty database cleanly', async () => {
    const ownerId = new ObjectId()
    const summary = await dashboardService.getSummary(ownerId, '2026-12-01')
    expect(summary.totalReceivablePaise).toBe(0)
    expect(summary.totalPayablePaise).toBe(0)
    expect(summary.currentCashBalancePaise).toBe(0)
    expect(summary.recentTransactions).toHaveLength(0)
  })

  it('enforces strict data ownership isolation across users', async () => {
    const ownerA = new ObjectId()
    const ownerB = new ObjectId()

    const partyA = await partyService.createParty(ownerA, {
      name: 'Customer Alpha',
      phone: '9999999999',
      email: '',
      address: '',
      type: 'customer',
      openingBalancePaise: 50000,
      openingBalanceDirection: 'you_gave',
      notes: '',
    })

    const ownerBList = await partyService.listPartiesWithBalances(ownerB)
    expect(ownerBList.parties).toHaveLength(0)

    await expect(
      partyService.getPartyDetail(ownerB, new ObjectId(partyA.id)),
    ).rejects.toThrow()
  })

  it('calculates party balances, running ledger, editing, reversing, and CashBook opening/closing balances', async () => {
    const ownerId = new ObjectId()

    const customer = await partyService.createParty(ownerId, {
      name: 'Ramesh Retail',
      phone: '9876543210',
      email: '',
      address: '',
      type: 'customer',
      openingBalancePaise: 100000, // ₹1,000.00 receivable
      openingBalanceDirection: 'you_gave',
      notes: '',
    })

    const supplier = await partyService.createParty(ownerId, {
      name: 'Metro Wholesale',
      phone: '9123456780',
      email: '',
      address: '',
      type: 'supplier',
      openingBalancePaise: 50000, // ₹500.00 payable
      openingBalanceDirection: 'you_got',
      notes: '',
    })

    // Give customer ₹2,500 on credit (no CashBook sync)
    const gaveEntry = await khataService.createEntry(ownerId, {
      partyId: new ObjectId(customer.id),
      type: 'you_gave',
      amountPaise: 250000,
      dateKey: '2026-11-28',
      description: 'Credit invoice #1',
      syncToCashBook: false,
    })

    // Collect ₹1,200 from customer synced to CashBook on 2026-11-29
    const gotEntry = await khataService.createEntry(ownerId, {
      partyId: new ObjectId(customer.id),
      type: 'you_got',
      amountPaise: 120000,
      dateKey: '2026-11-29',
      description: 'Part settlement',
      syncToCashBook: true,
    })
    expect(gotEntry.linkedCashEntryId).not.toBeNull()

    // Check customer Tally Cash In - Cash Out balance: -100000 - 250000 + 120000 = -230000
    // And supplier net balance: +50000
    const portfolio = await partyService.getAllActivePartySummaries(ownerId)
    expect(portfolio.totalCashInPaise).toBe(50000 + 120000)
    expect(portfolio.totalCashOutPaise).toBe(100000 + 250000)
    expect(portfolio.netCashBalancePaise).toBe(-180000)
    expect(portfolio.totalReceivablePaise).toBe(230000)
    expect(portfolio.totalPayablePaise).toBe(50000)
    expect(portfolio.customerReceivablePaise).toBe(230000)
    expect(portfolio.supplierPayablePaise).toBe(50000)

    // Edit gaveEntry to 300000 and verify balance updates (-100000 - 300000 + 120000 = -280000)
    await khataService.updateEntry(ownerId, new ObjectId(gaveEntry.id), {
      partyId: new ObjectId(customer.id),
      type: 'you_gave',
      amountPaise: 300000,
      dateKey: '2026-11-28',
      description: 'Credit invoice #1 updated',
      syncToCashBook: false,
    })

    const ledgerAfterEdit = await khataService.getPartyLedger(ownerId, {
      partyId: new ObjectId(customer.id),
    })
    expect(ledgerAfterEdit.party.netBalancePaise).toBe(-280000) // Cash In (120000) - Cash Out (100000 + 300000)

    // Verify date-range filtering on partyService.listPartiesWithBalances
    const filteredPortfolio = await partyService.listPartiesWithBalances(ownerId, {
      startDateKey: '2026-11-29',
      endDateKey: '2026-11-29',
    })
    expect(filteredPortfolio.totalCashInPaise).toBe(120000)
    expect(filteredPortfolio.totalCashOutPaise).toBe(0)
    expect(filteredPortfolio.netCashBalancePaise).toBe(120000)

    // Add standalone CashBook entries on 2026-12-01 + Income & Expense synced to CashBook
    await cashService.createEntry(ownerId, {
      type: 'cash_in',
      amountPaise: 500000, // ₹5,000
      dateKey: '2026-12-01',
      categoryId: null,
      categoryName: 'Owner Capital',
      description: 'Capital injection',
      partyId: null,
      syncToKhata: false,
    })

    await incomeExpenseService.createIncome(ownerId, {
      amountPaise: 400000, // ₹4,000
      dateKey: '2026-12-01',
      categoryId: null,
      categoryName: 'Sales',
      description: 'Direct sales',
      syncToCashBook: true,
    })

    await incomeExpenseService.createExpense(ownerId, {
      amountPaise: 150000, // ₹1,500
      dateKey: '2026-12-01',
      categoryId: null,
      categoryName: 'Rent',
      description: 'Office rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    })

    // Daily CashBook for 2026-12-01:
    // Opening balance (prior to 2026-12-01) = ₹1,200 (120000) from customer settlement
    // Day Cash In = 500000 + 400000 = 900000
    // Day Cash Out = 150000
    // Closing balance = 120000 + 900000 - 150000 = 870000 (₹8,700.00)
    const daily = await cashService.getDailyLedger(ownerId, '2026-12-01')
    expect(daily.openingBalancePaise).toBe(120000)
    expect(daily.totalCashInPaise).toBe(900000)
    expect(daily.totalCashOutPaise).toBe(150000)
    expect(daily.closingBalancePaise).toBe(870000)

    // Consolidated transactions must NOT double-count linked CashBook entries!
    // Expected rows in 'all':
    // 1. khata gaveEntry
    // 2. khata gotEntry (linked to CashBook)
    // 3. standalone cash_in (Owner Capital)
    // 4. income (Direct sales, linked to CashBook)
    // 5. expense (Office rent, linked to CashBook)
    // Total = 5 rows (NOT 8!)
    const unified = await transactionService.listUnified(ownerId, {
      source: 'all',
      flow: 'all',
      page: 1,
      pageSize: 50,
    })
    expect(unified.total).toBe(5)

    // Reports distinguish Accounting Profit from Cash Flow & Receivables/Payables:
    // Accounting Profit for Dec 2026 = 400000 - 150000 = 250000 (₹2,500)
    // Cash Flow for Dec 2026 = 900000 - 150000 = 750000 (₹7,500)
    const decReport = await reportService.getOverview(ownerId, {
      preset: 'custom',
      startDateKey: '2026-12-01',
      endDateKey: '2026-12-31',
    })
    expect(decReport.totalIncomePaise).toBe(400000)
    expect(decReport.totalExpensePaise).toBe(150000)
    expect(decReport.netProfitPaise).toBe(250000)
    expect(decReport.totalCashInPaise).toBe(900000)
    expect(decReport.totalCashOutPaise).toBe(150000)
    expect(decReport.netCashFlowPaise).toBe(750000)
    expect(decReport.currentCashBalancePaise).toBe(870000)

    // Reversing gotEntry removes its linked CashBook entry too!
    await khataService.deleteEntry(ownerId, new ObjectId(gotEntry.id))
    const cashAfterReverse = await cashService.getSummary(ownerId, '2026-12-01')
    expect(cashAfterReverse.currentCashBalancePaise).toBe(750000)

    // Verify large transaction amounts work cleanly
    const largeCash = await cashService.createEntry(ownerId, {
      type: 'cash_in',
      amountPaise: 500_000_000, // ₹50,00,000.00 (50 Lakh)
      dateKey: '2026-12-02',
      categoryId: null,
      categoryName: 'General',
      description: 'Large transfer',
      partyId: null,
      syncToKhata: false,
    })
    expect(largeCash.amountPaise).toBe(500_000_000)
    // Suppress unused variable warning for supplier
    expect(supplier.type).toBe('supplier')
  })

  it('supports CRUD operations on note dropdown options per owner', async () => {
    const ownerId = new ObjectId()
    const initial = await noteOptionService.listOptions(ownerId)
    expect(initial.length).toBeGreaterThan(0)

    const added = await noteOptionService.createOption(ownerId, 'Belt')
    expect(added.label).toBe('Belt')

    const updated = await noteOptionService.updateOption(
      ownerId,
      new ObjectId(added.id),
      'Belt Wholesale',
    )
    expect(updated.label).toBe('Belt Wholesale')

    await noteOptionService.deleteOption(ownerId, new ObjectId(added.id))
    const afterDelete = await noteOptionService.listOptions(ownerId)
    expect(afterDelete.some((o) => o.id === added.id)).toBe(false)
  })
})
