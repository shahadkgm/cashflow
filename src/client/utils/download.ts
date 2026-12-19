import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type {
  CashBookSummaryDTO,
  CashEntryDTO,
  KhataEntryDTO,
  PartySummaryDTO,
  ReportsOverviewDTO,
  UnifiedTransactionDTO,
} from '@/shared/types/finance'
import { buildCsvString } from '@/shared/utils/csv'
import {
  formatPdfDate,
  formatTimeIST,
  getTodayISTDateKey,
} from '@/shared/utils/date'
import { formatIndianNumberPlain } from '@/shared/utils/money'

const GREEN_FILL: [number, number, number] = [226, 245, 241]
const GREEN_TEXT: [number, number, number] = [21, 128, 61]
const RED_FILL: [number, number, number] = [252, 232, 236]
const RED_TEXT: [number, number, number] = [185, 28, 28]
const BORDER_COLOR: [number, number, number] = [148, 163, 184]
const HEADER_FILL: [number, number, number] = [248, 250, 252]

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): void {
  const csv = buildCsvString(headers, rows)
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function addCenteredStatementHeader(
  doc: jsPDF,
  params: {
    topRightDate: string
    heading: string
    subHeading: string
    dateRangeText: string
  },
): number {
  const pageWidth = doc.internal.pageSize.getWidth()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(30, 41, 59)
  doc.text(params.topRightDate, pageWidth - 14, 14, { align: 'right' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.text(params.heading, pageWidth / 2, 22, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(17)
  doc.text(params.subHeading, pageWidth / 2, 30, { align: 'center' })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text(params.dateRangeText, pageWidth / 2, 37, { align: 'center' })

  return 43
}

function getFinalY(doc: jsPDF, fallback: number): number {
  const docWithAutoTable = doc as jsPDF & {
    lastAutoTable?: { finalY?: number }
  }
  return docWithAutoTable.lastAutoTable?.finalY ?? fallback
}

/**
 * Generates and downloads a green/red Khata Party Ledger PDF matching the statement layout.
 */
export function downloadPartyLedgerPdf(params: {
  party: PartySummaryDTO
  entries: KhataEntryDTO[]
  startDateKey?: string
  endDateKey?: string
}): void {
  const { party, entries, startDateKey, endDateKey } = params
  const chronological = [...entries].reverse()

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const todayStr = formatPdfDate(getTodayISTDateKey())
  const rangeStart =
    startDateKey || chronological[0]?.dateKey || getTodayISTDateKey()
  const rangeEnd =
    endDateKey ||
    chronological[chronological.length - 1]?.dateKey ||
    getTodayISTDateKey()

  const startY = addCenteredStatementHeader(doc, {
    topRightDate: todayStr,
    heading: 'Ledger',
    subHeading: party.name,
    dateRangeText: `${formatPdfDate(rangeStart)} To: ${formatPdfDate(rangeEnd)}`,
  })

  let filteredReceivedPaise = 0
  let filteredPaidPaise = 0
  let maxDecimals = party.maxDecimalPlaces ?? 2
  let cashInDecimals = 2
  let cashOutDecimals = 2

  const bodyRows = chronological.map((entry, index) => {
    const entryDecimals = entry.decimalPlaces ?? 2
    maxDecimals = Math.max(maxDecimals, entryDecimals)
    const isReceived = entry.type === 'you_got'
    if (isReceived) {
      filteredReceivedPaise += entry.amountPaise
      cashInDecimals = Math.max(cashInDecimals, entryDecimals)
    } else {
      filteredPaidPaise += entry.amountPaise
      cashOutDecimals = Math.max(cashOutDecimals, entryDecimals)
    }

    const dateText = formatPdfDate(entry.dateKey)
    const noteText = entry.notes
      ? `${entry.description || '—'}\n${entry.notes}`
      : entry.description || '—'

    return [
      String(index + 1),
      dateText,
      noteText,
      isReceived
        ? formatIndianNumberPlain(entry.amountPaise, {
            minDecimals: entry.decimalPlaces,
          })
        : '',
      !isReceived
        ? formatIndianNumberPlain(entry.amountPaise, {
            minDecimals: entry.decimalPlaces,
          })
        : '',
    ]
  })

  autoTable(doc, {
    startY,
    theme: 'grid',
    head: [['', 'Date', 'Category', 'Cash In', 'Cash Out']],
    body:
      bodyRows.length > 0
        ? bodyRows
        : [['—', '—', 'No entries in selected range', '', '']],
    styles: {
      font: 'helvetica',
      fontSize: 11.5,
      fontStyle: 'bold',
      cellPadding: 3.2,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: [30, 41, 59],
      fontSize: 11.5,
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 30, halign: 'center' },
      2: { cellWidth: 52, halign: 'left', fontSize: 10.5 },
      3: { cellWidth: 45, halign: 'right', fillColor: GREEN_FILL },
      4: { cellWidth: 45, halign: 'right', fillColor: RED_FILL },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'head' && data.column.index === 4) {
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = GREEN_FILL
        data.cell.styles.textColor = [15, 23, 42]
      }
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fillColor = RED_FILL
        data.cell.styles.textColor = [15, 23, 42]
      }
    },
  })

  const afterTableY = getFinalY(doc, startY + 20) + 6

  const openingSigned =
    party.openingBalanceDirection === 'you_got'
      ? party.openingBalancePaise
      : -party.openingBalancePaise
  const periodNet = filteredReceivedPaise - filteredPaidPaise
  const previousBalancePaise = party.netBalancePaise - periodNet
  const netBalancePaise = party.netBalancePaise

  const balanceLabel =
    netBalancePaise > 0
      ? 'Balance (To me)'
      : netBalancePaise < 0
        ? 'Balance (To you)'
        : 'Balance'

  const summaryWidth = 120
  const marginX = (doc.internal.pageSize.getWidth() - summaryWidth) / 2

  autoTable(doc, {
    startY: afterTableY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    body: [
      [
        'Total Cash In',
        formatIndianNumberPlain(filteredReceivedPaise, {
          minDecimals: cashInDecimals,
        }),
      ],
      [
        'Total Cash Out',
        formatIndianNumberPlain(filteredPaidPaise, {
          minDecimals: cashOutDecimals,
        }),
      ],
      [
        'Cash In - Cash Out',
        formatIndianNumberPlain(periodNet, { minDecimals: maxDecimals }),
      ],
      [
        'Previous Balance',
        formatIndianNumberPlain(
          startDateKey ? previousBalancePaise : openingSigned,
          { minDecimals: maxDecimals },
        ),
      ],
      [
        balanceLabel,
        formatIndianNumberPlain(netBalancePaise, {
          minDecimals: maxDecimals,
        }),
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 12,
      fontStyle: 'bold',
      cellPadding: 3.2,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      halign: 'center',
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 58 },
      1: { cellWidth: 62, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === 0) {
        data.cell.styles.textColor = GREEN_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
      if (data.row.index === 1) {
        data.cell.styles.textColor = RED_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
      if (data.column.index === 1 && data.row.index === 2) {
        if (periodNet > 0) data.cell.styles.textColor = GREEN_TEXT
        else if (periodNet < 0) data.cell.styles.textColor = RED_TEXT
      }
      if (data.row.index === 4) {
        data.cell.styles.fontSize = 13.5
        data.cell.styles.fontStyle = 'bold'
        if (netBalancePaise > 0) {
          data.cell.styles.textColor = GREEN_TEXT
          if (data.column.index === 1) {
            data.cell.styles.fillColor = GREEN_FILL
          }
        } else if (netBalancePaise < 0) {
          data.cell.styles.textColor = RED_TEXT
          if (data.column.index === 1) {
            data.cell.styles.fillColor = RED_FILL
          }
        }
      }
    },
  })

  const safeName = party.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')
  doc.save(`${safeName}-ledger.pdf`)
}

/**
 * Generates and downloads a green/red CashBook PDF statement.
 */
export function downloadCashBookPdf(params: {
  entries: CashEntryDTO[]
  summary: CashBookSummaryDTO
  startDateKey?: string
  endDateKey?: string
}): void {
  const { entries, summary, startDateKey, endDateKey } = params
  const chronological = [...entries].reverse()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const todayStr = formatPdfDate(getTodayISTDateKey())
  const rangeStart =
    startDateKey || chronological[0]?.dateKey || getTodayISTDateKey()
  const rangeEnd =
    endDateKey ||
    chronological[chronological.length - 1]?.dateKey ||
    getTodayISTDateKey()

  const startY = addCenteredStatementHeader(doc, {
    topRightDate: todayStr,
    heading: 'CashBook Statement',
    subHeading: 'Daily Cash Flow',
    dateRangeText: `${formatPdfDate(rangeStart)} To: ${formatPdfDate(rangeEnd)}`,
  })

  let totalIn = 0
  let totalOut = 0

  const rows = chronological.map((e, idx) => {
    const isIn = e.type === 'cash_in'
    if (isIn) totalIn += e.amountPaise
    else totalOut += e.amountPaise
    const label = [e.categoryName, e.description, e.partyName]
      .filter(Boolean)
      .join(' • ')
    return [
      String(idx + 1),
      `${formatPdfDate(e.dateKey)}\n${formatTimeIST(e.createdAt)}`,
      label || '—',
      isIn ? formatIndianNumberPlain(e.amountPaise) : '',
      !isIn ? formatIndianNumberPlain(e.amountPaise) : '',
    ]
  })

  autoTable(doc, {
    startY,
    theme: 'grid',
    head: [['', 'Date', 'Category & Notes', 'Cash In', 'Cash Out']],
    body: rows.length > 0 ? rows : [['—', '—', 'No entries', '', '']],
    styles: {
      font: 'helvetica',
      fontSize: 9,
      fontStyle: 'bold',
      cellPadding: 2.8,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: [30, 41, 59],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 32, halign: 'center' },
      2: { cellWidth: 'auto', halign: 'left' },
      3: { cellWidth: 32, halign: 'right', fillColor: GREEN_FILL },
      4: { cellWidth: 32, halign: 'right', fillColor: RED_FILL },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'head' && data.column.index === 4) {
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = GREEN_FILL
      }
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fillColor = RED_FILL
      }
    },
  })

  const afterTableY = getFinalY(doc, startY + 20) + 6
  const summaryWidth = 96
  const marginX = (doc.internal.pageSize.getWidth() - summaryWidth) / 2

  autoTable(doc, {
    startY: afterTableY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    body: [
      ['Total Cash In (Listed)', formatIndianNumberPlain(totalIn)],
      ['Total Cash Out (Listed)', formatIndianNumberPlain(totalOut)],
      [
        'Current Cash Balance',
        formatIndianNumberPlain(summary.currentCashBalancePaise),
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      fontStyle: 'bold',
      cellPadding: 2.5,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      halign: 'center',
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 48 },
      1: { cellWidth: 48, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.column.index === 0 && data.row.index === 0) {
        data.cell.styles.textColor = GREEN_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
      if (data.column.index === 0 && data.row.index === 1) {
        data.cell.styles.textColor = RED_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
    },
  })

  doc.save(`cashbook-${getTodayISTDateKey()}.pdf`)
}

/**
 * Generates and downloads a green/red Consolidated Transactions PDF.
 */
export function downloadTransactionsPdf(params: {
  transactions: UnifiedTransactionDTO[]
  startDateKey?: string
  endDateKey?: string
}): void {
  const { transactions, startDateKey, endDateKey } = params
  const chronological = [...transactions].reverse()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const todayStr = formatPdfDate(getTodayISTDateKey())
  const rangeStart =
    startDateKey || chronological[0]?.dateKey || getTodayISTDateKey()
  const rangeEnd =
    endDateKey ||
    chronological[chronological.length - 1]?.dateKey ||
    getTodayISTDateKey()

  const startY = addCenteredStatementHeader(doc, {
    topRightDate: todayStr,
    heading: 'Transactions Statement',
    subHeading: 'Consolidated Ledger',
    dateRangeText: `${formatPdfDate(rangeStart)} To: ${formatPdfDate(rangeEnd)}`,
  })

  let totalInflow = 0
  let totalOutflow = 0

  const rows = chronological.map((tx, idx) => {
    const isIn = tx.flow === 'inflow'
    if (isIn) totalInflow += tx.amountPaise
    else totalOutflow += tx.amountPaise
    const label = [tx.subTypeLabel, tx.partyName ?? tx.categoryName, tx.description]
      .filter(Boolean)
      .join(' • ')
    return [
      String(idx + 1),
      `${formatPdfDate(tx.dateKey)}\n${formatTimeIST(tx.createdAt)}`,
      label,
      isIn ? formatIndianNumberPlain(tx.amountPaise) : '',
      !isIn ? formatIndianNumberPlain(tx.amountPaise) : '',
    ]
  })

  autoTable(doc, {
    startY,
    theme: 'grid',
    head: [['', 'Date', 'Details', 'Received / In', 'Paid / Out']],
    body: rows.length > 0 ? rows : [['—', '—', 'No transactions', '', '']],
    styles: {
      font: 'helvetica',
      fontSize: 9,
      fontStyle: 'bold',
      cellPadding: 2.8,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'middle',
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: [30, 41, 59],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 32, halign: 'center' },
      2: { cellWidth: 'auto', halign: 'left' },
      3: { cellWidth: 32, halign: 'right', fillColor: GREEN_FILL },
      4: { cellWidth: 32, halign: 'right', fillColor: RED_FILL },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'head' && data.column.index === 4) {
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = GREEN_FILL
      }
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fillColor = RED_FILL
      }
    },
  })

  const afterTableY = getFinalY(doc, startY + 20) + 6
  const summaryWidth = 96
  const marginX = (doc.internal.pageSize.getWidth() - summaryWidth) / 2

  autoTable(doc, {
    startY: afterTableY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    body: [
      ['Total Inflow', formatIndianNumberPlain(totalInflow)],
      ['Total Outflow', formatIndianNumberPlain(totalOutflow)],
      ['Net Listed', formatIndianNumberPlain(totalInflow - totalOutflow)],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      fontStyle: 'bold',
      cellPadding: 2.5,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      halign: 'center',
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 52, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.column.index === 0 && data.row.index === 0) {
        data.cell.styles.textColor = GREEN_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
      if (data.column.index === 0 && data.row.index === 1) {
        data.cell.styles.textColor = RED_TEXT
        data.cell.styles.fontStyle = 'bold'
      }
    },
  })

  doc.save(`transactions-${getTodayISTDateKey()}.pdf`)
}

