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

const NAVY_DARK: [number, number, number] = [11, 42, 91]
const NAVY_MID: [number, number, number] = [24, 72, 138]
const NAVY_LIGHT: [number, number, number] = [44, 102, 178]
const BLUE_HIGHLIGHT_FILL: [number, number, number] = [219, 234, 254]
const GREEN_FILL: [number, number, number] = [232, 246, 238]
const GREEN_TEXT: [number, number, number] = [21, 128, 61]
const RED_FILL: [number, number, number] = [253, 237, 239]
const RED_TEXT: [number, number, number] = [185, 28, 28]
const BORDER_COLOR: [number, number, number] = [191, 203, 219]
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

function drawStatementBanner(
  doc: jsPDF,
  params: {
    partyName: string
    dateRangeText: string
  },
): number {
  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 12
  const bannerW = pageWidth - marginX * 2
  const bannerY = 10
  const bannerH = 26

  // Main navy rounded banner
  doc.setFillColor(...NAVY_DARK)
  doc.roundedRect(marginX, bannerY, bannerW, bannerH, 4, 4, 'F')

  // Subtle decorative curve accents on the right side
  doc.setFillColor(...NAVY_MID)
  doc.ellipse(marginX + bannerW - 18, bannerY + bannerH - 2, 28, 14, 'F')
  doc.setFillColor(...NAVY_LIGHT)
  doc.ellipse(marginX + bannerW - 6, bannerY + bannerH, 16, 9, 'F')

  // Re-clip top/bottom edges cleanly by redrawing navy border
  doc.setDrawColor(...NAVY_DARK)
  doc.setLineWidth(0.5)
  doc.roundedRect(marginX, bannerY, bannerW, bannerH, 4, 4, 'S')

  // White wallet icon on the left
  const iconX = marginX + 9
  const iconY = bannerY + 8.5
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(0.65)
  doc.roundedRect(iconX, iconY + 1.5, 11, 8.5, 1.5, 1.5, 'S')
  doc.line(iconX + 1.5, iconY + 1.5, iconX + 8.5, iconY - 0.5)
  doc.line(iconX + 8.5, iconY - 0.5, iconX + 9.5, iconY + 1.5)
  doc.roundedRect(iconX + 7.5, iconY + 4.3, 3.5, 2.8, 0.7, 0.7, 'S')

  // Vertical divider line
  doc.setLineWidth(0.4)
  doc.line(iconX + 15, bannerY + 6, iconX + 15, bannerY + bannerH - 6)

  // Party name & subtitle
  const textX = iconX + 20
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  doc.text(params.partyName, textX, bannerY + 13.5, { maxWidth: 74 })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text('T R A N S A C T I O N   S T A T E M E N T', textX, bannerY + 19.8)

  // Right date range pill
  const pillW = 74
  const pillH = 12
  const pillX = marginX + bannerW - pillW - 5
  const pillY = bannerY + (bannerH - pillH) / 2
  doc.setFillColor(...NAVY_DARK)
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.4)
  doc.roundedRect(pillX, pillY, pillW, pillH, 3, 3, 'FD')

  // Calendar icon inside pill
  const calX = pillX + 3.8
  const calY = pillY + 3.4
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(0.4)
  doc.rect(calX, calY + 0.9, 4.8, 4.3)
  doc.line(calX, calY + 2.4, calX + 4.8, calY + 2.4)
  doc.line(calX + 1.3, calY, calX + 1.3, calY + 1.4)
  doc.line(calX + 3.5, calY, calX + 3.5, calY + 1.4)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.setTextColor(255, 255, 255)
  doc.text(params.dateRangeText, pillX + 10.5, pillY + 7.5)

  return bannerY + bannerH + 6
}

function drawFooterWave(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages()
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    doc.setFillColor(...NAVY_LIGHT)
    doc.triangle(0, pageHeight - 10, 0, pageHeight, pageWidth, pageHeight, 'F')
    doc.setFillColor(...NAVY_DARK)
    doc.triangle(
      pageWidth,
      pageHeight - 11,
      pageWidth,
      pageHeight,
      0,
      pageHeight,
      'F',
    )
  }
}

