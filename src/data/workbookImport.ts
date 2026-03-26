import type {
  ExtractedInventoryRecord,
  ExtractedSalesRecord,
  ExtractedStoreRecord,
  ExtractedSummary,
  ImportedWorkbookPayload,
} from './realData';

const SALES_COLUMNS = {
  salesDate: '销售日期',
  region: '大区',
  parentStoreId: '仓店上级编号',
  parentStoreName: '仓店上级名称',
  storeId: '仓店编号',
  storeName: '仓店名称',
  styleYear: '款式年份',
  seasonName: '款式季节名称',
  categoryName: '款式小类名称',
  styleId: '款式编号',
  colorName: '颜色名称',
  colorId: '颜色编号',
  sizeName: '尺码名称',
  sizeId: '尺码编号',
  tagPrice: '吊牌价',
  quantity: '数量',
  tagAmount: '吊牌金额',
  salesAmount: '实销金额',
  discountRate: '实销折扣',
  salesYear: '销售年份',
  salesMonth: '销售月份',
  salesWeek: '销售周',
  styleColor: '款色',
} as const;

const INVENTORY_COLUMNS = {
  region: '区域',
  parentStoreId: '仓店上级编号',
  parentStoreName: '仓店上级名称',
  storeId: '仓店编号',
  storeName: '仓店名称',
  styleYear: '款式年份',
  seasonName: '款式季节名称',
  categoryGroup: '款式大类名称',
  categoryName: '款式小类名称',
  listingDate: '上市时间',
  styleId: '款式编号',
  styleName: '款式名称',
  colorId: '颜色编号',
  colorName: '颜色名称',
  tagPrice: '吊牌价',
  sizeId: '尺码编号',
  availableInventory: '可用库存',
  firstArrivalDate: '首次到货时间',
} as const;

const STORE_COLUMNS = {
  region: '区域',
  storeId: '门店代码',
  storeName: '门店名称',
} as const;

const SALES_REQUIRED_COLUMNS = Object.values(SALES_COLUMNS);
const INVENTORY_REQUIRED_COLUMNS = Object.values(INVENTORY_COLUMNS);
const STORE_REQUIRED_COLUMNS = Object.values(STORE_COLUMNS);

type SheetRows = unknown[][];
type RowObject = Record<string, unknown>;

const periodSort = (left: string, right: string) => {
  const [leftYearPart, leftWeekPart] = left.split('-W');
  const [rightYearPart, rightWeekPart] = right.split('-W');
  const leftYear = Number(leftYearPart);
  const leftWeek = Number(leftWeekPart);
  const rightYear = Number(rightYearPart);
  const rightWeek = Number(rightWeekPart);

  if (leftYear !== rightYear) return leftYear - rightYear;
  return leftWeek - rightWeek;
};

const normalizeText = (value: unknown) => String(value ?? '').trim();

const toNumber = (value: unknown) => {
  if (value === '' || value == null) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const toInteger = (value: unknown) => Math.trunc(toNumber(value));

const normalizeDiscount = (value: unknown) => {
  let numeric = toNumber(value);
  if (numeric > 1) numeric = numeric / 100;
  return numeric;
};

const mapSeasonKey = (seasonName: string): ExtractedSalesRecord['seasonKey'] => {
  if (seasonName.includes('春')) return 'spring';
  if (seasonName.includes('夏')) return 'summer';
  if (seasonName.includes('秋')) return 'autumn';
  if (seasonName.includes('冬')) return 'winter';
  return 'spring';
};

const ensureColumns = (headerRow: unknown[], requiredColumns: readonly string[], sheetLabel: string) => {
  const headers = new Set(headerRow.map((item) => normalizeText(item)));
  const missingColumns = requiredColumns.filter((column) => !headers.has(column));
  if (missingColumns.length > 0) {
    throw new Error(`${sheetLabel} 缺少字段：${missingColumns.join('、')}`);
  }
};

const toIsoDate = (value: unknown) => {
  if (value === '' || value == null) return '';

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }

  const asDate = new Date(String(value));
  return Number.isNaN(asDate.getTime()) ? '' : asDate.toISOString();
};

const isEmptyRow = (row: unknown[]) => row.every((cell) => normalizeText(cell) === '');

