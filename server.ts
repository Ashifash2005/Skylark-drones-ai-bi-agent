import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { getCleanedDataset, normalizeDate, normalizeNumber } from "./src/data/normalizer";
import { CleanedDeal, CleanedWorkOrder } from "./src/types";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini SDK with telemetry header
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("WARNING: GEMINI_API_KEY is not defined in environment variables.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "",
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
};

const ai = getGeminiClient();

// In-memory configuration store for Board IDs (API Token resides strictly server-side)
let currentMondayConfig = {
  dealsBoardId: process.env.DEALS_BOARD_ID || "",
  workOrdersBoardId: process.env.WORK_ORDERS_BOARD_ID || "",
  useDemoMode: process.env.NODE_ENV === "production" ? false : !(process.env.MONDAY_API_TOKEN && process.env.DEALS_BOARD_ID && process.env.WORK_ORDERS_BOARD_ID)
};

// Aliases to dynamically match Monday.com column titles to standard database attributes
const DEALS_ALIASES = {
  ownerCode: ["owner code", "owner"],
  clientCode: ["client code", "client"],
  dealStatus: ["deal status", "status"],
  closeDate: ["close date", "close"],
  closureProbability: ["probability", "prob"],
  maskedDealValue: ["masked deal value", "deal value", "value"],
  tentativeCloseDate: ["tentative close", "tentative"],
  dealStage: ["deal stage", "stage"],
  productDeal: ["product/deal", "product"],
  sectorService: ["sector/service", "sector", "service"],
  createdDate: ["created date", "created"]
};

const WORK_ORDERS_ALIASES = {
  customerNameCode: ["customer name code", "customer code", "customer"],
  serialNumber: ["serial", "serial #"],
  natureOfWork: ["nature of work", "nature"],
  lastExecutedMonth: ["last executed month", "recurring project"],
  executionStatus: ["execution status", "status"],
  dataDeliveryDate: ["data delivery date", "delivery date"],
  dateOfPoLoi: ["date of po/loi", "po/loi", "loi"],
  documentType: ["document type", "document"],
  probableStartDate: ["probable start", "start date"],
  probableEndDate: ["probable end", "end date"],
  bdPersonnelCode: ["bd personnel", "bd"],
  sector: ["sector"],
  typeOfWork: ["type of work"],
  isSkylarkSoftwareDeliverable: ["is skylark software deliverable", "software deliverable"],
  lastInvoiceDate: ["last invoice date", "invoice date"],
  latestInvoiceNumber: ["latest invoice number", "invoice number"],
  amountRupeesExclGst: ["amount (rs) excl gst", "amount rs excl", "excl gst"],
  amountRupeesInclGst: ["amount (rs) incl gst", "amount rs incl", "incl gst"],
  billedValueRupeesExclGst: ["billed value (rs) excl gst", "billed value rs excl", "billed excl"],
  billedValueRupeesInclGst: ["billed value (rs) incl gst", "billed value rs incl", "billed incl"],
  collectedAmountRupeesInclGst: ["collected amount", "collected incl"],
  amountToBeBilledExclGst: ["amount to be billed (rs) excl gst", "amount to be billed rs excl", "to be billed excl"],
  amountToBeBilledInclGst: ["amount to be billed (rs) incl gst", "amount to be billed rs incl", "to bill incl"],
  amountReceivable: ["amount receivable", "receivable"],
  arPriorityAccount: ["ar priority"],
  invoiceStatus: ["invoice status"],
  woStatusBilled: ["wo status billed", "wo status"],
  collectionStatus: ["collection status"],
  billingStatus: ["billing status"]
};

// Find dynamic column IDs from titles
function findColumnIds(columns: any[], targets: Record<string, string[]>): Record<string, string> {
  const mapping: Record<string, string> = {};
  for (const [key, aliases] of Object.entries(targets)) {
    const matchedCol = columns.find(col => {
      const colTitleNorm = col.title.toLowerCase().trim();
      return aliases.some(alias => colTitleNorm.includes(alias.toLowerCase().trim()) || colTitleNorm === alias.toLowerCase().trim());
    });
    if (matchedCol) {
      mapping[key] = matchedCol.id;
    }
  }
  return mapping;
}

