# 專案交接

- **狀態**：**本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**（依「新 App 首發 GH 單線解耦」規範，本對話未執行 `gh repo create`、未等待 `gh-throttle.mjs`、未推送 GitHub、未修改公開 `webApps` 目錄）。
- **目前版本**：`v002 · Beta`（`version.js` 為 `const RELEASE = 'v002';`，頁首顯示 `v002 · Beta`；已封存 `history/v001.html`）
- **專案路徑**：`C:\projects\webApp\discount-stack`（獨立 Git 儲存庫，分支 `main`）
- **預期公開目的地（待 GH 發布員執行）**：
  - GitHub 儲存庫：`peterkuo/discount-stack`（公開，分支 `main` 根目錄部署 Pages）
  - 正式網址：`https://peterkuo.github.io/discount-stack/`
  - GoatCounter 統計路徑：`/discount-stack/`（端點 `https://taione.goatcounter.com/count`）
  - 公開清單分類：**(C) 可泛化工具**（不加 `data-region`）
  - 公開清單 English About：`Calculate stacked percent discounts, spend-X-save-Y coupons, free gifts, top-up gaps and tax modes offline.`

## 目標與使用情境

Top 100 #035 財務投資與消費理財 — 解決單一折數計算機無法處理多層疊加折扣的日常痛點。開箱即預載「百貨週年慶」範例（小計 1,280、滿千折百累折 → 會員 85 折 → 滿 1,500 贈品價值 200），立即可見順序差異提示（換成先打折再折百可再省 15）與湊單雷達。

## 施工前查核與適用條件

- 查核日期：2026-12-26
- 已讀規範：`C:\projects\webApp\AGENTS.md`、`webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`docs/TASTE.md`、`languages.md`、`legal.md`。
- 裝置定位：全裝置 RWD（桌機 1280×800 雙欄＋手機 390×844 單欄，觸控目標 ≥ 44px，安全區 `--top-gap`）。
- 特殊硬體：無；純前端零外部依賴，無 40MB+ AI 模型、無 COOP/COEP。
- 分享策略（R053）：試算摘要複製放主頁 Hero 區；公式分享連結（`#s=`）與 JSON 備份匯出／匯入收在「？」設定與備份區，主頁維持 80/20 極簡。
- 意見箱入口：已接入 `https://peterkuo.github.io/webApps/feedback/?app=discount-stack&v=v001&lang=<lang>`，離線單檔保留並符合白名單。
- 18 語系：`locales.js` 與 `tools/directory-names.json` 皆已補齊全部 18 語系（繁簡均含中文，無專案代號或英文複製）。

## 檔案分工、資料保存、版本與快取機制

- `index.html`：主頁面、Hero 試算區、範例情境、稅制切換、折扣堆疊區、湊單雷達、方案比較清單與「？」對話框（含設定、JSON 備份、離線下載、歷史版本、安裝教學、意見箱、MIT 授權）。
- `engine.js`：純計算引擎（零 DOM／網路依賴），支援 4 種折扣型態、累折、上限、低消、含未稅／免稅、最佳順序排列尋優（≤6 層全排列，>6 層反轉比較）、湊單門檻雷達、`#s=` 公式編解碼與狀態淨化。
- `app.js`：UI 狀態綁定、局部 DOM 即時更新（避免打字失焦）、`zh-TW`/`zh-CN` 折數顯示、Undo 復原條、比較清單、摘要複製、JSON 備份匯出／匯入（下載連結採 `a.setAttribute('href', url)` 通過靜態離線規範）。
- `style.css`：無印風低彩度暖紙色系（`#f5f3ec`／`#fffef9`／深鼠尾草 `#2f5a46`／赤陶省額 `#a8512b`），`tabular-nums` 等寬數字防抖動。
- `locales.js`：18 語系（29 個範本系統鍵 + 99 個產品鍵 = 128 鍵/語系）。
- `sw.js`、`site.js`、`download.js`、`versions.js`：沿用 `webapp-kit` 標準瀏覽器自動查版與主畫面手動更新隔離機制（`sw.js` 已納入 `./engine.js`）。
- `tools/icons.mjs`：純 Node `zlib` 2×2 超取樣繪製層疊折價卡＋`%` 專屬圖示（已產生 `icons/app-180.png`、`app-192.png`、`app-512.png`）。
- 資料保存：僅存本機 `localStorage`（`discount-stack.language`、`discount-stack.state`、`discount-stack.saved`），附一鍵 JSON 匯出／匯入備份與損毀容錯。

