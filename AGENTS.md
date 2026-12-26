# discount-stack 專案規則

此為獨立的 GitHub Pages Web App。先讀全域指示指定的共用庫，或相鄰的 ../webapp-kit/AGENTS.md 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes discount-stack`，核對收件匣和適用範圍。無可靠基準時重讀完整原文。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。保留既有修改。討論定案、出現隱性技術取捨、解坑或換題時依共用庫 `docs/KNOWLEDGE.md` 自動記錄重點並定期壓縮；使用者說「`收尾`」時依共用庫標準收尾 SOP 一次完成交接、知識更新、未提交盤點、釋鎖與共通規範建議。
- 只有本產品負責窗口可依授權改本產品。直接討論、指定文件化、疑慮、取捨與回顧依共用庫的私人工作紀錄規範辦理。跨案問題回報，不代改其他 App。
- App 交付內容修改後先核對 `origin/main`，第一次預覽前執行 `node tools/prepare-preview.mjs` 編下一版並建置單檔，再跑 `node --test tools/verify.mjs`，確認離線檔與來源同步。用 `node tools/preview.mjs` 預覽。
- 明確同意 Git 與 GH 後才依共用流程存檔並發布。新 App 首發採「GH 單線發布解耦」：本對話完成驗收與本機提交後，統一交由常駐窗口「GH 發布員」單線建倉、推送、啟用 Pages 與投遞 `directory-queue`。

## 新舊 App 交付重點

- 版號用小寫 `v` 加至少三位十進位整數，不足補零（`version.js` 維持 `const RELEASE = 'v001';`，試作期頁首低調顯示 `v001 · Beta`）。
- 從瀏覽器及公開清單開啟工具自動查版，從工具自己的主畫面或獨立安裝圖示啟動則只在問號按「檢查更新並安裝」才更新。快取隔離，失敗保留原版，下載 HTML 固定版本。
- 保留「？」歷史版本。首版 `history/index.json` 為 `[]`。
- 公開收錄前已填妥 `tools/directory-names.json` 的 18 語系當地名稱。

## 本專案特有需求

- **分類（`languages.md`）**：**(C) 可泛化工具**（通用購物折扣數學，無硬法規地區限制，公開清單**不加** `data-region`）。
- **核心定位**：Top 100 #035 財務投資與消費理財 — **疊加折扣與滿額折算 Discount Stacker**。解決一般單一折數計算機算不出「滿千折百再打折」、折扣順序差異、滿額贈價值與含／未稅切換的痛點。
- **核心模組**：純計算引擎抽離於 `engine.js`（零 DOM 與網路依賴），支援 `% off`（含中文「折」換算與上限／低消）、滿額折（含累折與上限）、固定折價券、滿額贈（預設不扣現金實付，可勾選計入等效折數）、門檻基準切換（折後當前金額／原始標價）、最佳順序自動試算、湊單門檻雷達、方案並排比較清單與 JSON 匯出／匯入備份。
- **離線與儲存隔離**：`exportJson` 建立下載連結使用 `a.setAttribute('href', url)`，以符合 `verify.mjs` 與 `history.mjs` 對 `offline.html` 靜態安全掃描之規範。
- **正式版目標**：待 `Beta` 轉正前須通過 [5 角色黑盒假人驗貨（Persona QA）](../webapp-kit/docs/PERSONA-QA.md)。