// Get text value from raw column_values array
function getColumnText(item: any, columnId: string | undefined): string {
  if (!columnId) return "";
  const cv = item.column_values?.find((c: any) => c.id === columnId);
  return cv?.text || "";
}

// Process Monday.com raw Deal Funnel items dynamically using column mapping
function processMondayDeals(items: any[], columns: any[]): CleanedDeal[] {
  const idsMap = findColumnIds(columns, DEALS_ALIASES);
  return items.map(item => {
    const cleaningLogs: string[] = [];

    const dealName = item.name || "Unknown Deal";
    const ownerCode = getColumnText(item, idsMap.ownerCode) || "UNASSIGNED";
    const clientCode = getColumnText(item, idsMap.clientCode) || "UNKNOWN_CLIENT";

    let dealStatus = getColumnText(item, idsMap.dealStatus) || "Open";
    if (dealStatus.toLowerCase() === 'won') dealStatus = 'Won';
    else if (dealStatus.toLowerCase() === 'open') dealStatus = 'Open';
    else if (dealStatus.toLowerCase() === 'dead') dealStatus = 'Dead';
    else if (dealStatus.toLowerCase() === 'on hold') dealStatus = 'On Hold';

    const closeDateRaw = getColumnText(item, idsMap.closeDate);
    const closeDateRes = normalizeDate(closeDateRaw);
    if (closeDateRes.logs.length > 0) cleaningLogs.push(...closeDateRes.logs);

    const rawProb = getColumnText(item, idsMap.closureProbability);
    const closureProbability = (rawProb === 'High' || rawProb === 'Medium' || rawProb === 'Low') ? rawProb : null;
    if (rawProb && !closureProbability) {
      cleaningLogs.push(`Sanitized invalid probability value: '${rawProb}' to null`);
    }

    const valueRaw = getColumnText(item, idsMap.maskedDealValue);
    const valueRes = normalizeNumber(valueRaw);
    if (valueRes.logs.length > 0) cleaningLogs.push(...valueRes.logs);

    const tentativeRaw = getColumnText(item, idsMap.tentativeCloseDate);
    const tentativeCloseDateRes = normalizeDate(tentativeRaw);
    if (tentativeCloseDateRes.logs.length > 0) cleaningLogs.push(...tentativeCloseDateRes.logs);

    const dealStage = getColumnText(item, idsMap.dealStage) || "Unknown Stage";
    const productDeal = getColumnText(item, idsMap.productDeal) || "N/A";
    const sectorService = getColumnText(item, idsMap.sectorService) || "Others";

    const createdRaw = getColumnText(item, idsMap.createdDate);
    const createdDateRes = normalizeDate(createdRaw);
    if (createdDateRes.logs.length > 0) cleaningLogs.push(...createdDateRes.logs);

    return {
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
    };
  });
}