## 單檔離線版產生與驗收、授權和素材來源

- 執行 `node tools/prepare-preview.mjs` 產生 `v001` 與 `offline.html`。
- `tools/verify.mjs` 19/19 全數通過（含單檔一致性、完整 MIT LICENSE、GoatCounter 隔離、離線白名單、歷史封存檢核與孤兒控件掃描）。
- 素材皆為原創程式繪製與系統字型，詳見 `docs/RIGHTS.md`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態

- Local `webApps.html`：已透過 `node tools/catalog.mjs --add discount-stack "疊加折扣試算"` 登記於 `webapp-kit/catalog.local`（UTF-8 已確認）；執行 `--refresh` 時本機 `127.0.0.1:4417` 清單服務未啟動，待服務啟動或 GH 發布員統一刷新 `webApps.html`。
- GitHub 公開 `webApps` 目錄：**待 GH 發布員單線建倉、部署 Pages 並投遞 `directory-queue` 後同步**。

## 本機預覽、測試、建置及發布指令

```sh
cd C:\projects\webApp\discount-stack
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

- 發布（由 GH 發布員單線執行，本對話禁止執行）：確認遠端 `peterkuo/discount-stack` 建立並推上 `main`、啟用 GitHub Pages（`main` 根目錄）、驗證線上 `v001` 與 `offline.html` 後投遞 `directory-queue`。

## 已測項目與結果、實機待測項目

- ✅ `node --test tools/verify.mjs`：19 pass / 0 fail / 0 skipped（含 18 語系與 `directory-names.json` 驗證）。
- ✅ `node ../webapp-kit/tools/stability-lint.mjs discount-stack`：0 error(s), 0 warn(s)。
- ✅ `node ../webapp-kit/tools/stability-smoke.mjs discount-stack`：5/5 gates PASS。
- ✅ 純引擎單元測試：6/6 情境（順序差異 1003 vs 988、含稅／未稅、上限封頂、滿額贈不虛扣現金、分享編解碼與異常值防呆）。
- ✅ 無頭 Edge（Playwright）E2E：桌面 `1280×800` 與手機 `390×844` 無水平溢位、手機可見按鈕高度 ≥ 44px、主流程（套用更省順序／存方案比較／最低價標記／稅制切換／新增與復原／說明對話框／重整持久化）、`de` 長字與 `ar` RTL 無爆版、`file://offline.html` 實開互動、0 `console.error` / `pageerror`，並已完成桌機與手機截圖人工檢視（修正 Hero 折行與圖例隱藏 `span` 的微瑕後重驗全過）。
- ⏳ 實機待測：iPhone/iPad Safari 加入主畫面與斷網啟動、Android Chrome 安裝與獨立視窗手動更新（待 GH 發布員上線後實測）。

## 已知限制與下一步

- 目前為 `v001 · Beta` 本機已驗收狀態，**待 GH 發布員單線建倉與 Pages 發布**。
- 日後若要從 `Beta` 轉正（移除 `Beta` 標記），須先通過 [Persona QA](../webapp-kit/docs/PERSONA-QA.md) 5 角色黑盒假人驗貨。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T12:22:01.864Z
- **GitHub 儲存庫**：https://github.com/peterkuo/discount-stack（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/discount-stack/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs discount-stack --sync --queue` 投遞至 `webApps` 待合批收錄。

## Wave 3 底線修繕紀錄（v002）
- 補齊全域 `[hidden] { display: none !important; }`（R105）。
- 修正 `zh-TW`/`zh-CN` `offFmt` 佔位符不一致（基準 `[{pct}]` 對齊，中文折數文案移至 `offFmtZhe` 並由 `app.js` 選用，保留「X 折（−Y%）」顯示）。
- 封存 `v001`（`2db66f0`）至 `history/v001.html`，重建 `offline.html`；`verify.mjs` 19/19 PASS、`stability-lint` 0 error、`stability-smoke` 8/8 gates PASS。
