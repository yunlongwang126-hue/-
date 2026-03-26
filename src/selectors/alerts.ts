import type { ExtractedInventoryRecord } from '../data/realData';
import type { AlertRecord, SalesFact, TopProductRow } from '../types';

interface BuildAlertsInput {
  topProducts: TopProductRow[];
  allFacts: SalesFact[];
  scopeInventory: ExtractedInventoryRecord[];
  selectedPeriods: string[];
}

interface MainSizeCandidate {
  sizeId: string;
  sizeName: string;
  quantity: number;
  activeWeeks: Set<string>;
}

const safeDivide = (dividend: number, divisor: number) => (divisor === 0 ? 0 : dividend / divisor);
const getSkcKeyFromFact = (row: SalesFact) => row.styleColor || `${row.styleId}-${row.colorId}`;
const getSkcKeyFromInventory = (row: ExtractedInventoryRecord) => row.styleColor || `${row.styleId}-${row.colorId}`;
const SIZE_PREFERENCE_SCORES: Record<string, number> = {
  M: 0.12,
  L: 0.12,
  '165/88A': 0.08,
  '170/92A': 0.08,
  '160/84A': 0.05,
  '175/96A': 0.05,
};

const buildMainSizesBySkc = (allFacts: SalesFact[]) => {
  const skcFacts = new Map<string, SalesFact[]>();

  for (const row of allFacts) {
    const skcKey = getSkcKeyFromFact(row);
    const history = skcFacts.get(skcKey) ?? [];
    history.push(row);
    skcFacts.set(skcKey, history);
  }

  const mainSizesBySkc = new Map<string, string[]>();

  for (const [skcKey, history] of skcFacts.entries()) {
    const styleWeeks = new Set(history.map((item) => item.periodKey));
    const totalQuantity = history.reduce((sum, item) => sum + item.quantity, 0);
    if (styleWeeks.size === 0 || totalQuantity <= 0) continue;

    const sizeMap = new Map<string, MainSizeCandidate>();
    for (const row of history) {
      const key = row.sizeId || row.sizeName || 'UNKNOWN';
      const current = sizeMap.get(key) ?? {
        sizeId: row.sizeId || row.sizeName || 'UNKNOWN',
        sizeName: row.sizeName || row.sizeId || '未知尺码',
        quantity: 0,
        activeWeeks: new Set<string>(),
      };
      current.quantity += row.quantity;
      current.activeWeeks.add(row.periodKey);
      sizeMap.set(key, current);
    }

    const rankedSizes = Array.from(sizeMap.values())
      .map((candidate) => {
        const contributionRate = safeDivide(candidate.quantity, totalQuantity);
        const stabilityRate = safeDivide(candidate.activeWeeks.size, styleWeeks.size);
        const preferenceBoost = SIZE_PREFERENCE_SCORES[candidate.sizeName?.toUpperCase?.() ?? ''] ?? 0;
        const score = contributionRate * 0.62 + stabilityRate * 0.26 + preferenceBoost;

        return {
          sizeId: candidate.sizeId,
          sizeName: candidate.sizeName,
          contributionRate,
          stabilityRate,
          score,
        };
      })
      .sort((left, right) => {
        if (right.score !== left.score) return right.score - left.score;
        if (right.contributionRate !== left.contributionRate) return right.contributionRate - left.contributionRate;
        return right.stabilityRate - left.stabilityRate;
      })
      .slice(0, 2);

    if (rankedSizes.length > 0) {
      mainSizesBySkc.set(skcKey, rankedSizes.map((item) => item.sizeId));
    }
  }

  return mainSizesBySkc;
};