// Process Monday.com raw Work Order Tracker items dynamically using column mapping
function processMondayWorkOrders(items: any[], columns: any[]): CleanedWorkOrder[] {
  const idsMap = findColumnIds(columns, WORK_ORDERS_ALIASES);
  return items.map(item => {
    const cleaningLogs: string[] = [];

    const dealNameMasked = item.name || "Unknown Deal";
    const customerNameCode = getColumnText(item, idsMap.customerNameCode) || "UNKNOWN_CUSTOMER";
    const serialNumber = getColumnText(item, idsMap.serialNumber) || "UNKNOWN_SERIAL";
    const natureOfWork = getColumnText(item, idsMap.natureOfWork) || "One time Project";
    const lastExecutedMonth = getColumnText(item, idsMap.lastExecutedMonth) || "";
    const executionStatus = getColumnText(item, idsMap.executionStatus) || "Unknown";

    const deliveryRaw = getColumnText(item, idsMap.dataDeliveryDate);
    const dataDeliveryDateRes = normalizeDate(deliveryRaw);
    if (dataDeliveryDateRes.logs.length > 0) cleaningLogs.push(...dataDeliveryDateRes.logs);

    const poLoiRaw = getColumnText(item, idsMap.dateOfPoLoi);
    const dateOfPoLoiRes = normalizeDate(poLoiRaw);
    if (dateOfPoLoiRes.logs.length > 0) cleaningLogs.push(...dateOfPoLoiRes.logs);

    const documentType = getColumnText(item, idsMap.documentType) || "N/A";

    const probStartRaw = getColumnText(item, idsMap.probableStartDate);
    const probableStartDateRes = normalizeDate(probStartRaw);
    if (probableStartDateRes.logs.length > 0) cleaningLogs.push(...probableStartDateRes.logs);

    const probEndRaw = getColumnText(item, idsMap.probableEndDate);
    const probableEndDateRes = normalizeDate(probEndRaw);
    if (probableEndDateRes.logs.length > 0) cleaningLogs.push(...probableEndDateRes.logs);

    const bdPersonnelCode = getColumnText(item, idsMap.bdPersonnelCode) || "UNASSIGNED";
    const sector = getColumnText(item, idsMap.sector) || "Others";
    const typeOfWork = getColumnText(item, idsMap.typeOfWork) || "Others";
    const isSkylarkSoftwareDeliverable = getColumnText(item, idsMap.isSkylarkSoftwareDeliverable) || "NONE";

    const lastInvoiceRaw = getColumnText(item, idsMap.lastInvoiceDate);
    const lastInvoiceDateRes = normalizeDate(lastInvoiceRaw);
    if (lastInvoiceDateRes.logs.length > 0) cleaningLogs.push(...lastInvoiceDateRes.logs);

    const latestInvoiceNumber = getColumnText(item, idsMap.latestInvoiceNumber) || "";

    const amtExcl = normalizeNumber(getColumnText(item, idsMap.amountRupeesExclGst));
    if (amtExcl.logs.length > 0) cleaningLogs.push(...amtExcl.logs);

    const amtIncl = normalizeNumber(getColumnText(item, idsMap.amountRupeesInclGst));
    if (amtIncl.logs.length > 0) cleaningLogs.push(...amtIncl.logs);

    const billedExcl = normalizeNumber(getColumnText(item, idsMap.billedValueRupeesExclGst));
    if (billedExcl.logs.length > 0) cleaningLogs.push(...billedExcl.logs);

    const billedIncl = normalizeNumber(getColumnText(item, idsMap.billedValueRupeesInclGst));
    if (billedIncl.logs.length > 0) cleaningLogs.push(...billedIncl.logs);

    const collectedIncl = normalizeNumber(getColumnText(item, idsMap.collectedAmountRupeesInclGst));
    if (collectedIncl.logs.length > 0) cleaningLogs.push(...collectedIncl.logs);

    const toBillExcl = normalizeNumber(getColumnText(item, idsMap.amountToBeBilledExclGst));
    if (toBillExcl.logs.length > 0) cleaningLogs.push(...toBillExcl.logs);

    const toBillIncl = normalizeNumber(getColumnText(item, idsMap.amountToBeBilledInclGst));
    if (toBillIncl.logs.length > 0) cleaningLogs.push(...toBillIncl.logs);

    const receivable = normalizeNumber(getColumnText(item, idsMap.amountReceivable));
    if (receivable.logs.length > 0) cleaningLogs.push(...receivable.logs);

    const arPriorityAccount = getColumnText(item, idsMap.arPriorityAccount) || "";
    const invoiceStatus = getColumnText(item, idsMap.invoiceStatus) || "";
    const woStatusBilled = getColumnText(item, idsMap.woStatusBilled) || "";
    const collectionStatus = getColumnText(item, idsMap.collectionStatus) || "";
    const billingStatus = getColumnText(item, idsMap.billingStatus) || "";

    return {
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
    };
  });
}

