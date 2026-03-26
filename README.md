# 服装零售数据分析Dashboard

一个专业的数据分析看板系统，用于监控服装品牌零售运营数据。集成销售、库存、门店、商品等多维度分析能力。

## 项目特性

✅ **实时多维度筛选** - 时间、季节、地区、门店、品类、商品组合筛选
✅ **9大核心KPI** - 销售、库存、折扣等关键指标，含同比/环比对比
✅ **8个专业图表模块** - 柱线混合、折线、散点、环形等多种数据可视化
✅ **门店&商品分析** - TOP20畅销商品表、门店排名、主推達成情况
✅ **服装行业指标** - 动销率、断码率、单款效率专业指标
✅ **现代UI设计** - 浅色主题、Tailwind CSS、专业BI风格
✅ **完整模拟数据** - 两年历史数据、20+门店、50+商品

## 技术栈

- **前端框架**：React 19 + TypeScript
- **打包工具**：Vite 8（快速热更新）
- **UI框架**：Tailwind CSS 3（原子化CSS）
- **图表库**：Apache ECharts 5（企业级图表）
- **状态管理**：React Hooks + Context API
- **样式处理**：PostCSS + Autoprefixer

## 快速开始

### 建议环境
- Node.js >= 16
- npm >= 8  
- Chrome/Edge最新版本
- 分辨率1920x1080+

### 安装与运行

```bash
# 进入项目目录
cd fashion-retail-dashboard

# 安装所有依赖（包含ECharts、Tailwind等）
npm install

# 开发模式运行（http://localhost:5173 或 5174）
npm run dev

# 生产环境构建
npm run build

# 本地预览生产构建
npm run preview

# ESLint代码检查
npm run lint
```

## 公网发布

如果你希望生成“任何电脑都能打开”的公网链接，推荐直接部署到 Vercel。

关键配置：

```text
Framework Preset: Vite
Root Directory: fashion-retail-dashboard
Build Command: npm run build
Output Directory: dist
```

完整步骤见：[DEPLOY_VERCEL.md](./DEPLOY_VERCEL.md)

## 核心功能模块

### 1️⃣ 全局筛选器（FilterBar）
```
时间维度：按周或按月选择（支持多选）
季节维度：春夏秋冬全选/反选
地区维度：华东/华北/华南/华中/西北
门店维度：各地区门店列表
品类维度：外套/针织/衬衫/裤子/裙子
商品维度：具体商品名称搜索
```
**特性**：一键全选/取消、实时联动更新所有图表

### 2️⃣ 经营总览（KPI卡片）
9个关键指标卡片，每个卡片显示：
- 📊 当前值 + 单位
- 📈 同比变化百分比（上升/下降/持平趋势标识）
- 🔄 环比变化百分比

**指标清单**：
1. 销售目标（¥元）
2. 实际销售金额（¥元）  
3. 达成率（%）
4. 销售件数（件）
5. 平均折扣（%）
6. 客单价（¥元）
7. 连带率（%）
8. 库存金额（¥元）
9. 库存周转（次/季）

### 3️⃣ 销售趋势分析
- 📊 **柱状图**：本周销售 vs 去年同期
- 📈 **折线图**：同比增长率、环比增长率
- **交互**：Tooltip展示详细数据、Legend切换显示

### 4️⃣ 折扣趋势分析
- 📉 **双折线图**：本周平均折扣 vs 去年同期折扣
- 📍 **散点图**：折扣率 vs 销售金额相关性分析
- **数据洞察**：识别最优折扣区间

### 5️⃣ 商品结构分析
- 🎯 **环形图**（双维度切换）
  - 按销售金额占比
  - 按销售件数占比
- **品类分布**：外套/针织/衬衫/裤子/裙子
- **交互按钮**：实时切换维度

### 6️⃣ 库存消化分析
- 📈 **面积折线图**：四季库存消化率趋势
- **计算公式**：累计销售数量 / 季节总备货数量
- **目标**：监控各季度库存去化进度

### 7️⃣ 主推商品分析
**上侧：柱线混合图**
- 📊 主推商品销售金额（柱）
- 📈 主推销售占比（折线）

**下侧：门店主推达成表**
| 门店名称 | 主推任务 | 实际销售 | 完成率 | 同比变化 |
|---------|--------|--------|--------|---------|
| 杭州店 | ¥150,000 | ¥98,500 | 65.7% ▼ | -12.5% |
| 上海店 | ¥180,000 | ¥195,300 | 108.5% ▲ | +18.3% |