/**
 * Generates and downloads a green/red Financial Report PDF.
 */
export function downloadFinancialReportPdf(report: ReportsOverviewDTO): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const todayStr = formatPdfDate(getTodayISTDateKey())

  const startY = addCenteredStatementHeader(doc, {
    topRightDate: todayStr,
    heading: 'Financial Report',
    subHeading: 'KhataFlow Summary & Analytics',
    dateRangeText: `${formatPdfDate(report.startDateKey)} To: ${formatPdfDate(report.endDateKey)}`,
  })

  autoTable(doc, {
    startY,
    theme: 'grid',
    head: [['Section', 'Metric', 'Credit / In', 'Debit / Out']],
    body: [
      [
        'Accounting',
        'Total Recorded Income',
        formatIndianNumberPlain(report.totalIncomePaise),
        '',
      ],
      [
        'Accounting',
        'Total Recorded Expenses',
        '',
        formatIndianNumberPlain(report.totalExpensePaise),
      ],
      [
        'Accounting',
        report.netProfitPaise >= 0 ? 'Net Profit' : 'Net Loss',
        report.netProfitPaise >= 0
          ? formatIndianNumberPlain(report.netProfitPaise)
          : '',
        report.netProfitPaise < 0
          ? formatIndianNumberPlain(Math.abs(report.netProfitPaise))
          : '',
      ],
      [
        'CashBook',
        'Period Cash In',
        formatIndianNumberPlain(report.totalCashInPaise),
        '',
      ],
      [
        'CashBook',
        'Period Cash Out',
        '',
        formatIndianNumberPlain(report.totalCashOutPaise),
      ],
      [
        'CashBook',
        'Current Cash Balance',
        report.currentCashBalancePaise >= 0
          ? formatIndianNumberPlain(report.currentCashBalancePaise)
          : '',
        report.currentCashBalancePaise < 0
          ? formatIndianNumberPlain(Math.abs(report.currentCashBalancePaise))
          : '',
      ],
      [
        'KhataBook',
        'Total Receivable (You Get)',
        formatIndianNumberPlain(report.totalReceivablePaise),
        '',
      ],
      [
        'KhataBook',
        'Total Payable (You Give)',
        '',
        formatIndianNumberPlain(report.totalPayablePaise),
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 9,
      cellPadding: 2.8,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: HEADER_FILL,
      textColor: [30, 41, 59],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 28, fontStyle: 'bold' },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 34, halign: 'right', fillColor: GREEN_FILL },
      3: { cellWidth: 34, halign: 'right', fillColor: RED_FILL },
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 2) {
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.section === 'body' && data.column.index === 2) {
        data.cell.styles.fillColor = GREEN_FILL
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = RED_FILL
      }
    },
  })

  if (report.partyOutstanding.length > 0) {
    const partyStartY = getFinalY(doc, startY + 60) + 8
    autoTable(doc, {
      startY: partyStartY,
      theme: 'grid',
      head: [['#', 'Party', 'Type', 'Cash In', 'Cash Out', 'Balance']],
      body: report.partyOutstanding.map((p, idx) => [
        String(idx + 1),
        p.name,
        p.type.toUpperCase(),
        formatIndianNumberPlain(p.totalYouGotPaise, {
          minDecimals: p.maxDecimalPlaces,
        }),
        formatIndianNumberPlain(p.totalYouGavePaise, {
          minDecimals: p.maxDecimalPlaces,
        }),
        formatIndianNumberPlain(p.netBalancePaise, {
          minDecimals: p.maxDecimalPlaces,
        }),
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 2.6,
        lineColor: BORDER_COLOR,
        lineWidth: 0.25,
        textColor: [15, 23, 42],
      },
      headStyles: {
        fillColor: HEADER_FILL,
        textColor: [30, 41, 59],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 'auto' },
        2: { cellWidth: 24, halign: 'center' },
        3: { cellWidth: 28, halign: 'right', fillColor: GREEN_FILL },
        4: { cellWidth: 28, halign: 'right', fillColor: RED_FILL },
        5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'head' && data.column.index === 3) {
          data.cell.styles.textColor = GREEN_TEXT
        }
        if (data.section === 'head' && data.column.index === 4) {
          data.cell.styles.textColor = RED_TEXT
        }
        if (data.section === 'body' && data.column.index === 3) {
          data.cell.styles.fillColor = GREEN_FILL
        }
        if (data.section === 'body' && data.column.index === 4) {
          data.cell.styles.fillColor = RED_FILL
        }
      },
    })
  }

  doc.save(`financial-report-${report.startDateKey}-to-${report.endDateKey}.pdf`)
}