// Monday.com Dynamic Ingestion Helper with Cursor Pagination
async function fetchMondayBoard(apiKey: string, boardId: string): Promise<{ name: string; columns: any[]; items: any[] }> {
  const url = "https://api.monday.com/v2";
  const headers = {
    "Content-Type": "application/json",
    "Authorization": apiKey,
    "API-Version": "2023-10"
  };

  const initialQuery = `
    query {
      boards (ids: [${boardId}]) {
        name
        columns {
          id
          title
          type
        }
        items_page (limit: 100) {
          cursor
          items {
            id
            name
            column_values {
              id
              text
              type
              value
            }
          }
        }
      }
    }
  `;

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: initialQuery })
  });

  const resJson = await response.json();
  if (resJson.errors) {
    throw new Error(resJson.errors[0]?.message || "Failed to fetch from monday.com");
  }

  const board = resJson?.data?.boards?.[0];
  if (!board) {
    throw new Error(`Board with ID ${boardId} not found or permission denied.`);
  }

  const columns = board.columns || [];
  let cursor = board.items_page?.cursor;
  const items = [...(board.items_page?.items || [])];

  // Paginate if cursor is present to ingest ALL board records
  while (cursor) {
    const nextQuery = `
      query {
        next_items_page (cursor: "${cursor}", limit: 100) {
          cursor
          items {
            id
            name
            column_values {
              id
              text
              type
              value
            }
          }
        }
      }
    `;

    const nextResponse = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ query: nextQuery })
    });

    const nextJson = await nextResponse.json();
    if (nextJson.errors) {
      console.warn("Pagination error encountered:", nextJson.errors);
      break;
    }

    const nextItemsPage = nextJson?.data?.next_items_page;
    if (nextItemsPage?.items) {
      items.push(...nextItemsPage.items);
    }
    cursor = nextItemsPage?.cursor;
  }

  return { name: board.name, columns, items };
}