### 8️⃣ 门店经营分析
**三部分组成**：

**部分1：门店销售排名**
- 水平柱状图，显示TOP10门店销售金额
- 自动排序，数值标签

**部分2：门店同比增长**
- 柱状图，颜色区分正增长（绿）/负增长（红）
- 支持下钻分析

**部分3：门店信息表**
| 门店 | 销售金额 | 销售件数 | 同比增长 | 平均折扣 |
|-----|---------|--------|---------|---------|
| 杭州店 | ¥2.58M | 8,532 | +12.3% | 18.5% |

### 9️⃣ TOP20畅销商品表
展示最畅销的20个SKU：

| 商品编码 | 商品名称 | 品类 | 销售金额 | 销售数量 | 库存 | 售罄率 | 平均折扣 |
|---------|--------|------|---------|--------|------|--------|---------|
| P001 | 羽绒服 | 外套 | ¥358,500 | 1,250 | 320 | 79.6% | 22.5% |
| P002 | 毛衣 | 针织 | ¥298,200 | 1,890 | 180 | 91.3% | 18.2% |

### 🔟 行业核心指标
**动销率** = 有销售SKU数 / 总SKU数
- 监控产品上新后的市场反应
- 目标值通常>80%

**断码率** = 缺货SKU数 / 总SKU数
- 库存不足导致错失销售机会
- 应降低到<5%

**单款效率** = 平均销售金额 & 平均库存 & 平均周转率
- 评估商品的经营效率

## 项目结构

```
fashion-retail-dashboard/
├── src/
│   ├── components/
│   │   ├── Chart.tsx                    # ECharts包装组件
│   │   ├── FilterBar.tsx                # 全局筛选器
│   │   ├── KPICards.tsx                 # KPI指标卡片网格
│   │   └── chart-modules/               # 8个图表模块
│   │       ├── SalesTrendAnalysis.tsx
│   │       ├── DiscountTrendAnalysis.tsx
│   │       ├── DiscountScatterAnalysis.tsx
│   │       ├── ProductStructureAnalysis.tsx
│   │       ├── InventoryDigestionAnalysis.tsx
│   │       ├── PromotedProductAnalysis.tsx
│   │       ├── StoreOperationAnalysis.tsx
│   │       ├── TopProductsAnalysis.tsx
│   │       └── CoreMetricsAnalysis.tsx
│   ├── hooks/
│   │   └── useFilteredData.ts           # 数据聚合与管理Hook
│   ├── data/
│   │   └── mockData.ts                  # 2年+历史模拟数据
│   ├── utils/
│   │   └── dataProcessor.ts             # 数据筛选、聚合、计算
│   ├── types/
│   │   └── index.ts                     # TypeScript类型定义
│   ├── App.tsx                          # 主应用组件
│   ├── main.tsx                         # 应用入口
│   ├── App.css                          # 应用样式
│   └── index.css                        # Tailwind导入
├── public/
│   └── vite.svg
├── index.html                           # HTML模板
├── vite.config.ts                       # Vite配置
├── tailwind.config.js                   # Tailwind配置
├── postcss.config.js                    # PostCSS配置
├── tsconfig.json                        # TypeScript配置
├── eslint.config.js                     # ESLint配置
├── package.json                         # 依赖配置
└── README.md                            # 本文件
```

## 数据处理流程

```
┌─────────────────────────────────────────────────┐
│          Mock数据生产器 (mockData.ts)             │
│  - 2年日级销售数据：730天 × 20门店 × 50SKU        │
│  - 各季度库存数据：4季 × 20门店 × 50SKU          │
│  - 时间、季节、折扣、促销等维度                   │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│       全局状态 (useFilteredData Hook)            │
│  - timeRange: 周/月选择                         │
│  - filters: 季节/地区/门店/品类/商品多选          │
│  - useMemo缓存数据聚合结果                      │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│    数据处理器 (dataProcessor.ts)                 │
│  - filterSalesData():按条件筛选原始销售数据       │
│  - aggregateSalesData():按维度聚合汇总           │
│  - calculateKPIs():计算9个KPI指标                │
│  - getWeeklySalesTrend():周级销售趋势            │
│  - getDiscountTrend():折扣趋势                   │
│  - ...其他计算函数                              │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│         React组件 (传入filters参数)              │
│  - 接收计算结果数据                             │
│  - ECharts图表渲染                              │
│  - 表格数据展示                                 │
│  - 实时更新                                    │
└─────────────────────────────────────────────────┘
```

## 筛选器交互流程

