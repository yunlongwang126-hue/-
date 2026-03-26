import inventoryRaw from './excel/inventory.json';
import salesRaw from './excel/sales.json';
import storesRaw from './excel/stores.json';
import summaryRaw from './excel/summary.json';

export interface ExtractedSalesRecord {
  salesDate: string;
  periodKey: string;
  periodLabel: string;
  region: string;
  parentStoreId: string;
  parentStoreName: string;
  storeId: string;
  storeName: string;
  styleYear: number;
  seasonName: string;
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  categoryName: string;
  styleId: string;
  styleColor: string;
  colorName: string;
  colorId: string;
  sizeName: string;
  sizeId: string;
  tagPrice: number;
  quantity: number;
  tagAmount: number;
  salesAmount: number;
  discountRate: number;
  salesYear: number;
  salesMonth: number;
  salesWeek: number;
}

export interface ExtractedInventoryRecord {
  snapshotDate: string;
  region: string;
  parentStoreId: string;
  parentStoreName: string;
  storeId: string;
  storeName: string;
  styleYear: number;
  seasonName: string;
  seasonKey: 'spring' | 'summer' | 'autumn' | 'winter';
  categoryGroup: string;
  categoryName: string;
  listingDate: string;
  firstArrivalDate: string;
  styleId: string;
  styleName: string;
  styleColor: string;
  colorId: string;
  colorName: string;
  sizeId: string;
  tagPrice: number;
  availableInventory: number;
  inventoryValue: number;
}

export interface ExtractedStoreRecord {
  region: string;
  storeId: string;
  storeName: string;
}

export interface ExtractedSummary {
  workbook: string;
  sheets: string[];
  salesRows: number;
  inventoryRows: number;
  storeRows: number;
  salesAmount: number;
  salesQuantity: number;
  inventoryQuantity: number;
  inventoryValue: number;
  periods: string[];
}

export interface ImportedWorkbookPayload {
  importedAt: string;
  workbook: string;
  sales: ExtractedSalesRecord[];
  inventory: ExtractedInventoryRecord[];
  stores: ExtractedStoreRecord[];
  summary: ExtractedSummary;
}

export interface WorkbookDataSourceInfo {
  mode: 'default' | 'imported';
  label: string;
  workbook: string;
  importedAt?: string;
}

const DEFAULT_LABEL = '默认内置数据';
const IMPORTED_LABEL = '最近导入数据';
const DB_NAME = 'fashion-retail-dashboard';
const DB_VERSION = 1;
const STORE_NAME = 'workbook_imports';
const RECORD_KEY = 'latest';

let activePayload: ImportedWorkbookPayload | null = null;
let sourceInfoCache: WorkbookDataSourceInfo | null = null;
let importedPayloadHydrated = false;
let realDataRevision = 0;

const buildDefaultPayload = (): ImportedWorkbookPayload => ({
  importedAt: '',
  workbook: (summaryRaw as ExtractedSummary).workbook,
  sales: salesRaw as ExtractedSalesRecord[],
  inventory: inventoryRaw as ExtractedInventoryRecord[],
  stores: storesRaw as ExtractedStoreRecord[],
  summary: summaryRaw as ExtractedSummary,
});

const applyPayload = (payload: ImportedWorkbookPayload, mode: WorkbookDataSourceInfo['mode']) => {
  activePayload = payload;
  sourceInfoCache = {
    mode,
    label: mode === 'imported' ? IMPORTED_LABEL : DEFAULT_LABEL,
    workbook: payload.workbook || payload.summary.workbook,
    importedAt: mode === 'imported' ? payload.importedAt : undefined,
  };
};

const ensureActivePayload = () => {
  if (!activePayload) {
    applyPayload(buildDefaultPayload(), 'default');
  }
  return activePayload as ImportedWorkbookPayload;
};

const openImportDatabase = async (): Promise<IDBDatabase | null> => {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return null;
  }

  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地数据存储。'));
  });
};

const readImportedPayload = async (): Promise<ImportedWorkbookPayload | null> => {
  const database = await openImportDatabase();
  if (!database) return null;

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(RECORD_KEY);

    request.onsuccess = () => resolve((request.result as ImportedWorkbookPayload | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error('读取本地导入数据失败。'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error('读取本地导入数据失败。'));
  });
};

const writeImportedPayload = async (payload: ImportedWorkbookPayload) => {
  const database = await openImportDatabase();
  if (!database) return;

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(payload, RECORD_KEY);

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error ?? new Error('保存导入数据失败。'));
  });
};

const deleteImportedPayload = async () => {
  const database = await openImportDatabase();
  if (!database) return;

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(RECORD_KEY);

    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error ?? new Error('清空导入数据失败。'));
  });
};

const bumpRevision = () => {
  realDataRevision += 1;
};

export const hydrateImportedWorkbookData = async () => {
  if (importedPayloadHydrated) {
    return getWorkbookDataSourceInfo();
  }

  importedPayloadHydrated = true;
  const payload = await readImportedPayload();

  if (payload) {
    applyPayload(payload, 'imported');
    bumpRevision();
  } else {
    ensureActivePayload();
  }

  return getWorkbookDataSourceInfo();
};

export const persistImportedWorkbookData = async (payload: ImportedWorkbookPayload) => {
  const normalizedPayload: ImportedWorkbookPayload = {
    ...payload,
    importedAt: payload.importedAt || new Date().toISOString(),
  };

  await writeImportedPayload(normalizedPayload);
  importedPayloadHydrated = true;
  applyPayload(normalizedPayload, 'imported');
  bumpRevision();
  return getWorkbookDataSourceInfo();
};

export const restoreDefaultWorkbookData = async () => {
  await deleteImportedPayload();
  importedPayloadHydrated = true;
  applyPayload(buildDefaultPayload(), 'default');
  bumpRevision();
  return getWorkbookDataSourceInfo();
};

export const getWorkbookDataSourceInfo = () => {
  ensureActivePayload();
  return sourceInfoCache as WorkbookDataSourceInfo;
};

export const getRealDataRevision = () => realDataRevision;

export const getExtractedSales = () => ensureActivePayload().sales;

export const getExtractedInventory = () => ensureActivePayload().inventory;

export const getExtractedStores = () => ensureActivePayload().stores;

export const getExtractedSummary = () => ensureActivePayload().summary;