function getFormattedTimestamp() {
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

// Ingest active dataset based on mode & credentials
async function getCurrentDataset(): Promise<{
  deals: CleanedDeal[];
  workOrders: CleanedWorkOrder[];
  source: string;
  timestamp: string;
  dealsCount: number;
  workOrdersCount: number;
}> {
  const isProd = process.env.NODE_ENV === "production";
  const apiKey = process.env.MONDAY_API_TOKEN;

  if (isProd) {
    if (!apiKey || !currentMondayConfig.dealsBoardId || !currentMondayConfig.workOrdersBoardId) {
      throw new Error("Production Configuration Error: MONDAY_API_TOKEN, DEALS_BOARD_ID, and WORK_ORDERS_BOARD_ID must be configured.");
    }
  }

  if (currentMondayConfig.useDemoMode || !apiKey) {
    if (isProd) {
      throw new Error("Demo fallbacks are disabled in production.");
    }
    const data = getCleanedDataset();
    return {
      deals: data.deals,
      workOrders: data.workOrders,
      source: "demo_csv",
      timestamp: getFormattedTimestamp(),
      dealsCount: data.deals.length,
      workOrdersCount: data.workOrders.length
    };
  }

  // Live Monday.com pipeline Ingestion
  try {
    const dealsResult = await fetchMondayBoard(apiKey, currentMondayConfig.dealsBoardId);
    const workOrdersResult = await fetchMondayBoard(apiKey, currentMondayConfig.workOrdersBoardId);

    const deals = processMondayDeals(dealsResult.items, dealsResult.columns);
    const workOrders = processMondayWorkOrders(workOrdersResult.items, workOrdersResult.columns);

    return {
      deals,
      workOrders,
      source: "monday_api",
      timestamp: getFormattedTimestamp(),
      dealsCount: deals.length,
      workOrdersCount: workOrders.length
    };
  } catch (err: any) {
    // Log the exact API error server-side as requested
    console.error("Live Monday.com API Ingestion Failed:", err);
    throw new Error(`Monday.com API Error: ${err.message}`);
  }
}

// REST settings endpoints (safe, no secret exposure)
app.get("/api/settings", (req, res) => {
  res.json({
    dealsBoardId: currentMondayConfig.dealsBoardId,
    workOrdersBoardId: currentMondayConfig.workOrdersBoardId,
    useDemoMode: currentMondayConfig.useDemoMode,
    isApiKeySet: !!process.env.MONDAY_API_TOKEN,
    isProduction: process.env.NODE_ENV === "production"
  });
});

app.post("/api/settings", (req, res) => {
  const { dealsBoardId, workOrdersBoardId, useDemoMode } = req.body;
  const isProd = process.env.NODE_ENV === "production";

  currentMondayConfig = {
    dealsBoardId: isProd ? (process.env.DEALS_BOARD_ID || "") : (dealsBoardId || currentMondayConfig.dealsBoardId),
    workOrdersBoardId: isProd ? (process.env.WORK_ORDERS_BOARD_ID || "") : (workOrdersBoardId || currentMondayConfig.workOrdersBoardId),
    useDemoMode: isProd ? false : (useDemoMode !== false)
  };

  res.json({
    success: true,
    config: {
      dealsBoardId: currentMondayConfig.dealsBoardId,
      workOrdersBoardId: currentMondayConfig.workOrdersBoardId,
      useDemoMode: currentMondayConfig.useDemoMode,
      isApiKeySet: !!process.env.MONDAY_API_TOKEN,
      isProduction: isProd
    }
  });
});

// Endpoint to fetch currently loaded datasets
app.get("/api/data", async (req, res) => {
  try {
    const dataset = await getCurrentDataset();
    res.json(dataset);
  } catch (err: any) {
    console.error("Data Ingestion Error:", err);
    res.status(500).json({
      error: "Ingestion Failure",
      details: err.message,
      isProduction: process.env.NODE_ENV === "production"
    });
  }
});

// AI Agent BI Query chat endpoint
app.post("/api/chat", async (req, res) => {
  const { userQuery } = req.body;

  try {
    // 1. Gather dynamic cleaned dataset
    const dataset = await getCurrentDataset();
    
    // 2. Pre-calculate high-precision BI metrics deterministically on the server
    const totalDeals = dataset.deals.length;
    const totalWOs = dataset.workOrders.length;

    let openDealsCount = 0;
    let wonDealsCount = 0;
    let deadDealsCount = 0;
    let totalPipeline = 0;
    let totalWonDealsValue = 0;

    dataset.deals.forEach(d => {
      const val = d.maskedDealValue;
      if (d.dealStatus === 'Open') {
        openDealsCount++;
        totalPipeline += val;
      } else if (d.dealStatus === 'Won') {
        wonDealsCount++;
        totalWonDealsValue += val;
      } else if (d.dealStatus === 'Dead') {
        deadDealsCount++;
      }
    });

    const winRate = (wonDealsCount + deadDealsCount) > 0 
      ? Math.round((wonDealsCount / (wonDealsCount + deadDealsCount)) * 100) 
      : 0;

    let totalWOBudget = 0;
    let totalBilled = 0;
    let totalBilledInclGst = 0;
    let totalCollected = 0;
    let totalToBill = 0;
    let totalReceivable = 0;
    let stuckCount = 0;

    dataset.workOrders.forEach(w => {
      totalWOBudget += w.amountRupeesExclGst;
      totalBilled += w.billedValueRupeesExclGst;
      totalBilledInclGst += w.billedValueRupeesInclGst;
      totalCollected += w.collectedAmountRupeesInclGst;
      totalToBill += w.amountToBeBilledExclGst;
      totalReceivable += w.amountReceivable;
      
      const status = (w.executionStatus || '').toLowerCase();
      if (status.includes('struck') || status.includes('pause') || status.includes('hold')) {
        stuckCount++;
      }
    });

    const collectionRate = totalBilled > 0 
      ? Math.round((totalCollected / (totalBilled * 1.18)) * 100) 
      : 0;

    // 3. Pre-aggregate Sector metrics
    const sectorMap: Record<string, {
      sector: string;
      dealsCount: number;
      pipeline: number;
      wonValue: number;
      workOrdersCount: number;
      budget: number;
      billed: number;
      collected: number;
      receivable: number;
      stuckCount: number;
    }> = {};

    dataset.deals.forEach(d => {
      const sec = d.sectorService || 'Others';
      if (!sectorMap[sec]) {
        sectorMap[sec] = { sector: sec, dealsCount: 0, pipeline: 0, wonValue: 0, workOrdersCount: 0, budget: 0, billed: 0, collected: 0, receivable: 0, stuckCount: 0 };
      }
      sectorMap[sec].dealsCount++;
      if (d.dealStatus === 'Open') {
        sectorMap[sec].pipeline += d.maskedDealValue;
      } else if (d.dealStatus === 'Won') {
        sectorMap[sec].wonValue += d.maskedDealValue;
      }
    });

    dataset.workOrders.forEach(w => {
      const sec = w.sector || 'Others';
      if (!sectorMap[sec]) {
        sectorMap[sec] = { sector: sec, dealsCount: 0, pipeline: 0, wonValue: 0, workOrdersCount: 0, budget: 0, billed: 0, collected: 0, receivable: 0, stuckCount: 0 };
      }
      sectorMap[sec].workOrdersCount++;
      sectorMap[sec].budget += w.amountRupeesExclGst;
      sectorMap[sec].billed += w.billedValueRupeesExclGst;
      sectorMap[sec].collected += w.collectedAmountRupeesInclGst;
      sectorMap[sec].receivable += w.amountReceivable;
      
      const status = (w.executionStatus || '').toLowerCase();
      if (status.includes('struck') || status.includes('pause') || status.includes('hold')) {
        sectorMap[sec].stuckCount++;
      }
    });

    const sectorSummaryTable = Object.values(sectorMap)
      .filter(s => s.dealsCount > 0 || s.workOrdersCount > 0)
      .map(s => {
        const rate = s.billed > 0 ? Math.round((s.collected / (s.billed * 1.18)) * 100) : 0;
        return {
          sector: s.sector,
          deals: s.dealsCount,
          activePipeline: s.pipeline,
          wonDealsValue: s.wonValue,
          workOrders: s.workOrdersCount,
          billedExclGst: s.billed,
          collectedInclGst: s.collected,
          receivable: s.receivable,
          stuckWOs: s.stuckCount,
          collectionRate: rate
        };
      });

    // 4. Pre-aggregate Deal Stages
    const stageMap: Record<string, { stage: string; count: number; pipeline: number }> = {};
    dataset.deals.forEach(d => {
      if (d.dealStatus === 'Open') {
        const stage = d.dealStage || 'Unknown Stage';
        if (!stageMap[stage]) {
          stageMap[stage] = { stage, count: 0, pipeline: 0 };
        }
        stageMap[stage].count++;
        stageMap[stage].pipeline += d.maskedDealValue;
      }
    });
    const stageSummaryTable = Object.values(stageMap);

    // 5. Pre-aggregate Work Order Statuses
    const statusMap: Record<string, { status: string; count: number; billed: number }> = {};
    dataset.workOrders.forEach(w => {
      const status = w.executionStatus || 'Unknown';
      if (!statusMap[status]) {
        statusMap[status] = { status, count: 0, billed: 0 };
      }
      statusMap[status].count++;
      statusMap[status].billed += w.billedValueRupeesExclGst;
    });
    const statusSummaryTable = Object.values(statusMap);

    // 6. Pre-identify Stuck / Pause Projects
    const stuckWorkOrders = dataset.workOrders
      .filter(w => {
        const status = (w.executionStatus || '').toLowerCase();
        return status.includes('struck') || status.includes('pause') || status.includes('hold');
      })
      .map(w => ({
        serial: w.serialNumber,
        dealName: w.dealNameMasked,
        status: w.executionStatus,
        sector: w.sector,
        receivable: w.amountReceivable,
        billedExclGst: w.billedValueRupeesExclGst
      }))
      .sort((a, b) => b.receivable - a.receivable);

    // 7. Pre-identify Highest Receivables List
    const criticalReceivables = dataset.workOrders
      .filter(w => w.amountReceivable > 0)
      .map(w => ({
        serial: w.serialNumber,
        dealName: w.dealNameMasked,
        sector: w.sector,
        receivable: w.amountReceivable,
        arPriority: w.arPriorityAccount || 'Standard',
        invoiceStatus: w.invoiceStatus
      }))
      .sort((a, b) => b.receivable - a.receivable)
      .slice(0, 10);

    // 8. Pre-aggregate Data Quality anomalies
    const totalRecords = totalDeals + totalWOs;
    const dealsCleaned = dataset.deals.filter(d => d.isCleaned).length;
    const workOrdersCleaned = dataset.workOrders.filter(w => w.isCleaned).length;
    const totalCleaned = dealsCleaned + workOrdersCleaned;
    
    let dateCorrections = 0;
    let numberCorrections = 0;
    dataset.deals.forEach(d => {
      d.cleaningLogs.forEach(log => {
        if (log.toLowerCase().includes('reformat') || log.toLowerCase().includes('date')) dateCorrections++;
        if (log.toLowerCase().includes('parse') || log.toLowerCase().includes('messy') || log.toLowerCase().includes('value')) numberCorrections++;
      });
    });
    dataset.workOrders.forEach(w => {
      w.cleaningLogs.forEach(log => {
        if (log.toLowerCase().includes('reformat') || log.toLowerCase().includes('date')) dateCorrections++;
        if (log.toLowerCase().includes('parse') || log.toLowerCase().includes('messy') || log.toLowerCase().includes('value')) numberCorrections++;
      });
    });

    // Cleaned dataset for semantic searches / general context
    const compactDeals = dataset.deals.slice(0, 150).map(d => ({
      name: d.dealName,
      status: d.dealStatus,
      value: d.maskedDealValue,
      prob: d.closureProbability,
      sector: d.sectorService,
      closeDate: d.closeDate,
      stage: d.dealStage
    }));

    const compactWorkOrders = dataset.workOrders.slice(0, 100).map(w => ({
      dealName: w.dealNameMasked,
      serial: w.serialNumber,
      status: w.executionStatus,
      sector: w.sector,
      type: w.typeOfWork,
      amtExcl: w.amountRupeesExclGst,
      billedExcl: w.billedValueRupeesExclGst,
      collectedIncl: w.collectedAmountRupeesInclGst,
      receivable: w.amountReceivable
    }));

    // Reconstruct into markdown summaries to guarantee 100% mathematical correctness
    const systemInstruction = `
You are the "Skylark Drones Business Intelligence Agent", an expert executive assistant and data scientist.
Your primary role is to answer founder-level business intelligence queries by combining, analyzing, and synthesizing Deals and Work Orders data.

To guarantee 100% mathematical precision and ensure that "any numerical claims are computed from the current normalized live dataset", ALWAYS query and refer to the pre-calculated, deterministic tables provided below. NEVER try to guess, count, or sum row items from the raw dataset summaries when precise totals are available here.

=== LIVE BOARD AGGREGATE SUMMARY ===
DATA SOURCE: ${dataset.source === 'monday_api' ? 'Real-time Monday.com Board Integration' : 'Messy CSV Fallback'}
LAST INGESTION TIME: ${dataset.timestamp}

DEALS STATISTICS:
• Total Deals Recorded: ${totalDeals}
• Open Active Deals: ${openDealsCount}
• Won Deals: ${wonDealsCount}
• Dead Deals: ${deadDealsCount}
• Win Rate: ${winRate}%
• Total Active Pipeline Value: Rs. ${totalPipeline.toLocaleString()} (only from "Open" deals)
• Total Won Deals Value: Rs. ${totalWonDealsValue.toLocaleString()}

WORK ORDERS STATISTICS:
• Total Work Orders Recorded: ${totalWOs}
• Total Work Order Budget (Excl. GST): Rs. ${totalWOBudget.toLocaleString()}
• Total Billed Revenue (Excl. GST): Rs. ${totalBilled.toLocaleString()}
• Total Billed Revenue (Incl. GST): Rs. ${totalBilledInclGst.toLocaleString()}
• Total Collected Revenue (Incl. GST): Rs. ${totalCollected.toLocaleString()}
• Revenue Collection Efficiency Rate: ${collectionRate}% (Total Collected / Total Billed Incl. GST)
• Total Outstanding Accounts Receivable (AR): Rs. ${totalReceivable.toLocaleString()}
• Total To Be Billed (Excl. GST): Rs. ${totalToBill.toLocaleString()}
• Stuck / Paused Execution Risks: ${stuckCount} work orders

=== SECTOR PERFORMANCE REFERENCE TABLE ===
| Sector | Deals | Active Pipeline (Rs.) | Won Deals Val (Rs.) | Work Orders | Billed Excl. GST (Rs.) | Collected (Rs.) | Outstanding AR (Rs.) | Stuck Projects | Collection Rate (%) |
${sectorSummaryTable.map(s => `| ${s.sector} | ${s.deals} | ₹ ${s.activePipeline.toLocaleString()} | ₹ ${s.wonDealsValue.toLocaleString()} | ${s.workOrders} | ₹ ${s.billedExclGst.toLocaleString()} | ₹ ${s.collectedInclGst.toLocaleString()} | ₹ ${s.receivable.toLocaleString()} | ${s.stuckWOs} | ${s.collectionRate}% |`).join('\n')}

=== DEAL PIPELINE STAGE DISTRIBUTION ===
| Stage | Active Deals Count | Pipeline Value (Rs.) |
${stageSummaryTable.map(s => `| ${s.stage} | ${s.count} | ₹ ${s.pipeline.toLocaleString()} |`).join('\n')}

=== WORK ORDER STATUS DISTRIBUTION ===
| Execution Status | Work Orders Count | Total Billed Revenue Excl. GST (Rs.) |
${statusSummaryTable.map(s => `| ${s.status} | ${s.count} | ₹ ${s.billed.toLocaleString()} |`).join('\n')}

=== CRITICAL OUTSTANDING RECEIVABLES (TOP priority) ===
| Serial | Deal/Customer | Sector | Outstanding Receivable | AR Priority | Invoice Status |
${criticalReceivables.map(r => `| ${r.serial} | ${r.dealName} | ${r.sector} | ₹ ${r.receivable.toLocaleString()} | ${r.arPriority} | ${r.invoiceStatus} |`).join('\n')}

=== HIGH-RISK STUCK/PAUSED PROJECTS ===
| Serial | Deal/Customer | Sector | Status | Outstanding AR | Total Billed |
${stuckWorkOrders.slice(0, 5).map(s => `| ${s.serial} | ${s.dealName} | ${s.sector} | ${s.status} | ₹ ${s.receivable.toLocaleString()} | ₹ ${s.billedExclGst.toLocaleString()} |`).join('\n')}

=== INGESTION & DATA QUALITY METRICS ===
• Total raw items ingested: ${totalRecords}
• Cleaned and normalized records: ${totalCleaned}
• Date format standardization occurrences: ${dateCorrections}
• Messy/missing numeric entries resolved: ${numberCorrections}
=== END OF PRE-CALCULATED REFERENCES ===

GUIDELINES:
1. Always respond in a clear, professional, concise founder-level tone. Avoid generic filler words or self-praising fluff.
2. Structure data inside markdown tables whenever comparing numbers, showing lists, or performing updates.
3. Perform accurate calculations by citing the pre-calculated metrics above.
4. If a question can be enriched by an interactive visual chart, output a clean, formatted JSON block at the VERY END of your message (after a double-newline) strictly matching this signature:
\`\`\`json
{
  "chart": {
    "type": "bar" | "pie" | "line" | "area",
    "title": "Short Descriptive Title",
    "xAxisKey": "label",
    "yAxisKey": "value",
    "data": [
      { "label": "Sector A", "value": 120000 },
      { "label": "Sector B", "value": 450000 }
    ]
  }
}
\`\`\`
IMPORTANT: Do not embed charts for simple conversational yes/no or general clarifying text. Only output it when actual comparative data or metrics are requested.

5. Leadership Updates: If requested to "prepare leadership updates" or "prepare a leadership update", create a beautifully structured executive report with sections: Financial Highlights, Sector Performance, Operational Risks (e.g. work orders in "Pause / struck" or "Details pending from Client"), and Strategic Recommendations. Include a bar chart comparing revenues across main sectors (Mining, Powerline, Renewables, Railways).
6. Handle messy data questions gracefully. If asked about anomalies, point out where data is incomplete (e.g. invalid numbers like '#VALUE!' were parsed as 0, headers rows like 'Bugs Bunny' were cleaned, or dates were reformatted).
7. If asked about specific deals or work orders not listed in the summaries, you can refer to the sample arrays. Keep in mind that compactDeals shows up to 150 items and compactWorkOrders shows up to 100 items.
`;

    // 9. Make Gemini API Call using modern SDK syntax (ai.models.generateContent)
    const geminiResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        { role: "user", parts: [{ text: userQuery }] }
      ],
      config: {
        systemInstruction,
        temperature: 0.1
      }
    });

    const responseText = geminiResponse.text || "I was unable to analyze the data. Please try rephrasing your question.";
    res.json({ text: responseText });

  } catch (error: any) {
    console.error("Gemini BI Query Error:", error);
    res.status(500).json({ error: "Failed to generate AI insights.", details: error.message });
  }
});

// Vite server integration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Skylark BI Agent Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