```
用户选择筛选条件 → setFilters() → 触发updateTimeRange/updateSeasons/等回调
     ↓
state更新 → useFilteredData中的useMemo依赖变化 → 触发重新计算
     ↓  
数据聚合结果更改 → 组件获得新的props → 重新渲染图表 → UI更新
```

**关键特性**：
- 🎯 一键全选/反选每个维度
- 🔗 筛选条件联动更新（改变时间自动刷新所有数据）
- 🔄 支持任意维度组合（如"华东+春季+针织"）
- ⚡ 防抖优化（缓存计算结果避免重复）

## 颜色设计系统

| 用途 | 颜色值 | RGB | 说明 |
|-----|--------|----|----|
| 主色 | #0ca5d4 | 12, 165, 212 | 蓝色，用于主要数据、正增长 |
| 辅色-成功 | #10b981 | 16, 185, 129 | 绿色，库存、正面指标 |
| 辅色-警告 | #f59e0b | 245, 158, 11 | 橙色，预警、环比变化 |
| 辅色-危险 | #ef4444 | 239, 68, 68 | 红色，负增长、库存预警 |
| 背景-白 | #ffffff | 255, 255, 255 | 卡片、表格背景 |
| 文字-深灰 | #1f2937 | 31, 41, 55 | 主文字 |
| 文字-浅灰 | #6b7280 | 107, 114, 128 | 辅助文字 |
| 边框-浅 | #e5e7eb | 229, 231, 235 | 分割线、边框 |

## 性能优化

实现的优化手段：

1. **数据缓存**
   - `useMemo`缓存`aggregateSalesData`结果
   - `useCallback`缓存回调函数避免子组件不必要渲染

2. **图表优化**
   - 单例模式管理ECharts实例
   - resize事件节流（通过removeEventListener）
   - 合理的data-label显示策略

3. **数据处理优化**
   - 模拟数据一次生成后缓存（不重复生成）
   - 使用Map数据结构快速查询聚合

4. **渲染优化**
   - 大表格虚拟滚动（可选扩展）
   - 条件渲染避免DOM节点过多

5. **网络优化**（后期接API时）
   - 请求防抖
   - 数据分页加载

## 扩展与迁移

### 接入真实API

替换 `src/data/mockData.ts`：
```typescript
// 原来：
export const getSalesData = (): SalesData[] => {
  if (!cachedSalesData) {
    cachedSalesData = generateSalesData();
  }
  return cachedSalesData;
};

// 改为：
export const getSalesData = async (): SalesData[] => {
  const response = await fetch('/api/sales');
  return response.json();
};
```

### 后端数据源对接

建议后端提供以下API：
- `GET /api/sales?date_from=&date_to=&region=&store=&category=`
- `GET /api/inventory?season=&store=`
- `GET /api/stores`
- `GET /api/products`

### 其他可选功能

- 📊 **Excel导出**：集成 `exceljs` 库
- 💾 **数据缓存**：使用 `localforage` 或 `idb`
- 🌙 **Dark Mode**：使用 Tailwind dark modifier
- 📱 **移动适配**：优化响应式布局
- 🔐 **权限控制**：基于用户角色的数据过滤
- 📈 **预测分析**：集成TensorFlow.js做销售预测

## 常见问题

**Q: 数据如何更新到最新？**
A: 当前使用Mock数据。替换dataProcessor中的数据源为API调用即可实现实时更新。

**Q: 如何在不同公司使用？**
A: 修改`tailwind.config.js`中的颜色主题、更新`src/data/mockData.ts`中的地区、门店、商品列表。

**Q: 支持中日韩以外的语言吗？**
A: 当前硬编码中文。建议使用`i18n`库实现国际化。

**Q: 移动端能否使用？**
A: 当前主要针对PC端(1920x1080+)优化。移动端需调整布局。

## 浏览器兼容性

| 浏览器 | 最低版本 | 支持状态 |
|-------|--------|--------|
| Chrome | 90+ | ✅ 完全支持 |
| Edge | 90+ | ✅ 完全支持 |
| Firefox | 88+ | ✅ 完全支持 |
| Safari | 14+ | ✅ 完全支持 |
| IE | 11 | ❌ 不支持 |

## 许可证

MIT License - 自由使用、修改、分发

## 贡献

欢迎提交Issue和Pull Request！

## 联系方式

如有任何问题或建议，欢迎反馈。

---

**最后更新**：2024年3月24日
**版本**：1.0.0
**作者**：Fashion Retail Analytics Team

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