function renderPartyLedgerToDoc(
  doc: jsPDF,
  params: {
    party: PartySummaryDTO
    entries: KhataEntryDTO[]
    startDateKey?: string
    endDateKey?: string
  },
): void {
  const { party, entries, startDateKey, endDateKey } = params
  const chronological = [...entries].sort((a, b) => {
    const dateDiff = a.dateKey.localeCompare(b.dateKey)
    if (dateDiff !== 0) return dateDiff
    return a.createdAt.localeCompare(b.createdAt)
  })

  const rangeStart =
    startDateKey || chronological[0]?.dateKey || getTodayISTDateKey()
  const rangeEnd =
    endDateKey ||
    chronological[chronological.length - 1]?.dateKey ||
    getTodayISTDateKey()

  const startY = drawStatementBanner(doc, {
    partyName: party.name,
    dateRangeText: `${formatPdfDate(rangeStart)}  To  ${formatPdfDate(rangeEnd)}`,
  })

  let filteredDebitPaise = 0
  let filteredCreditPaise = 0
  let maxDecimals = party.maxDecimalPlaces ?? 2
  let debitDecimals = 2
  let creditDecimals = 2

  const bodyRows = chronological.map((entry, index) => {
    const entryDecimals = entry.decimalPlaces ?? 2
    maxDecimals = Math.max(maxDecimals, entryDecimals)
    const isDebit = entry.type === 'you_got'
    if (isDebit) {
      filteredDebitPaise += entry.amountPaise
      debitDecimals = Math.max(debitDecimals, entryDecimals)
    } else {
      filteredCreditPaise += entry.amountPaise
      creditDecimals = Math.max(creditDecimals, entryDecimals)
    }

    const dateText = formatPdfDate(entry.dateKey)
    const noteText = entry.notes
      ? `${entry.description || '—'}\n${entry.notes}`
      : entry.description || '—'

    return [
      String(index + 1),
      dateText,
      noteText,
      isDebit
        ? formatIndianNumberPlain(entry.amountPaise, {
            minDecimals: entry.decimalPlaces,
          })
        : '–',
      !isDebit
        ? formatIndianNumberPlain(entry.amountPaise, {
            minDecimals: entry.decimalPlaces,
          })
        : '–',
    ]
  })

  autoTable(doc, {
    startY,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [['#', 'Date', 'Category', 'Debit', 'Credit']],
    body:
      bodyRows.length > 0
        ? bodyRows
        : [['—', '—', 'No entries in selected range', '–', '–']],
    styles: {
      font: 'helvetica',
      fontSize: 12.5,
      fontStyle: 'bold',
      cellPadding: 3.6,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    headStyles: {
      fillColor: NAVY_DARK,
      textColor: [255, 255, 255],
      fontSize: 12.5,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 3.8,
    },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 34, halign: 'center' },
      2: { cellWidth: 58, halign: 'left' },
      3: {
        cellWidth: 40,
        halign: 'center',
        fillColor: GREEN_FILL,
        textColor: GREEN_TEXT,
        fontStyle: 'bold',
      },
      4: {
        cellWidth: 40,
        halign: 'center',
        fillColor: RED_FILL,
        textColor: RED_TEXT,
        fontStyle: 'bold',
      },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        data.cell.styles.fillColor = NAVY_DARK
        data.cell.styles.textColor = [255, 255, 255]
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = GREEN_FILL
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fillColor = RED_FILL
        data.cell.styles.textColor = RED_TEXT
      }
    },
  })

  const rawAfterTableY = getFinalY(doc, startY + 20) + 8
  const pageHeight = doc.internal.pageSize.getHeight()
  const afterTableY =
    rawAfterTableY + 40 > pageHeight - 16
      ? (doc.addPage(), 14)
      : rawAfterTableY

  const openingSigned =
    party.openingBalanceDirection === 'you_got'
      ? party.openingBalancePaise
      : -party.openingBalancePaise
  const periodNet = filteredDebitPaise - filteredCreditPaise
  const previousBalancePaise = startDateKey
    ? party.netBalancePaise - periodNet
    : openingSigned
  const netBalancePaise = party.netBalancePaise

  const formatDrCr = (paise: number, decimals: number) => {
    const absText = formatIndianNumberPlain(Math.abs(paise), {
      minDecimals: decimals,
    })
    if (paise > 0) return `${absText} Dr`
    if (paise < 0) return `${absText} Cr`
    return absText
  }

  const prevLabel =
    previousBalancePaise > 0
      ? 'Previous Balance (To me)'
      : previousBalancePaise < 0
        ? 'Previous Balance (To you)'
        : 'Previous Balance'

  const balanceLabel =
    netBalancePaise > 0
      ? 'Balance (To me)'
      : netBalancePaise < 0
        ? 'Balance (To you)'
        : 'Balance'

  const pageWidth = doc.internal.pageSize.getWidth()
  const cardMarginX = 20
  const cardW = pageWidth - cardMarginX * 2
  const leftPanelW = 46
  const summaryTableX = cardMarginX + leftPanelW
  const summaryTableW = cardW - leftPanelW

  autoTable(doc, {
    startY: afterTableY,
    margin: { left: summaryTableX, right: cardMarginX },
    tableWidth: summaryTableW,
    theme: 'grid',
    body: [
      [
        'Total Debit',
        formatIndianNumberPlain(filteredDebitPaise, {
          minDecimals: debitDecimals,
        }),
      ],
      [
        'Total Credit',
        formatIndianNumberPlain(filteredCreditPaise, {
          minDecimals: creditDecimals,
        }),
      ],
      [prevLabel, formatDrCr(previousBalancePaise, maxDecimals)],
      [balanceLabel, formatDrCr(netBalancePaise, maxDecimals)],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 12,
      fontStyle: 'bold',
      cellPadding: 3.2,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: summaryTableW * 0.52, halign: 'left' },
      1: { cellWidth: summaryTableW * 0.48, halign: 'center', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === 0 && data.column.index === 1) {
        data.cell.styles.fillColor = GREEN_FILL
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.row.index === 1 && data.column.index === 1) {
        data.cell.styles.fillColor = RED_FILL
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.row.index === 2 && data.column.index === 1) {
        data.cell.styles.textColor =
          previousBalancePaise > 0
            ? GREEN_TEXT
            : previousBalancePaise < 0
              ? RED_TEXT
              : [30, 41, 59]
      }
      if (data.row.index === 3) {
        data.cell.styles.fillColor = BLUE_HIGHLIGHT_FILL
        data.cell.styles.fontSize = 13.5
        data.cell.styles.fontStyle = 'bold'
        if (data.column.index === 0) {
          data.cell.styles.textColor = NAVY_DARK
        } else {
          data.cell.styles.textColor =
            netBalancePaise > 0
              ? GREEN_TEXT
              : netBalancePaise < 0
                ? RED_TEXT
                : NAVY_DARK
        }
      }
    },
  })

  const summaryEndY = getFinalY(doc, afterTableY + 34)
  const panelH = Math.max(32, summaryEndY - afterTableY)

  // Left Navy "ACCOUNT SUMMARY" panel beside the summary table
  doc.setFillColor(...NAVY_DARK)
  doc.roundedRect(cardMarginX, afterTableY, leftPanelW, panelH, 3, 3, 'F')
  doc.rect(cardMarginX + leftPanelW - 3, afterTableY, 3, panelH, 'F')

  // Bar-chart icon inside left panel
  const chartX = cardMarginX + leftPanelW / 2 - 5.5
  const chartY = afterTableY + panelH / 2 - 11
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(0.55)
  doc.rect(chartX, chartY + 4, 2.5, 4)
  doc.rect(chartX + 4, chartY + 2, 2.5, 6)
  doc.rect(chartX + 8, chartY, 2.5, 8)
  doc.line(chartX - 0.5, chartY + 2.5, chartX + 9.5, chartY - 2)

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('A C C O U N T', cardMarginX + leftPanelW / 2, afterTableY + panelH / 2 + 2.5, {
    align: 'center',
  })
  doc.text('S U M M A R Y', cardMarginX + leftPanelW / 2, afterTableY + panelH / 2 + 7, {
    align: 'center',
  })
  doc.setLineWidth(0.45)
  doc.line(
    cardMarginX + 12,
    afterTableY + panelH / 2 + 10.5,
    cardMarginX + leftPanelW - 12,
    afterTableY + panelH / 2 + 10.5,
  )
}

