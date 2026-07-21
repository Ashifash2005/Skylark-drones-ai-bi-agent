export interface CleanedDeal {
  dealName: string;
  ownerCode: string;
  clientCode: string;
  dealStatus: 'Open' | 'Won' | 'On Hold' | 'Dead' | string;
  closeDate: string | null; // YYYY-MM-DD
  closureProbability: 'High' | 'Medium' | 'Low' | null;
  maskedDealValue: number;
  tentativeCloseDate: string | null; // YYYY-MM-DD
  dealStage: string;
  productDeal: string;
  sectorService: string;
  createdDate: string | null; // YYYY-MM-DD
  isCleaned: boolean;
  cleaningLogs: string[];
}

export interface CleanedWorkOrder {
  dealNameMasked: string;
  customerNameCode: string;
  serialNumber: string;
  natureOfWork: string;
  lastExecutedMonth: string;
  executionStatus: string;
  dataDeliveryDate: string | null;
  dateOfPoLoi: string | null;
  documentType: string;
  probableStartDate: string | null;
  probableEndDate: string | null;
  bdPersonnelCode: string;
  sector: string;
  typeOfWork: string;
  isSkylarkSoftwareDeliverable: string;
  lastInvoiceDate: string | null;
  latestInvoiceNumber: string;
  amountRupeesExclGst: number;
  amountRupeesInclGst: number;
  billedValueRupeesExclGst: number;
  billedValueRupeesInclGst: number;
  collectedAmountRupeesInclGst: number;
  amountToBeBilledExclGst: number;
  amountToBeBilledInclGst: number;
  amountReceivable: number;
  arPriorityAccount: string;
  invoiceStatus: string;
  woStatusBilled: string;
  collectionStatus: string;
  billingStatus: string;
  isCleaned: boolean;
  cleaningLogs: string[];
}

export interface MondayConfig {
  dealsBoardId: string;
  workOrdersBoardId: string;
  useDemoMode: boolean;
  isApiKeySet: boolean;
  isProduction: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  charts?: any[]; // Supports interactive visualizations inside chat
}