const rowsToObjects = (rows: SheetRows, requiredColumns: readonly string[], sheetLabel: string): RowObject[] => {
  if (!rows[0]) {
    throw new Error(`${sheetLabel} 为空，无法完成导入。`);
  }

  const headerRow = rows[0].map((cell) => normalizeText(cell));
  ensureColumns(headerRow, requiredColumns, sheetLabel);

  return rows
    .slice(1)
    .filter((row) => !isEmptyRow(row))
    .map((row) => {
      const mappedRow: RowObject = {};
      headerRow.forEach((header, index) => {
        mappedRow[header] = row[index];
      });
      return mappedRow;
    });
};

const buildSalesRecords = (rows: RowObject[]): ExtractedSalesRecord[] => {
  let invalidPeriodCount = 0;
  let invalidDateCount = 0;

  const records = rows.map((row) => {
    const styleId = normalizeText(row[SALES_COLUMNS.styleId]);
    const colorId = normalizeText(row[SALES_COLUMNS.colorId]);
    const salesYear = toInteger(row[SALES_COLUMNS.salesYear]);
    const salesWeek = toInteger(row[SALES_COLUMNS.salesWeek]);
    const salesDate = toIsoDate(row[SALES_COLUMNS.salesDate]);

    if (!salesYear || !salesWeek) invalidPeriodCount += 1;
    if (normalizeText(row[SALES_COLUMNS.salesDate]) && !salesDate) invalidDateCount += 1;

    return {
      salesDate,
      periodKey: `${salesYear}-W${String(salesWeek).padStart(2, '0')}`,
      periodLabel: `${salesYear} W${String(salesWeek).padStart(2, '0')}`,
      region: normalizeText(row[SALES_COLUMNS.region]),
      parentStoreId: normalizeText(row[SALES_COLUMNS.parentStoreId]),
      parentStoreName: normalizeText(row[SALES_COLUMNS.parentStoreName]),
      storeId: normalizeText(row[SALES_COLUMNS.storeId]),
      storeName: normalizeText(row[SALES_COLUMNS.storeName]),
      styleYear: toInteger(row[SALES_COLUMNS.styleYear]),
      seasonName: normalizeText(row[SALES_COLUMNS.seasonName]),
      seasonKey: mapSeasonKey(normalizeText(row[SALES_COLUMNS.seasonName])),
      categoryName: normalizeText(row[SALES_COLUMNS.categoryName]),
      styleId,
      styleColor: normalizeText(row[SALES_COLUMNS.styleColor]) || `${styleId}${colorId}`,
      colorName: normalizeText(row[SALES_COLUMNS.colorName]),
      colorId,
      sizeName: normalizeText(row[SALES_COLUMNS.sizeName]),
      sizeId: normalizeText(row[SALES_COLUMNS.sizeId]),
      tagPrice: toNumber(row[SALES_COLUMNS.tagPrice]),
      quantity: toInteger(row[SALES_COLUMNS.quantity]),
      tagAmount: toNumber(row[SALES_COLUMNS.tagAmount]),
      salesAmount: toNumber(row[SALES_COLUMNS.salesAmount]),
      discountRate: normalizeDiscount(row[SALES_COLUMNS.discountRate]),
      salesYear,
      salesMonth: toInteger(row[SALES_COLUMNS.salesMonth]),
      salesWeek,
    };
  });

  if (invalidPeriodCount > 0) {
    throw new Error(`销售数据中有 ${invalidPeriodCount} 行的销售年份或销售周无法解析。`);
  }

  if (invalidDateCount > 0) {
    throw new Error(`销售数据中有 ${invalidDateCount} 行的销售日期无法解析。`);
  }

  return records;
};