/**
 * Generates and downloads a navy-styled Khata Party Ledger PDF statement.
 */
export function downloadPartyLedgerPdf(params: {
  party: PartySummaryDTO
  entries: KhataEntryDTO[]
  startDateKey?: string
  endDateKey?: string
}): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  renderPartyLedgerToDoc(doc, params)
  drawFooterWave(doc)

  const safeName = params.party.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')
  doc.save(`${safeName}-ledger.pdf`)
}

/**
 * Generates and downloads one combined PDF containing an individual
 * personal ledger statement section for each party.
 */
export function downloadAllPartiesPersonalLedgersPdf(params: {
  title: string
  partyLedgers: Array<{
    party: PartySummaryDTO
    entries: KhataEntryDTO[]
  }>
  startDateKey?: string
  endDateKey?: string
}): void {
  const { title, partyLedgers, startDateKey, endDateKey } = params
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

  if (partyLedgers.length === 0) {
    drawStatementBanner(doc, {
      partyName: title,
      dateRangeText: `${formatPdfDate(startDateKey || getTodayISTDateKey())}  To  ${formatPdfDate(endDateKey || getTodayISTDateKey())}`,
    })
  } else {
    partyLedgers.forEach((item, index) => {
      if (index > 0) {
        doc.addPage()
      }
      renderPartyLedgerToDoc(doc, {
        party: item.party,
        entries: item.entries,
        startDateKey,
        endDateKey,
      })
    })
  }

  drawFooterWave(doc)
  const safeTitle = title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')
  doc.save(`${safeTitle}-personal-ledgers.pdf`)
}

