import { CleanedDeal, CleanedWorkOrder } from '../types';
import { DEALS_CSV } from './rawCsvData';
import { WORK_ORDERS_CSV } from './rawWorkOrdersCsvData';

// Helper to normalize dates into YYYY-MM-DD
export function normalizeDate(dateStr: string | undefined): { date: string | null; logs: string[] } {
  if (!dateStr) return { date: null, logs: [] };
  const val = dateStr.trim();
  if (!val || val.toLowerCase() === 'null' || val === '-' || val === ',' || val.toLowerCase() === 'deal status' || val.toLowerCase() === 'close date (a)') {
    return { date: null, logs: [] };
  }

  // Check if it's already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return { date: val, logs: [] };
  }

  // Handle DD/MM/YYYY or D/M/YYYY or DD-MM-YYYY
  const parts = val.split(/[-/]/);
  if (parts.length === 3) {
    let year = parts[2];
    let month = parts[1];
    let day = parts[0];

    // If year is 2 digits
    if (year.length === 2) {
      year = '20' + year;
    }
    // If month/day are 1 digit
    if (month.length === 1) month = '0' + month;
    if (day.length === 1) day = '0' + day;

    // Check if the format was actually YYYY-MM-DD but got split
    if (parts[0].length === 4) {
      const y = parts[0];
      let m = parts[1];
      let d = parts[2];
      if (m.length === 1) m = '0' + m;
      if (d.length === 1) d = '0' + d;
      return { date: `${y}-${m}-${d}`, logs: [] };
    }

    const reformatted = `${year}-${month}-${day}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(reformatted)) {
      return { date: reformatted, logs: [`Reformatted date '${val}' to 'YYYY-MM-DD'`] };
    }
  }

  // Fallback
  return { date: null, logs: [`Unable to parse messy date: '${val}', fallback to null`] };
}

// Helper to parse messy numbers
export function normalizeNumber(numStr: string | undefined): { val: number; logs: string[] } {
  if (!numStr) return { val: 0, logs: [] };
  const original = numStr.trim();
  if (!original || original === '-' || original === ',' || original.toLowerCase() === 'null' || original.toLowerCase() === '#value!') {
    return { val: 0, logs: original ? [`Resolved messy value '${original}' as 0`] : [] };
  }

  // Strip commas, currency symbols, and extra characters
  let cleaned = original.replace(/[$,\s]/g, '');
  
  // Try parsing float
  const parsed = parseFloat(cleaned);
  if (isNaN(parsed)) {
    return { val: 0, logs: [`Failed to parse numerical value '${original}', fallback to 0`] };
  }

  if (parsed !== parseFloat(original.replace(/,/g, '')) && original.includes(',')) {
    return { val: parsed, logs: [`Cleaned formatting (commas/spaces) from '${original}' to '${parsed}'`] };
  }

  return { val: parsed, logs: [] };
}

// Robust CSV Line Parser that handles values with commas enclosed in double quotes
export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result.map(s => s.trim().replace(/^"|"$/g, ''));
}

export function cleanDealsData(csvText: string): CleanedDeal[] {
  const lines = csvText.split('\n');
  const cleaned: CleanedDeal[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = parseCSVLine(line);
    // If it's a header line injection
    if (parts[0] === 'Deal Name' || parts[3] === 'Deal Status' || parts.length < 5) {
      continue;
    }

    // Nezuko header injection row: "Nezuko,,,Deal Status,Close Date (A),Closure Probability..."
    if (parts[0] === 'Nezuko' && (parts[3] === 'Deal Status' || parts[8] === 'Deal Stage')) {
      continue;
    }
    // Bugs Bunny header injection: "Bugs Bunny,,,Deal Status,Close Date (A)..."
    if (parts[0] === 'Bugs Bunny' && (parts[3] === 'Deal Status' || parts[8] === 'Deal Stage')) {
      continue;
    }

    const cleaningLogs: string[] = [];

    const dealName = parts[0] || 'Unknown Deal';
    const ownerCode = parts[1] || 'UNASSIGNED';
    const clientCode = parts[2] || 'UNKNOWN_CLIENT';
    
    // Normalize Deal Status
    let dealStatus = parts[3] || 'Open';
    if (dealStatus.toLowerCase() === 'won') dealStatus = 'Won';
    else if (dealStatus.toLowerCase() === 'open') dealStatus = 'Open';
    else if (dealStatus.toLowerCase() === 'dead') dealStatus = 'Dead';
    else if (dealStatus.toLowerCase() === 'on hold') dealStatus = 'On Hold';

    const closeDateRes = normalizeDate(parts[4]);
    if (closeDateRes.logs.length > 0) cleaningLogs.push(...closeDateRes.logs);

    const closureProbability = (parts[5] === 'High' || parts[5] === 'Medium' || parts[5] === 'Low') ? parts[5] : null;
    if (parts[5] && !closureProbability) {
      cleaningLogs.push(`Sanitized invalid probability value: '${parts[5]}' to null`);
    }

    const valueRes = normalizeNumber(parts[6]);
    if (valueRes.logs.length > 0) cleaningLogs.push(...valueRes.logs);

    const tentativeCloseDateRes = normalizeDate(parts[7]);
    if (tentativeCloseDateRes.logs.length > 0) cleaningLogs.push(...tentativeCloseDateRes.logs);

    const dealStage = parts[8] || 'Unknown Stage';
    const productDeal = parts[9] || 'N/A';
    const sectorService = parts[10] || 'Others';

    const createdDateRes = normalizeDate(parts[11]);
    if (createdDateRes.logs.length > 0) cleaningLogs.push(...createdDateRes.logs);

    cleaned.push({
      dealName,
      ownerCode,
      clientCode,
      dealStatus,
      closeDate: closeDateRes.date,
      closureProbability,
      maskedDealValue: valueRes.val,
      tentativeCloseDate: tentativeCloseDateRes.date,
      dealStage,
      productDeal,
      sectorService,
      createdDate: createdDateRes.date,
      isCleaned: cleaningLogs.length > 0,
      cleaningLogs
    });
  }

  return cleaned;
}

export function cleanWorkOrdersData(csvText: string): CleanedWorkOrder[] {
  const lines = csvText.split('\n');
  const cleaned: CleanedWorkOrder[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = parseCSVLine(line);
    if (parts.length < 5 || parts[0] === 'Deal name masked' || parts[2] === 'Serial #') {
      continue;
    }

    const cleaningLogs: string[] = [];

    const dealNameMasked = parts[0] || 'Unknown Deal';
    const customerNameCode = parts[1] || 'UNKNOWN_CUSTOMER';
    const serialNumber = parts[2] || 'UNKNOWN_SERIAL';
    const natureOfWork = parts[3] || 'One time Project';
    const lastExecutedMonth = parts[4] || '';
    const executionStatus = parts[5] || 'Unknown';

    const dataDeliveryDateRes = normalizeDate(parts[6]);
    if (dataDeliveryDateRes.logs.length > 0) cleaningLogs.push(...dataDeliveryDateRes.logs);

    const dateOfPoLoiRes = normalizeDate(parts[7]);
    if (dateOfPoLoiRes.logs.length > 0) cleaningLogs.push(...dateOfPoLoiRes.logs);

    const documentType = parts[8] || 'N/A';

    const probableStartDateRes = normalizeDate(parts[9]);
    if (probableStartDateRes.logs.length > 0) cleaningLogs.push(...probableStartDateRes.logs);

    const probableEndDateRes = normalizeDate(parts[10]);
    if (probableEndDateRes.logs.length > 0) cleaningLogs.push(...probableEndDateRes.logs);

    const bdPersonnelCode = parts[11] || 'UNASSIGNED';
    const sector = parts[12] || 'Others';
    const typeOfWork = parts[13] || 'Others';
    const isSkylarkSoftwareDeliverable = parts[14] || 'NONE';

    const lastInvoiceDateRes = normalizeDate(parts[15]);
    if (lastInvoiceDateRes.logs.length > 0) cleaningLogs.push(...lastInvoiceDateRes.logs);

    const latestInvoiceNumber = parts[16] || '';

    // Numerical columns
    const amtExcl = normalizeNumber(parts[17]);
    if (amtExcl.logs.length > 0) cleaningLogs.push(...amtExcl.logs);

    const amtIncl = normalizeNumber(parts[18]);
    if (amtIncl.logs.length > 0) cleaningLogs.push(...amtIncl.logs);

    const billedExcl = normalizeNumber(parts[19]);
    if (billedExcl.logs.length > 0) cleaningLogs.push(...billedExcl.logs);

    const billedIncl = normalizeNumber(parts[20]);
    if (billedIncl.logs.length > 0) cleaningLogs.push(...billedIncl.logs);

    const collectedIncl = normalizeNumber(parts[21]);
    if (collectedIncl.logs.length > 0) cleaningLogs.push(...collectedIncl.logs);

    const toBillExcl = normalizeNumber(parts[22]);
    if (toBillExcl.logs.length > 0) cleaningLogs.push(...toBillExcl.logs);

    const toBillIncl = normalizeNumber(parts[23]);
    if (toBillIncl.logs.length > 0) cleaningLogs.push(...toBillIncl.logs);

    const receivable = normalizeNumber(parts[24]);
    if (receivable.logs.length > 0) cleaningLogs.push(...receivable.logs);

    const arPriorityAccount = parts[25] || '';
    const invoiceStatus = parts[30] || '';
    const woStatusBilled = parts[34] || '';
    const collectionStatus = parts[35] || '';
    const billingStatus = parts[37] || '';

    cleaned.push({
      dealNameMasked,
      customerNameCode,
      serialNumber,
      natureOfWork,
      lastExecutedMonth,
      executionStatus,
      dataDeliveryDate: dataDeliveryDateRes.date,
      dateOfPoLoi: dateOfPoLoiRes.date,
      documentType,
      probableStartDate: probableStartDateRes.date,
      probableEndDate: probableEndDateRes.date,
      bdPersonnelCode,
      sector,
      typeOfWork,
      isSkylarkSoftwareDeliverable,
      lastInvoiceDate: lastInvoiceDateRes.date,
      latestInvoiceNumber,
      amountRupeesExclGst: amtExcl.val,
      amountRupeesInclGst: amtIncl.val,
      billedValueRupeesExclGst: billedExcl.val,
      billedValueRupeesInclGst: billedIncl.val,
      collectedAmountRupeesInclGst: collectedIncl.val,
      amountToBeBilledExclGst: toBillExcl.val,
      amountToBeBilledInclGst: toBillIncl.val,
      amountReceivable: receivable.val,
      arPriorityAccount,
      invoiceStatus,
      woStatusBilled,
      collectionStatus,
      billingStatus,
      isCleaned: cleaningLogs.length > 0,
      cleaningLogs
    });
  }

  return cleaned;
}

export function getCleanedDataset() {
  const deals = cleanDealsData(DEALS_CSV);
  const workOrders = cleanWorkOrdersData(WORK_ORDERS_CSV);
  return { deals, workOrders };
}