const buildInventoryRecords = (rows: RowObject[]): ExtractedInventoryRecord[] =>
  rows.map((row) => {
    const styleId = normalizeText(row[INVENTORY_COLUMNS.styleId]);
    const colorId = normalizeText(row[INVENTORY_COLUMNS.colorId]);
    const tagPrice = toNumber(row[INVENTORY_COLUMNS.tagPrice]);
    const availableInventory = toInteger(row[INVENTORY_COLUMNS.availableInventory]);

    return {
      snapshotDate: 'current',
      region: normalizeText(row[INVENTORY_COLUMNS.region]),
      parentStoreId: normalizeText(row[INVENTORY_COLUMNS.parentStoreId]),
      parentStoreName: normalizeText(row[INVENTORY_COLUMNS.parentStoreName]),
      storeId: normalizeText(row[INVENTORY_COLUMNS.storeId]),
      storeName: normalizeText(row[INVENTORY_COLUMNS.storeName]),
      styleYear: toInteger(row[INVENTORY_COLUMNS.styleYear]),
      seasonName: normalizeText(row[INVENTORY_COLUMNS.seasonName]),
      seasonKey: mapSeasonKey(normalizeText(row[INVENTORY_COLUMNS.seasonName])),
      categoryGroup: normalizeText(row[INVENTORY_COLUMNS.categoryGroup]),
      categoryName: normalizeText(row[INVENTORY_COLUMNS.categoryName]),
      listingDate: toIsoDate(row[INVENTORY_COLUMNS.listingDate]),
      firstArrivalDate: toIsoDate(row[INVENTORY_COLUMNS.firstArrivalDate]),
      styleId,
      styleName: normalizeText(row[INVENTORY_COLUMNS.styleName]),
      styleColor: `${styleId}${colorId}`,
      colorId,
      colorName: normalizeText(row[INVENTORY_COLUMNS.colorName]),
      sizeId: normalizeText(row[INVENTORY_COLUMNS.sizeId]),
      tagPrice,
      availableInventory,
      inventoryValue: Number((tagPrice * availableInventory).toFixed(2)),
    };
  });

const buildStoreRecords = (rows: RowObject[]): ExtractedStoreRecord[] =>
  rows.map((row) => ({
    region: normalizeText(row[STORE_COLUMNS.region]),
    storeId: normalizeText(row[STORE_COLUMNS.storeId]),
    storeName: normalizeText(row[STORE_COLUMNS.storeName]),
  }));

export const parseImportedWorkbookFile = async (file: File): Promise<ImportedWorkbookPayload> => {
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    throw new Error('仅支持上传 .xlsx 格式的 Excel 文件。');
  }

  const [{ default: readXlsxFile, readSheetNames }] = await Promise.all([import('read-excel-file/browser')]);
  const sheetNames = await readSheetNames(file);

  if (sheetNames.length < 3) {
    throw new Error('Excel 至少需要包含 3 个 sheet：销售数据、库存数据、门店信息数据。');
  }

  const [salesSheetName, inventorySheetName, storesSheetName] = sheetNames;
  const [salesRowsRaw, inventoryRowsRaw, storeRowsRaw] = await Promise.all([
    readXlsxFile(file, { sheet: salesSheetName }),
    readXlsxFile(file, { sheet: inventorySheetName }),
    readXlsxFile(file, { sheet: storesSheetName }),
  ]);

  const salesRows = rowsToObjects(salesRowsRaw, SALES_REQUIRED_COLUMNS, `sheet「${salesSheetName}」`);
  const inventoryRows = rowsToObjects(inventoryRowsRaw, INVENTORY_REQUIRED_COLUMNS, `sheet「${inventorySheetName}」`);
  const storeRows = rowsToObjects(storeRowsRaw, STORE_REQUIRED_COLUMNS, `sheet「${storesSheetName}」`);

  const sales = buildSalesRecords(salesRows);
  const inventory = buildInventoryRecords(inventoryRows);
  const stores = buildStoreRecords(storeRows);

  const summary: ExtractedSummary = {
    workbook: file.name,
    sheets: [salesSheetName, inventorySheetName, storesSheetName],
    salesRows: sales.length,
    inventoryRows: inventory.length,
    storeRows: stores.length,
    salesAmount: Number(sales.reduce((sum, item) => sum + item.salesAmount, 0).toFixed(2)),
    salesQuantity: sales.reduce((sum, item) => sum + item.quantity, 0),
    inventoryQuantity: inventory.reduce((sum, item) => sum + item.availableInventory, 0),
    inventoryValue: Number(inventory.reduce((sum, item) => sum + item.inventoryValue, 0).toFixed(2)),
    periods: Array.from(new Set(sales.map((item) => item.periodKey))).sort(periodSort),
  };

  return {
    importedAt: new Date().toISOString(),
    workbook: file.name,
    sales,
    inventory,
    stores,
    summary,
  };
};