/**
 * Generates and downloads a filtered multi-party Khata PDF statement
 * with all matching entries and party balance summary.
 */
export function downloadPartiesFilteredPdf(params: {
  title: string
  parties: PartySummaryDTO[]
  entries: KhataEntryDTO[]
  startDateKey?: string
  endDateKey?: string
  includeEntries: boolean
}): void {
  const { title, parties, entries, startDateKey, endDateKey, includeEntries } =
    params
  const chronological = [...entries].sort((a, b) => {
    const dateDiff = a.dateKey.localeCompare(b.dateKey)
    if (dateDiff !== 0) return dateDiff
    return a.createdAt.localeCompare(b.createdAt)
  })

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const rangeStart =
    startDateKey || chronological[0]?.dateKey || getTodayISTDateKey()
  const rangeEnd =
    endDateKey ||
    chronological[chronological.length - 1]?.dateKey ||
    getTodayISTDateKey()

  let currentY = drawStatementBanner(doc, {
    partyName: title,
    dateRangeText: `${formatPdfDate(rangeStart)}  To  ${formatPdfDate(rangeEnd)}`,
  })

  let totalDebitPaise = 0
  let totalCreditPaise = 0
  let maxDecimals = 2

  for (const p of parties) {
    maxDecimals = Math.max(maxDecimals, p.maxDecimalPlaces ?? 2)
  }

  if (includeEntries) {
    const entryRows = chronological.map((entry, idx) => {
      const entryDecimals = entry.decimalPlaces ?? 2
      maxDecimals = Math.max(maxDecimals, entryDecimals)
      const isDebit = entry.type === 'you_got'
      if (isDebit) totalDebitPaise += entry.amountPaise
      else totalCreditPaise += entry.amountPaise

      const categoryAndDesc = entry.notes
        ? `${entry.description || '—'}\n${entry.notes}`
        : entry.description || '—'

      return [
        String(idx + 1),
        formatPdfDate(entry.dateKey),
        entry.partyName || '—',
        categoryAndDesc,
        isDebit
          ? formatIndianNumberPlain(entry.amountPaise, {
              minDecimals: entryDecimals,
            })
          : '–',
        !isDebit
          ? formatIndianNumberPlain(entry.amountPaise, {
              minDecimals: entryDecimals,
            })
          : '–',
      ]
    })

    autoTable(doc, {
      startY: currentY,
      margin: { left: 12, right: 12 },
      theme: 'grid',
      head: [['#', 'Date', 'Party', 'Category', 'Debit', 'Credit']],
      body:
        entryRows.length > 0
          ? entryRows
          : [['—', '—', '—', 'No entries in selected filter', '–', '–']],
      styles: {
        font: 'helvetica',
        fontSize: 11,
        fontStyle: 'bold',
        cellPadding: 3,
        lineColor: BORDER_COLOR,
        lineWidth: 0.25,
        textColor: [30, 41, 59],
        valign: 'middle',
      },
      headStyles: {
        fillColor: NAVY_DARK,
        textColor: [255, 255, 255],
        fontSize: 11.5,
        fontStyle: 'bold',
        halign: 'center',
        cellPadding: 3.4,
      },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 28, halign: 'center' },
        2: { cellWidth: 36, halign: 'left' },
        3: { cellWidth: 45, halign: 'left' },
        4: {
          cellWidth: 33,
          halign: 'center',
          fillColor: GREEN_FILL,
          textColor: GREEN_TEXT,
        },
        5: {
          cellWidth: 33,
          halign: 'center',
          fillColor: RED_FILL,
          textColor: RED_TEXT,
        },
      },
      didParseCell: (data) => {
        if (data.section === 'head') {
          data.cell.styles.fillColor = NAVY_DARK
          data.cell.styles.textColor = [255, 255, 255]
        }
        if (data.section === 'body' && data.column.index === 4) {
          data.cell.styles.fillColor = GREEN_FILL
          data.cell.styles.textColor = GREEN_TEXT
        }
        if (data.section === 'body' && data.column.index === 5) {
          data.cell.styles.fillColor = RED_FILL
          data.cell.styles.textColor = RED_TEXT
        }
      },
    })

    currentY = getFinalY(doc, currentY + 20) + 8
  } else {
    for (const p of parties) {
      totalDebitPaise += p.totalYouGotPaise
      totalCreditPaise += p.totalYouGavePaise
    }
  }

  let totalToMePaise = 0
  let totalToYouPaise = 0
  for (const p of parties) {
    if (p.netBalancePaise > 0) totalToMePaise += p.netBalancePaise
    else if (p.netBalancePaise < 0)
      totalToYouPaise += Math.abs(p.netBalancePaise)
  }
  const netBalancePaise = totalToMePaise - totalToYouPaise

  const partyRows = parties.map((p, idx) => {
    const dec = p.maxDecimalPlaces ?? 2
    const balText =
      p.netBalancePaise > 0
        ? `${formatIndianNumberPlain(p.netBalancePaise, { minDecimals: dec })} Dr`
        : p.netBalancePaise < 0
          ? `${formatIndianNumberPlain(Math.abs(p.netBalancePaise), { minDecimals: dec })} Cr`
          : formatIndianNumberPlain(0, { minDecimals: dec })
    return [
      String(idx + 1),
      p.name,
      p.type === 'customer' ? 'Customer' : 'Supplier',
      formatIndianNumberPlain(p.totalYouGotPaise, { minDecimals: dec }),
      formatIndianNumberPlain(p.totalYouGavePaise, { minDecimals: dec }),
      balText,
    ]
  })

  autoTable(doc, {
    startY: currentY,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [['#', 'Party', 'Type', 'Debit', 'Credit', 'Balance']],
    body:
      partyRows.length > 0
        ? partyRows
        : [['—', 'No parties match filter', '—', '–', '–', '–']],
    styles: {
      font: 'helvetica',
      fontSize: 10.5,
      fontStyle: 'bold',
      cellPadding: 3,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    headStyles: {
      fillColor: NAVY_DARK,
      textColor: [255, 255, 255],
      fontSize: 11,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 3.2,
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center' },
      1: { cellWidth: 45, halign: 'left' },
      2: { cellWidth: 24, halign: 'center' },
      3: {
        cellWidth: 34,
        halign: 'center',
        fillColor: GREEN_FILL,
        textColor: GREEN_TEXT,
      },
      4: {
        cellWidth: 34,
        halign: 'center',
        fillColor: RED_FILL,
        textColor: RED_TEXT,
      },
      5: { cellWidth: 38, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'head') {
        data.cell.styles.fillColor = NAVY_DARK
        data.cell.styles.textColor = [255, 255, 255]
      }
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = GREEN_FILL
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.section === 'body' && data.column.index === 4) {
        data.cell.styles.fillColor = RED_FILL
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.section === 'body' && data.column.index === 5) {
        const party = parties[data.row.index]
        if (party) {
          if (party.netBalancePaise > 0) {
            data.cell.styles.textColor = GREEN_TEXT
          } else if (party.netBalancePaise < 0) {
            data.cell.styles.textColor = RED_TEXT
          }
        }
      }
    },
  })

  const afterTableY = getFinalY(doc, currentY + 20) + 8
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const summaryStartY =
    afterTableY + 42 > pageHeight - 16
      ? (doc.addPage(), 14)
      : afterTableY

  const cardMarginX = 20
  const cardW = pageWidth - cardMarginX * 2
  const leftPanelW = 46
  const summaryTableX = cardMarginX + leftPanelW
  const summaryTableW = cardW - leftPanelW

  const netLabel =
    netBalancePaise > 0
      ? 'Net Balance (To me)'
      : netBalancePaise < 0
        ? 'Net Balance (To you)'
        : 'Net Balance'
  const netText =
    netBalancePaise > 0
      ? `${formatIndianNumberPlain(netBalancePaise, { minDecimals: maxDecimals })} Dr`
      : netBalancePaise < 0
        ? `${formatIndianNumberPlain(Math.abs(netBalancePaise), { minDecimals: maxDecimals })} Cr`
        : formatIndianNumberPlain(0, { minDecimals: maxDecimals })

  autoTable(doc, {
    startY: summaryStartY,
    margin: { left: summaryTableX, right: cardMarginX },
    tableWidth: summaryTableW,
    theme: 'grid',
    body: [
      [
        'Total Debit',
        formatIndianNumberPlain(totalDebitPaise, { minDecimals: maxDecimals }),
      ],
      [
        'Total Credit',
        formatIndianNumberPlain(totalCreditPaise, { minDecimals: maxDecimals }),
      ],
      [
        'To Me (+)',
        formatIndianNumberPlain(totalToMePaise, { minDecimals: maxDecimals }),
      ],
      [
        'To You (−)',
        formatIndianNumberPlain(totalToYouPaise, { minDecimals: maxDecimals }),
      ],
      [netLabel, netText],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 11.5,
      fontStyle: 'bold',
      cellPadding: 3,
      lineColor: BORDER_COLOR,
      lineWidth: 0.25,
      textColor: [30, 41, 59],
      valign: 'middle',
    },
    columnStyles: {
      0: { cellWidth: summaryTableW * 0.52, halign: 'left' },
      1: { cellWidth: summaryTableW * 0.48, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.row.index === 0 && data.column.index === 1) {
        data.cell.styles.fillColor = GREEN_FILL
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.row.index === 1 && data.column.index === 1) {
        data.cell.styles.fillColor = RED_FILL
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.row.index === 2 && data.column.index === 1) {
        data.cell.styles.textColor = GREEN_TEXT
      }
      if (data.row.index === 3 && data.column.index === 1) {
        data.cell.styles.textColor = RED_TEXT
      }
      if (data.row.index === 4) {
        data.cell.styles.fillColor = BLUE_HIGHLIGHT_FILL
        data.cell.styles.fontSize = 13
        if (data.column.index === 0) {
          data.cell.styles.textColor = NAVY_DARK
        } else {
          data.cell.styles.textColor =
            netBalancePaise > 0
              ? GREEN_TEXT
              : netBalancePaise < 0
                ? RED_TEXT
                : NAVY_DARK
        }
      }
    },
  })

  const summaryEndY = getFinalY(doc, summaryStartY + 38)
  const panelH = Math.max(36, summaryEndY - summaryStartY)

  doc.setFillColor(...NAVY_DARK)
  doc.roundedRect(cardMarginX, summaryStartY, leftPanelW, panelH, 3, 3, 'F')
  doc.rect(cardMarginX + leftPanelW - 3, summaryStartY, 3, panelH, 'F')

  const chartX = cardMarginX + leftPanelW / 2 - 5.5
  const chartY = summaryStartY + panelH / 2 - 11
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(0.55)
  doc.rect(chartX, chartY + 4, 2.5, 4)
  doc.rect(chartX + 4, chartY + 2, 2.5, 6)
  doc.rect(chartX + 8, chartY, 2.5, 8)
  doc.line(chartX - 0.5, chartY + 2.5, chartX + 9.5, chartY - 2)

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('A C C O U N T', cardMarginX + leftPanelW / 2, summaryStartY + panelH / 2 + 2.5, {
    align: 'center',
  })
  doc.text('S U M M A R Y', cardMarginX + leftPanelW / 2, summaryStartY + panelH / 2 + 7, {
    align: 'center',
  })
  doc.setLineWidth(0.45)
  doc.line(
    cardMarginX + 12,
    summaryStartY + panelH / 2 + 10.5,
    cardMarginX + leftPanelW - 12,
    summaryStartY + panelH / 2 + 10.5,
  )

  drawFooterWave(doc)

  const safeTitle = title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')
  doc.save(`${safeTitle}-statement.pdf`)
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
    head: [['', 'Date', 'Category & Notes', 'Debit', 'Credit']],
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
      ['Total Debit (Listed)', formatIndianNumberPlain(totalIn)],
      ['Total Credit (Listed)', formatIndianNumberPlain(totalOut)],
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
        'Period Debit',
        formatIndianNumberPlain(report.totalCashInPaise),
        '',
      ],
      [
        'CashBook',
        'Period Credit',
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
      head: [['#', 'Party', 'Type', 'Debit', 'Credit', 'Balance']],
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
