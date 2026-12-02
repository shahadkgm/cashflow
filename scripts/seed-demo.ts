import fs from 'node:fs'
import path from 'node:path'
import { ObjectId } from 'mongodb'
import { hashPassword } from '../src/server/auth/password'
import { getCollections, getMongoClient } from '../src/server/db/mongo'
import { categoryRepository } from '../src/server/repositories/categoryRepository'
import { userRepository } from '../src/server/repositories/userRepository'
import { cashService } from '../src/server/services/cashService'
import { categoryService } from '../src/server/services/categoryService'
import { incomeExpenseService } from '../src/server/services/incomeExpenseService'
import { khataService } from '../src/server/services/khataService'
import { partyService } from '../src/server/services/partyService'
import { reminderService } from '../src/server/services/reminderService'
import { addDaysToDateKey, getTodayISTDateKey } from '../src/shared/utils/date'

function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(envPath)) return
  const content = fs.readFileSync(envPath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    const value = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!(key in process.env)) {
      process.env[key] = value
    }
  }
}

function monthOffsetDateKey(todayKey: string, monthsBack: number, day: number): string {
  const year = Number(todayKey.slice(0, 4))
  const month = Number(todayKey.slice(5, 7))
  const totalMonths = year * 12 + (month - 1) - monthsBack
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonth = (totalMonths % 12) + 1
  const maxDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate()
  const clampedDay = Math.min(Math.max(1, day), maxDay)
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`
}

async function ensureOwner(): Promise<{ ownerId: ObjectId; username: string }> {
  const name = process.env.SEED_OWNER_NAME || 'Personal Owner'
  const email = (process.env.SEED_OWNER_EMAIL || 'owner@cashbook.local').toLowerCase()
  const username = (process.env.SEED_OWNER_USERNAME || 'owner').toLowerCase()
  const password = process.env.SEED_OWNER_PASSWORD || 'ChangeMe@2026!'

  const { users } = await getCollections()
  let user = await users.findOne({ $or: [{ email }, { username }] })
  if (!user) {
    const passwordHash = await hashPassword(password)
    user = await userRepository.createUser({
      name,
      username,
      email,
      passwordHash,
    })
  }
  await categoryRepository.ensureDefaultsForOwner(user._id)
  return { ownerId: user._id, username: user.username }
}

async function seedDemoData(): Promise<void> {
  loadEnvFile()
  const forceReset = process.argv.includes('--reset')
  const { ownerId, username } = await ensureOwner()
  const cols = await getCollections()

  const existingParties = await cols.parties.countDocuments({ ownerId })
  const existingCash = await cols.cashEntries.countDocuments({ ownerId })
  if ((existingParties > 0 || existingCash > 0) && !forceReset) {
    console.log(
      `Existing financial records found for "${username}". Run with --reset to clear and re-seed demo data.`,
    )
    return
  }

  if (forceReset) {
    await Promise.all([
      cols.parties.deleteMany({ ownerId }),
      cols.khataEntries.deleteMany({ ownerId }),
      cols.cashEntries.deleteMany({ ownerId }),
      cols.incomeEntries.deleteMany({ ownerId }),
      cols.expenseEntries.deleteMany({ ownerId }),
      cols.reminders.deleteMany({ ownerId }),
      cols.categories.deleteMany({ ownerId, isDefault: false }),
    ])
    console.log(`Cleared existing demo financial records for "${username}".`)
  }

  const today = getTodayISTDateKey()
  const d = (offsetDays: number) => addDaysToDateKey(today, offsetDays)

  // 1. Custom categories
  const customCategories = [
    { name: 'Consulting', scope: 'income' as const, color: '#6366F1' },
    { name: 'Groceries', scope: 'expense' as const, color: '#22C55E' },
    { name: 'Fuel & EV', scope: 'expense' as const, color: '#06B6D4' },
    { name: 'Subscriptions', scope: 'expense' as const, color: '#A855F7' },
    { name: 'Petty Cash', scope: 'cashbook' as const, color: '#F59E0B' },
  ]
  for (const cat of customCategories) {
    const exists = await categoryRepository.findByScopeAndName(
      ownerId,
      cat.scope,
      cat.name,
    )
    if (!exists) {
      await categoryService.createCategory(ownerId, cat)
    }
  }

  // 2. Customers & Suppliers
  const aarav = await partyService.createParty(ownerId, {
    name: 'Aarav Electronics',
    phone: '9820112233',
    email: 'aarav.elec@example.com',
    address: 'Andheri West, Mumbai',
    type: 'customer',
    openingBalancePaise: 1250000, // ₹12,500 receivable
    openingBalanceDirection: 'you_gave',
    notes: 'Regular B2B hardware buyer (15-day credit)',
  })

  const priya = await partyService.createParty(ownerId, {
    name: 'Priya Boutique & Studio',
    phone: '9811445566',
    email: 'priya.studio@example.com',
    address: 'Indiranagar, Bengaluru',
    type: 'customer',
    openingBalancePaise: 500000, // ₹5,000
    openingBalanceDirection: 'you_gave',
    notes: 'Monthly retainer + supplies',
  })

  const rohan = await partyService.createParty(ownerId, {
    name: 'Rohan Kirana Mart',
    phone: '9765001122',
    email: '',
    address: 'Kothrud, Pune',
    type: 'customer',
    openingBalancePaise: 0,
    openingBalanceDirection: 'you_gave',
    notes: 'UPI preferred on settlement',
  })

  const sneha = await partyService.createParty(ownerId, {
    name: 'Sneha Verma (Freelance Client)',
    phone: '9899776655',
    email: 'sneha.v@example.com',
    address: 'DLF Phase 3, Gurugram',
    type: 'customer',
    openingBalancePaise: 0,
    openingBalanceDirection: 'you_gave',
    notes: 'Design & consulting invoices',
  })

  const vikram = await partyService.createParty(ownerId, {
    name: 'Vikram Logistics',
    phone: '9845123456',
    email: 'billing@vikramlogistics.in',
    address: 'Peenya, Bengaluru',
    type: 'customer',
    openingBalancePaise: 200000, // ₹2,000
    openingBalanceDirection: 'you_gave',
    notes: 'Settled account sample',
  })

  const archivedOldClient = await partyService.createParty(ownerId, {
    name: 'Old Legacy Store (2025)',
    phone: '9000000001',
    email: '',
    address: 'Jaipur',
    type: 'customer',
    openingBalancePaise: 0,
    openingBalanceDirection: 'you_gave',
    notes: 'Archived historical account',
  })
  await partyService.setArchived(ownerId, new ObjectId(archivedOldClient.id), true)

  const metroWholesale = await partyService.createParty(ownerId, {
    name: 'Metro Wholesale Distributors',
    phone: '9822334455',
    email: 'accounts@metrowholesale.in',
    address: 'Crawford Market, Mumbai',
    type: 'supplier',
    openingBalancePaise: 850000, // ₹8,500 payable
    openingBalanceDirection: 'you_got',
    notes: 'Primary stock supplier',
  })

  const shaktiPaper = await partyService.createParty(ownerId, {
    name: 'Shakti Packaging & Paper',
    phone: '9871239876',
    email: 'orders@shaktipack.in',
    address: 'Okhla Phase II, New Delhi',
    type: 'supplier',
    openingBalancePaise: 320000, // ₹3,200 payable
    openingBalanceDirection: 'you_got',
    notes: 'Boxes and shipping rolls',
  })

  const cloudInfra = await partyService.createParty(ownerId, {
    name: 'Apex Tech Solutions',
    phone: '9880112299',
    email: 'support@apextech.io',
    address: 'Hitech City, Hyderabad',
    type: 'supplier',
    openingBalancePaise: 0,
    openingBalanceDirection: 'you_got',
    notes: 'IT maintenance & hardware vendor',
  })

  // 3. Khata Ledger Entries (mix of credit-only and CashBook-synced settlements)
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(aarav.id),
    type: 'you_gave',
    amountPaise: 1850000, // ₹18,500
    dateKey: d(-14),
    description: 'Credit supply — Invoice #INV-2041',
    attachmentNote: 'INV-2041',
    syncToCashBook: false,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(aarav.id),
    type: 'you_got',
    amountPaise: 1000000, // ₹10,000 received into CashBook
    dateKey: d(-6),
    description: 'NEFT partial settlement from Aarav',
    attachmentNote: 'UTR-994812',
    syncToCashBook: true,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(aarav.id),
    type: 'you_gave',
    amountPaise: 640000, // ₹6,400
    dateKey: d(-2),
    description: 'Additional accessories batch',
    attachmentNote: 'INV-2055',
    syncToCashBook: false,
  })

  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(priya.id),
    type: 'you_gave',
    amountPaise: 950000, // ₹9,500
    dateKey: d(-10),
    description: 'Display lighting & fittings credit',
    attachmentNote: 'INV-2044',
    syncToCashBook: false,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(priya.id),
    type: 'you_got',
    amountPaise: 450000, // ₹4,500
    dateKey: d(-1),
    description: 'GPay installment received',
    attachmentNote: 'UPI-55210',
    syncToCashBook: true,
  })

  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(rohan.id),
    type: 'you_gave',
    amountPaise: 720000, // ₹7,200
    dateKey: d(-5),
    description: 'POS counter items supplied on credit',
    attachmentNote: 'INV-2050',
    syncToCashBook: false,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(rohan.id),
    type: 'you_got',
    amountPaise: 220000, // ₹2,200 today!
    dateKey: today,
    description: 'Cash collection from Rohan Kirana',
    attachmentNote: 'REC-881',
    syncToCashBook: true,
  })

  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(sneha.id),
    type: 'you_gave',
    amountPaise: 1500000, // ₹15,000
    dateKey: d(-4),
    description: 'Consulting milestone #2 billed',
    attachmentNote: 'INV-2052',
    syncToCashBook: false,
  })

  // Settled customer
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(vikram.id),
    type: 'you_got',
    amountPaise: 200000, // settles ₹2,000 opening balance
    dateKey: d(-8),
    description: 'Full settlement received',
    attachmentNote: 'UPI-11209',
    syncToCashBook: true,
  })

  // Suppliers
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(metroWholesale.id),
    type: 'you_got',
    amountPaise: 1450000, // ₹14,500 stock purchased on credit
    dateKey: d(-12),
    description: 'Bulk inventory purchase Bill #MW-884',
    attachmentNote: 'MW-884',
    syncToCashBook: false,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(metroWholesale.id),
    type: 'you_gave',
    amountPaise: 900000, // ₹9,000 paid to supplier via CashBook
    dateKey: d(-3),
    description: 'NEFT payment to Metro Wholesale',
    attachmentNote: 'NEFT-33102',
    syncToCashBook: true,
  })

  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(shaktiPaper.id),
    type: 'you_got',
    amountPaise: 480000, // ₹4,800 credit purchase
    dateKey: d(-7),
    description: 'Corrugated cartons & tape roll batch',
    attachmentNote: 'SP-410',
    syncToCashBook: false,
  })
  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(shaktiPaper.id),
    type: 'you_gave',
    amountPaise: 150000, // ₹1,500 paid today
    dateKey: today,
    description: 'Part payment to Shakti Packaging',
    attachmentNote: 'UPI-77891',
    syncToCashBook: true,
  })

  await khataService.createEntry(ownerId, {
    partyId: new ObjectId(cloudInfra.id),
    type: 'you_got',
    amountPaise: 650000, // ₹6,500 payable
    dateKey: d(-2),
    description: 'Annual router & UPS servicing bill',
    attachmentNote: 'APX-119',
    syncToCashBook: false,
  })

  // 4. Opening / Standalone CashBook Entries (so cash balance starts strong and spans dates)
  await cashService.createEntry(ownerId, {
    type: 'cash_in',
    amountPaise: 5000000, // ₹50,000 opening working capital
    dateKey: monthOffsetDateKey(today, 2, 1),
    categoryId: null,
    categoryName: 'Owner Capital',
    description: 'Personal CashBook starting reserve',
    partyId: null,
    syncToKhata: false,
  })
  await cashService.createEntry(ownerId, {
    type: 'cash_in',
    amountPaise: 1200000, // ₹12,000 cash deposit
    dateKey: d(-1),
    categoryId: null,
    categoryName: 'Bank Deposit',
    description: 'Cash counter deposit',
    partyId: null,
    syncToKhata: false,
  })
  await cashService.createEntry(ownerId, {
    type: 'cash_out',
    amountPaise: 250000, // ₹2,500 withdrawal yesterday
    dateKey: d(-1),
    categoryId: null,
    categoryName: 'Petty Cash',
    description: 'Office petty cash float',
    partyId: null,
    syncToKhata: false,
  })
  await cashService.createEntry(ownerId, {
    type: 'cash_in',
    amountPaise: 380000, // ₹3,800 today cash sales
    dateKey: today,
    categoryId: null,
    categoryName: 'Sales',
    description: 'Walk-in counter UPI sales',
    partyId: null,
    syncToKhata: false,
  })

  // 5. Historical + Current Month Income Entries (last 5 months + this month + today)
  const incomeSeed: Array<{
    amountPaise: number
    dateKey: string
    categoryName: string
    description: string
    syncToCashBook: boolean
  }> = [
    // Previous months for rich Monthly & Yearly charts
    {
      amountPaise: 8500000,
      dateKey: monthOffsetDateKey(today, 5, 5),
      categoryName: 'Salary',
      description: 'Monthly salary credit',
      syncToCashBook: true,
    },
    {
      amountPaise: 2400000,
      dateKey: monthOffsetDateKey(today, 5, 18),
      categoryName: 'Freelance',
      description: 'Web architecture sprint',
      syncToCashBook: true,
    },
    {
      amountPaise: 8500000,
      dateKey: monthOffsetDateKey(today, 4, 5),
      categoryName: 'Salary',
      description: 'Monthly salary credit',
      syncToCashBook: true,
    },
    {
      amountPaise: 3100000,
      dateKey: monthOffsetDateKey(today, 4, 21),
      categoryName: 'Business Revenue',
      description: 'Retail hardware margin',
      syncToCashBook: true,
    },
    {
      amountPaise: 8500000,
      dateKey: monthOffsetDateKey(today, 3, 5),
      categoryName: 'Salary',
      description: 'Monthly salary credit',
      syncToCashBook: true,
    },
    {
      amountPaise: 1800000,
      dateKey: monthOffsetDateKey(today, 3, 14),
      categoryName: 'Rental Income',
      description: 'Flat rent received',
      syncToCashBook: true,
    },
    {
      amountPaise: 8800000,
      dateKey: monthOffsetDateKey(today, 2, 5),
      categoryName: 'Salary',
      description: 'Monthly salary credit',
      syncToCashBook: true,
    },
    {
      amountPaise: 2750000,
      dateKey: monthOffsetDateKey(today, 2, 19),
      categoryName: 'Consulting',
      description: 'Advisory retainer',
      syncToCashBook: true,
    },
    {
      amountPaise: 8800000,
      dateKey: monthOffsetDateKey(today, 1, 5),
      categoryName: 'Salary',
      description: 'Last month salary',
      syncToCashBook: true,
    },
    {
      amountPaise: 1800000,
      dateKey: monthOffsetDateKey(today, 1, 10),
      categoryName: 'Rental Income',
      description: 'Last month rental income',
      syncToCashBook: true,
    },
    {
      amountPaise: 940000,
      dateKey: monthOffsetDateKey(today, 1, 22),
      categoryName: 'Interest & Dividends',
      description: 'Quarterly FD interest & equity dividend',
      syncToCashBook: true,
    },
    // Current month & today
    {
      amountPaise: 9200000, // ₹92,000
      dateKey: monthOffsetDateKey(today, 0, 1),
      categoryName: 'Salary',
      description: 'Current month salary credit',
      syncToCashBook: true,
    },
    {
      amountPaise: 1800000, // ₹18,000
      dateKey: monthOffsetDateKey(today, 0, 2),
      categoryName: 'Rental Income',
      description: 'Tenant monthly rent transfer',
      syncToCashBook: true,
    },
    {
      amountPaise: 1450000, // ₹14,500 today!
      dateKey: today,
      categoryName: 'Consulting',
      description: 'Product audit milestone fee',
      syncToCashBook: true,
    },
    {
      amountPaise: 125000, // ₹1,250 today!
      dateKey: today,
      categoryName: 'Refund / Cashback',
      description: 'Credit card statement cashback',
      syncToCashBook: false,
    },
  ]

  for (const inc of incomeSeed) {
    await incomeExpenseService.createIncome(ownerId, {
      ...inc,
      categoryId: null,
    })
  }

  // 6. Historical + Current Month Expense Entries (including recurring + today's spend)
  const expenseSeed: Array<{
    amountPaise: number
    dateKey: string
    categoryName: string
    description: string
    isRecurring: boolean
    recurringInterval: 'weekly' | 'monthly' | 'yearly' | null
    syncToCashBook: boolean
  }> = [
    // Prior months
    {
      amountPaise: 2200000,
      dateKey: monthOffsetDateKey(today, 5, 4),
      categoryName: 'Rent',
      description: 'Apartment monthly rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 1420000,
      dateKey: monthOffsetDateKey(today, 5, 16),
      categoryName: 'Food',
      description: 'Dining & meal orders',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 2200000,
      dateKey: monthOffsetDateKey(today, 4, 4),
      categoryName: 'Rent',
      description: 'Apartment monthly rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 1850000,
      dateKey: monthOffsetDateKey(today, 4, 15),
      categoryName: 'Travel',
      description: 'Flight & hotel booking',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 2200000,
      dateKey: monthOffsetDateKey(today, 3, 4),
      categoryName: 'Rent',
      description: 'Apartment monthly rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 1180000,
      dateKey: monthOffsetDateKey(today, 3, 19),
      categoryName: 'Shopping',
      description: 'Home appliances & clothing',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 2200000,
      dateKey: monthOffsetDateKey(today, 2, 4),
      categoryName: 'Rent',
      description: 'Apartment monthly rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 960000,
      dateKey: monthOffsetDateKey(today, 2, 12),
      categoryName: 'Bills',
      description: 'Electricity, fiber internet & mobile',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 2200000,
      dateKey: monthOffsetDateKey(today, 1, 4),
      categoryName: 'Rent',
      description: 'Last month apartment rent',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 840000,
      dateKey: monthOffsetDateKey(today, 1, 11),
      categoryName: 'Groceries',
      description: 'Monthly supermarket & produce',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 620000,
      dateKey: monthOffsetDateKey(today, 1, 18),
      categoryName: 'Medical',
      description: 'Dental checkup & pharmacy',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 510000,
      dateKey: monthOffsetDateKey(today, 1, 25),
      categoryName: 'Fuel & EV',
      description: 'Petrol & highway tolls',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    // Current month & today
    {
      amountPaise: 2200000, // ₹22,000
      dateKey: monthOffsetDateKey(today, 0, 1),
      categoryName: 'Rent',
      description: 'Home rent — December',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 465000, // ₹4,650
      dateKey: monthOffsetDateKey(today, 0, 1),
      categoryName: 'Bills',
      description: 'Electricity + Airtel Fiber broadband',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 199900, // ₹1,999
      dateKey: d(-1),
      categoryName: 'Subscriptions',
      description: 'Cloud storage & workspace suite',
      isRecurring: true,
      recurringInterval: 'monthly',
      syncToCashBook: true,
    },
    {
      amountPaise: 345000, // ₹3,450
      dateKey: d(-1),
      categoryName: 'Groceries',
      description: 'Weekly BigBasket groceries',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 280000, // ₹2,800
      dateKey: today,
      categoryName: 'Food',
      description: 'Team lunch & coffee',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 165000, // ₹1,650
      dateKey: today,
      categoryName: 'Fuel & EV',
      description: 'Fuel refill',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 450000, // ₹4,500
      dateKey: today,
      categoryName: 'Business',
      description: 'Packaging supplies & courier dispatch',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
    {
      amountPaise: 120000, // ₹1,200
      dateKey: today,
      categoryName: 'Entertainment',
      description: 'Movie tickets & snacks',
      isRecurring: false,
      recurringInterval: null,
      syncToCashBook: true,
    },
  ]

  for (const exp of expenseSeed) {
    await incomeExpenseService.createExpense(ownerId, {
      ...exp,
      categoryId: null,
    })
  }

  // 7. Payment Reminders (Overdue, Due Soon, Pending, Paid)
  await reminderService.createReminder(ownerId, {
    partyId: new ObjectId(aarav.id),
    amountPaise: 1500000,
    dueDateKey: d(-2), // Overdue
    direction: 'receivable',
    notes: 'Follow up on INV-2041 balance',
  })

  await reminderService.createReminder(ownerId, {
    partyId: new ObjectId(priya.id),
    amountPaise: 500000,
    dueDateKey: d(2), // Due soon
    direction: 'receivable',
    notes: 'Monthly lighting installment',
  })

  await reminderService.createReminder(ownerId, {
    partyId: new ObjectId(metroWholesale.id),
    amountPaise: 1400000,
    dueDateKey: d(1), // Due soon
    direction: 'payable',
    notes: 'Clear Bill #MW-884 remaining balance',
  })

  await reminderService.createReminder(ownerId, {
    partyId: new ObjectId(sneha.id),
    amountPaise: 1500000,
    dueDateKey: d(9), // Pending
    direction: 'receivable',
    notes: 'Consulting milestone #2 due next week',
  })

  const paidReminder = await reminderService.createReminder(ownerId, {
    partyId: new ObjectId(vikram.id),
    amountPaise: 200000,
    dueDateKey: d(-8),
    direction: 'receivable',
    notes: 'Settled via UPI',
  })
  await reminderService.setCompleted(ownerId, new ObjectId(paidReminder.id), true)

  console.log(`Seeded comprehensive demo dataset for "${username}" successfully!`)
}

seedDemoData()
  .catch((err) => {
    console.error('Demo seed failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    const client = await getMongoClient().catch(() => null)
    if (client) await client.close()
  })