export const buildAlertRecords = ({ topProducts, allFacts, scopeInventory, selectedPeriods }: BuildAlertsInput): AlertRecord[] => {
  const alerts: AlertRecord[] = [];

  for (const row of topProducts.filter((item) => item.turnoverDays > 90 && item.currentInventory > 0).slice(0, 4)) {
    alerts.push({
      id: `turnover-${row.productId}`,
      type: '库存周转预警',
      level: 'high',
      subject: `${row.productName}（${row.productId}）`,
      metricValue: `${Math.round(row.turnoverDays)} 天`,
      ruleLabel: 'SKC库存周转天数 > 90天',
      status: 'triggered',
      source: 'actual',
      suggestion: '建议检查折扣策略、跨店调拨和陈列资源，优先处理高库存低动销款。',
    });
  }

  const skcHistoryMap = new Map<string, SalesFact[]>();
  for (const row of allFacts) {
    const skcKey = getSkcKeyFromFact(row);
    const history = skcHistoryMap.get(skcKey) ?? [];
    history.push(row);
    skcHistoryMap.set(skcKey, history);
  }

  const lastFourPeriods = selectedPeriods.slice(-4);
  const slowMovingCandidates: Array<{
    skcKey: string;
    history: SalesFact[];
    overallAverage: number;
    lastFour: number[];
    firstPeriod: string;
    totalSalesAmount: number;
  }> = [];

  for (const [skcKey, history] of skcHistoryMap.entries()) {
    if (history.length === 0) continue;

    const weeklyMap = new Map<string, number>();
    for (const row of history) {
      weeklyMap.set(row.periodKey, (weeklyMap.get(row.periodKey) ?? 0) + row.quantity);
    }

    if (weeklyMap.size < 8 || lastFourPeriods.length < 4) continue;

    const firstPeriod = Array.from(weeklyMap.keys()).sort()[0];
    const overallAverage = safeDivide(
      Array.from(weeklyMap.values()).reduce((sum, item) => sum + item, 0),
      weeklyMap.size,
    );
    const lastFour = lastFourPeriods.map((periodKey) => weeklyMap.get(periodKey) ?? 0);
    const isSlowMoving = lastFour.every((value) => value < overallAverage);
    if (!isSlowMoving) continue;

    slowMovingCandidates.push({
      skcKey,
      history,
      overallAverage,
      lastFour,
      firstPeriod,
      totalSalesAmount: history.reduce((sum, item) => sum + item.salesAmount, 0),
    });
  }

  slowMovingCandidates
    .sort((left, right) => {
      const leftRecent = left.lastFour.reduce((sum, item) => sum + item, 0);
      const rightRecent = right.lastFour.reduce((sum, item) => sum + item, 0);
      const leftGap = left.overallAverage * 4 - leftRecent;
      const rightGap = right.overallAverage * 4 - rightRecent;
      if (rightGap !== leftGap) return rightGap - leftGap;
      return right.totalSalesAmount - left.totalSalesAmount;
    })
    .slice(0, 4)
    .forEach((candidate) => {
      const sample = candidate.history[0];
      alerts.push({
        id: `slow-${candidate.skcKey}`,
        type: '滞销预警',
        level: 'medium',
        subject: `${sample.categoryName}·${sample.colorName}（${candidate.skcKey}）`,
        metricValue: `历史均周销 ${candidate.overallAverage.toFixed(1)} 件，近4周 ${candidate.lastFour.join('/')}`,
        ruleLabel: `SKC连续4周销量低于历史平均销量（自 ${candidate.firstPeriod} 起）`,
        status: 'triggered',
        source: 'actual',
        suggestion: '建议联动货品企划和门店陈列，评估是否需要降折、调拨或内容曝光支持。',
      });
    });

  const mainSizesBySkc = buildMainSizesBySkc(allFacts);
  const inventoryBySkcSize = new Map<string, number>();
  for (const row of scopeInventory) {
    const skcSizeKey = `${getSkcKeyFromInventory(row)}::${row.sizeId}`;
    inventoryBySkcSize.set(skcSizeKey, (inventoryBySkcSize.get(skcSizeKey) ?? 0) + row.availableInventory);
  }

  const sizeRiskRows = topProducts
    .map((row) => {
      const mainSizes = mainSizesBySkc.get(row.productId) ?? [];
      if (mainSizes.length === 0) return null;

      const missingSizes = mainSizes.filter((sizeId) => (inventoryBySkcSize.get(`${row.productId}::${sizeId}`) ?? 0) <= 0);
      const missingRate = safeDivide(missingSizes.length, mainSizes.length);
      if (missingRate <= 0.3) return null;

      return {
        row,
        mainSizeCount: mainSizes.length,
        missingSizeCount: missingSizes.length,
        missingRate,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((left, right) => right.missingRate - left.missingRate || right.row.salesAmount - left.row.salesAmount)
    .slice(0, 4);

  for (const item of sizeRiskRows) {
    alerts.push({
      id: `size-${item.row.productId}`,
      type: '断码预警',
      level: item.missingRate >= 0.5 ? 'high' : 'medium',
      subject: `${item.row.productName}（${item.row.productId}）`,
      metricValue: `主尺码缺失 ${item.missingSizeCount}/${item.mainSizeCount}（${(item.missingRate * 100).toFixed(0)}%）`,
      ruleLabel: 'SKC主尺码缺失率 > 30%（按销售贡献率+稳定性自动识别，优先 M/L）',
      status: 'triggered',
      source: 'actual',
      suggestion: '建议优先补齐主尺码库存，并结合门店尺码结构检查调拨与补货节奏。',
    });
  }

  for (const row of topProducts.slice(0, 10).filter((item) => item.turnoverDays > 0 && item.turnoverDays < 30).slice(0, 4)) {
    alerts.push({
      id: `hot-${row.productId}`,
      type: '畅销预警',
      level: row.turnoverDays < 15 ? 'high' : 'medium',
      subject: `${row.productName}（${row.productId}）`,
      metricValue: `库存 ${row.currentInventory} 件，可售约 ${Math.round(row.turnoverDays)} 天`,
      ruleLabel: 'SKC周销量TOP10 且 库存天数低于30天（安全区间 30-45 天）',
      status: 'triggered',
      source: 'actual',
      suggestion: '建议优先关注补货、调拨和到店节奏，避免头部商品在安全库存以下继续下滑。',
    });
  }

  return alerts
    .sort((left, right) => {
      const order = { high: 0, medium: 1, info: 2 };
      return order[left.level] - order[right.level];
    })
    .slice(0, 10);
};
