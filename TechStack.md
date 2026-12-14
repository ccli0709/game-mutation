# 專案技術棧（TechStack）

> 本專案（`game-mutation` / 突變小怪物 `GENE CHIBI`）自原 `game-mm3` 模板瘦身改建，移除 `Three.js` 與 `Zundo`，改採**純 HTML5 Canvas 2D 程序化像素合成**架構，專為手機直立螢幕（9:16）放置遊戲最佳化。

---

## 1. 核心執行環境與建置工具

| 項目 | 技術 / 套件 | 版本 | 用途說明 |
| :--- | :--- | :--- | :--- |
| **執行環境** | Node.js | `v24.21.0` | 原生 TypeScript type-stripping 執行 `node --test` |
| **建置工具** | Vite | `^8.4.0` | 開發伺服器（HMR）、生產環境打包（Rolldown `manualChunks` 拆包） |
| **前端框架** | React / React DOM | `^19.3.1` | 宣告式 UI、條件渲染、Tab 與彈窗管理 |
| **程式語言** | TypeScript | `~7.0.2` | 嚴格型別檢查（`tsc -b && vite build`，瀏覽器端排除 `*.test.ts`） |
| **Vite React 插件** | `@vitejs/plugin-react` | `^6.3.0` | JSX 轉換與 Fast Refresh |
| **Linter** | Oxlint | `^1.94.0` | 極速靜態程式碼檢查（`npm run lint`） |
| **單元測試** | Node.js Native Test Runner (`node:test`) | 內建 | 零額外測試框架依賴，直接執行 `src/**/*.test.ts` 純邏輯測試（`npm test`） |

---

## 2. 狀態管理、資料驗證與持久化

| 項目 | 技術 / 套件 | 版本 | 用途說明 |
| :--- | :--- | :--- | :--- |
| **狀態管理** | Zustand | `^5.1.0` | 單一全域 Store 管理遊戲進度、即時戰鬥狀態、事件脈衝與存檔排程 |
| **Schema 與型別推導** | Zod | `^4.6.7` | **單一真實來源**：定義基因、裝備、外觀圖層、共鳴與存檔驗證（`z.infer` 推導 TS 型別） |
| **本地持久化** | `idb-keyval` | `^6.2.1` | 瀏覽器端 IndexedDB 自動存檔／還原與離線時間戳記，零後端離線運作 |

---

## 3. 2D 程序化渲染與 UI 圖示

| 項目 | 技術 / 套件 | 版本 | 用途說明 |
| :--- | :--- | :--- | :--- |
| **角色／怪物渲染** | HTML5 Canvas 2D API | 瀏覽器內建 | `64×64` 邏輯像素 Offscreen Canvas 合成、4-neighbor 自動 1px 外框 Pass、表皮紋理遮罩與 Sprite 快取；`imageSmoothingEnabled = false` 保持銳利像素感 |
| **卡片匯出** | Canvas `toDataURL('image/png')` | 瀏覽器內建 | 零依賴一鍵匯出怪物圖鑑卡 PNG |
| **UI 圖示庫** | `lucide-react` | `^1.88.0` | 乾淨輕量的向量介面圖示 |
| **樣式系統** | 原生 CSS（CSS Variables + `100dvh`） | 瀏覽器內建 | 手機直立三段式版面、Safe Area 適配、糖果怪誕深梅紫主題 |

---

## 4. 已移除項目與原因

| 移除套件 | 原因 |
| :--- | :--- |
| `three` / `@types/three` | 本作採純 2D 側視 Q 版怪誕風，移除 WebGL 可省下 500KB+ bundle 與手機耗電，且紙娃娃圖層合成更簡單直覺 |
| `zundo` | 純放置遊玩端無 Undo / Redo 需求 |

---

## 5. 專案架構設計（三層單向依賴）

```text
src/
  core/        # 純 TS + Zod Schemas、基因/裝備表、共鳴與外觀解析純函式（零 React / DOM 依賴，node:test）
  engine/      # 純邏輯引擎（關卡主題、怪物/BOSS 生成、戰鬥公式、離線收益結算，node:test）
  renderer/    # 64×64 像素合成器、auto-outline pass、部位程序繪製、Sprite 快取與 PNG 卡片匯出
  store/       # Zustand + idb-keyval 持久化與戰鬥 tick 排程
  ui/          # 手機直立三段式介面（常駐戰鬥舞台、精簡 HUD、突變/裝備/圖鑑頁籤、吞噬/離線彈窗）
```

---

## 6. 效能拆包策略（`vite.config.ts`）

`manualChunks` 拆包結果（首版實測）：
- `index.js`：`~62.2 kB`（gzip `~21.9 kB`）— 遊戲核心、引擎、程序渲染與 UI
- `icons.js`：`~14.8 kB`（gzip `~5.9 kB`）— `lucide-react`
- `vendor.js`：`~301.9 kB`（gzip `~91.4 kB`）— `react` / `react-dom` / `zustand` / `zod` / `idb-keyval`
- `index.css`：`~10.5 kB`（gzip `~2.7 kB`）

---

## 7. 常用指令

- `npm run dev`：啟動本地開發伺服器
- `npm test`：執行 `node --experimental-strip-types --test src/**/*.test.ts` 核心與引擎單元測試
- `npm run lint`：執行 `oxlint src` 靜態檢查
- `npm run build`：執行 `tsc -b && vite build` 型別檢查與生產建置
- `npm run preview`：預覽生產建置結果
