import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { GrafanaClient } from "./grafana/client.js";
import { findApiSource, listApiSources, semanticSearch } from "./registry.js";
import {
  timeseriesPanel,
  statPanel,
  tablePanel,
  buildDashboard,
  buildCaseDashboard,
} from "./templates/panels.js";

// ── 環境變數驗證 ────────────────────────────────────────────
const GRAFANA_URL   = process.env.GRAFANA_URL   ?? "http://localhost:3000";
const GRAFANA_TOKEN = process.env.GRAFANA_TOKEN ?? "";
const DEFAULT_DS_UID = process.env.INFINITY_DATASOURCE_UID ?? "";

if (!GRAFANA_TOKEN) throw new Error("GRAFANA_TOKEN is required in .env");

const grafana = new GrafanaClient(GRAFANA_URL, GRAFANA_TOKEN);
const server  = new McpServer({ name: "grafana-mcp", version: "1.0.0" });

// ═══════════════════════════════════════════════════════════
// Tool 1 ── list_datasources
// ═══════════════════════════════════════════════════════════
server.tool(
  "list_datasources",
  "列出 Grafana 中所有已設定的 Datasource（名稱、UID、類型）",
  {},
  async () => {
    const sources = await grafana.listDatasources();
    const summary = sources.map((s) => ({
      name: s.name,
      uid:  s.uid,
      type: s.type,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 2 ── create_price_dashboard
// 建立含折線圖 + Stat 面板的加密貨幣 Dashboard
// ═══════════════════════════════════════════════════════════
server.tool(
  "create_price_dashboard",
  "建立單一幣種的價格走勢 Dashboard（折線圖 + 現價/市值/24h漲跌 stat 面板）",
  {
    title:         z.string().describe("Dashboard 標題，例如 Bitcoin Monitor"),
    coin:          z.string().describe("CoinGecko 幣種 ID，例如 bitcoin、ethereum、solana"),
    days:          z.number().min(1).max(365).default(7).describe("折線圖顯示天數"),
    datasourceUid: z.string().default(DEFAULT_DS_UID).describe("Infinity datasource UID"),
  },
  async ({ title, coin, days, datasourceUid }) => {
    const uid = datasourceUid || DEFAULT_DS_UID;

    const panels = [
      // Row 1：三個 stat 面板
      statPanel({ id: 1, title: "現價 (USD)",    datasourceUid: uid, coin, field: "current_price",              gridPos: { x: 0,  y: 0, w: 8, h: 4 } }),
      statPanel({ id: 2, title: "市值 (USD)",    datasourceUid: uid, coin, field: "market_cap",                 gridPos: { x: 8,  y: 0, w: 8, h: 4 } }),
      statPanel({ id: 3, title: "24h 漲跌幅",   datasourceUid: uid, coin, field: "price_change_percentage_24h", gridPos: { x: 16, y: 0, w: 8, h: 4 } }),
      // Row 2：折線圖
      timeseriesPanel({ id: 4, title: `${coin} 價格走勢 (近 ${days} 天)`, datasourceUid: uid, coin, days, gridPos: { x: 0, y: 4, w: 24, h: 9 } }),
    ];

    const dashboard = buildDashboard({ title, panels, tags: ["mcp", "crypto", coin] });
    const result    = await grafana.createDashboard(dashboard);
    const url       = grafana.buildDashboardUrl(result.url);

    return {
      content: [
        {
          type: "text",
          text: `✅ Dashboard 建立成功！\n\n標題：${title}\nUID：${result.uid}\nURL：${url}`,
        },
      ],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 3 ── create_market_overview_dashboard
// 建立多幣種市場總覽 Dashboard（Table）
// ═══════════════════════════════════════════════════════════
server.tool(
  "create_market_overview_dashboard",
  "建立多幣種市場總覽 Dashboard，包含現價/市值/24h漲跌幅表格",
  {
    title:         z.string().default("Crypto Market Overview").describe("Dashboard 標題"),
    coins:         z.array(z.string()).default(["bitcoin", "ethereum", "solana", "binancecoin", "ripple"])
                    .describe("幣種 ID 陣列，例如 ['bitcoin','ethereum','solana']"),
    datasourceUid: z.string().default(DEFAULT_DS_UID).describe("Infinity datasource UID"),
  },
  async ({ title, coins, datasourceUid }) => {
    const uid = datasourceUid || DEFAULT_DS_UID;

    const panels = [
      tablePanel({
        id: 1,
        title: "市場總覽",
        datasourceUid: uid,
        coins,
        gridPos: { x: 0, y: 0, w: 24, h: 10 },
      }),
    ];

    const dashboard = buildDashboard({ title, panels, tags: ["mcp", "crypto", "overview"] });
    const result    = await grafana.createDashboard(dashboard);
    const url       = grafana.buildDashboardUrl(result.url);

    return {
      content: [
        {
          type: "text",
          text: `✅ Dashboard 建立成功！\n\n標題：${title}\n幣種：${coins.join(", ")}\nUID：${result.uid}\nURL：${url}`,
        },
      ],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 4 ── list_dashboards
// ═══════════════════════════════════════════════════════════
server.tool(
  "list_dashboards",
  "列出 Grafana 中現有的 Dashboard（可用關鍵字搜尋）",
  {
    query: z.string().optional().describe("搜尋關鍵字，留空則列出所有"),
  },
  async ({ query }) => {
    const list = await grafana.listDashboards(query);
    const summary = list.map((d: Record<string, unknown>) => ({
      title: d.title,
      uid:   d.uid,
      url:   `${GRAFANA_URL}${d.url}`,
      tags:  d.tags,
    }));
    return {
      content: [{ type: "text", text: JSON.stringify(summary, null, 2) }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 5 ── get_dashboard
// ═══════════════════════════════════════════════════════════
server.tool(
  "get_dashboard",
  "取得指定 Dashboard 的完整 JSON 結構（用於查看或修改）",
  {
    uid: z.string().describe("Dashboard 的 UID"),
  },
  async ({ uid }) => {
    const data = await grafana.getDashboard(uid);
    return {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 6 ── delete_dashboard
// ═══════════════════════════════════════════════════════════
server.tool(
  "delete_dashboard",
  "刪除指定的 Dashboard",
  {
    uid: z.string().describe("要刪除的 Dashboard UID"),
  },
  async ({ uid }) => {
    await grafana.deleteDashboard(uid);
    return {
      content: [{ type: "text", text: `✅ Dashboard (uid: ${uid}) 已刪除` }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 7 ── create_case_dashboard
// 為任意 Case List JSON API 建立通用固定模板 Dashboard
// ═══════════════════════════════════════════════════════════
server.tool(
  "create_case_dashboard",
  "為任意 Case List JSON API 建立 Dashboard（含統計 Stat、列表 Table、Owner/步驟 Bar 分佈），適用於不同欄位名稱的 API",
  {
    title:          z.string().describe("Dashboard 標題，例如 '專案追蹤 Dashboard'"),
    url:            z.string().url().describe("API 網址，需回傳 JSON 陣列，例如 https://your-api.com/cases"),
    rootSelector:   z.string().default("").describe("JSON 中陣列的路徑：頂層陣列填 ''，巢狀則填路徑如 'data' 或 'result.cases'"),
    fieldId:        z.string().describe("Case ID 欄位名稱，例如 'case_id' 或 'id'"),
    fieldOwner:     z.string().describe("負責人欄位名稱，例如 'owner' 或 'assignee'"),
    fieldStep:      z.string().describe("流程步驟欄位名稱，例如 'current_step' 或 'stage'"),
    fieldStatus:    z.string().describe("狀態欄位名稱，例如 'status' 或 'state'"),
    fieldCreatedAt: z.string().describe("建立時間欄位名稱，例如 'created_at' 或 'openDate'"),
    extraFields:    z.array(z.object({
                      selector: z.string(),
                      text:     z.string(),
                      type:     z.enum(["string", "number", "timestamp"]).default("string"),
                    })).default([]).describe("額外要顯示在 Table 的欄位，例如 [{selector:'priority', text:'優先度', type:'string'}]"),
    datasourceUid:  z.string().default(DEFAULT_DS_UID).describe("Infinity datasource UID"),
  },
  async ({ title, url, rootSelector, fieldId, fieldOwner, fieldStep, fieldStatus, fieldCreatedAt, extraFields, datasourceUid }) => {
    const uid = datasourceUid || DEFAULT_DS_UID;

    const dashboard = buildCaseDashboard({
      title, url, rootSelector,
      datasourceUid: uid,
      fields: {
        id:        fieldId,
        owner:     fieldOwner,
        step:      fieldStep,
        status:    fieldStatus,
        createdAt: fieldCreatedAt,
        extra:     extraFields,
      },
    });

    const result = await grafana.createDashboard(dashboard);
    const link   = grafana.buildDashboardUrl(result.url);

    return {
      content: [{
        type: "text",
        text: `✅ Case Dashboard 建立成功！\n\n標題：${title}\nUID：${result.uid}\nURL：${link}`,
      }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 8 ── list_api_sources
// 列出所有已登記的 API 來源
// ═══════════════════════════════════════════════════════════
server.tool(
  "list_api_sources",
  "列出 API Registry 中所有已登記的資料來源名稱與說明",
  {},
  async () => {
    const list = listApiSources();
    const text = list.map((s) => `• ${s.name}：${s.description}`).join("\n");
    return {
      content: [{ type: "text", text: `已登記的資料來源：\n\n${text}` }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 9 ── create_dashboard_from_intent
// 自然語言意圖 → 多來源組合 Dashboard
// ═══════════════════════════════════════════════════════════
server.tool(
  "create_dashboard_from_intent",
  "根據使用者意圖，從 API Registry 取得資料來源，組合多個 Panel 建立 Dashboard。支援 stat / table / piechart / barchart。",
  {
    title: z.string().describe("Dashboard 標題"),
    panels: z.array(z.object({
      panelTitle:  z.string().describe("Panel 標題"),
      type:        z.enum(["stat", "table", "piechart", "barchart"]).describe("Panel 類型"),
      sourceName:  z.string().describe("API Registry 中的來源名稱，例如 '系統A'"),
      filterToday: z.boolean().default(false).describe("是否只顯示今日資料（依 createdAt 欄位篩選）"),
      countOnly:   z.boolean().default(false).describe("stat 類型：只顯示總筆數"),
      groupByField: z.string().optional().describe("piechart / barchart：要 group by 的欄位名稱，例如 'step' 或 'owner'"),
    })).describe("要產生的 Panel 清單，依照顯示順序排列"),
    datasourceUid: z.string().default(DEFAULT_DS_UID),
  },
  async ({ title, panels, datasourceUid }) => {
    const uid = datasourceUid || DEFAULT_DS_UID;
    const builtPanels: Record<string, unknown>[] = [];
    const errors: string[] = [];
    let y = 0;
    let idCounter = 1;

    for (const p of panels) {
      const src = findApiSource(p.sourceName);
      if (!src) {
        errors.push(`找不到來源「${p.sourceName}」，請確認 API Registry 中的名稱`);
        continue;
      }

      const baseTarget = {
        refId: "A",
        type: "json",
        source: "url",
        url: src.url,
        url_options: { method: "GET", data: "" },
        root_selector: src.rootSelector,
        datasource: { type: "yesoreyeram-infinity-datasource", uid },
      };

      // 今日篩選（若有 createdAt 欄位）
      const filters: { field: string; operator: string; value: string }[] = [];
      if (p.filterToday && src.fields.createdAt) {
        const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
        filters.push({ field: src.fields.createdAt, operator: "contains", value: today });
      }

      if (p.type === "stat") {
        builtPanels.push({
          id: idCounter++,
          title: p.panelTitle,
          type: "stat",
          gridPos: { x: 0, y, w: 8, h: 4 },
          datasource: { type: "yesoreyeram-infinity-datasource", uid },
          fieldConfig: { defaults: { color: { mode: "thresholds" }, thresholds: { mode: "absolute", steps: [{ color: "blue", value: null }] } } },
          options: { reduceOptions: { calcs: ["count"] }, colorMode: "background" },
          targets: [{
            ...baseTarget,
            format: "table",
            columns: [{ selector: src.fields.id, text: "id", type: "string" }],
            filters,
          }],
        });
        y += 4;

      } else if (p.type === "table") {
        const columns = [
          { selector: src.fields.id,        text: "ID",     type: "string" },
          { selector: src.fields.owner,     text: "Owner",  type: "string" },
          { selector: src.fields.step,      text: "步驟",   type: "string" },
          { selector: src.fields.status,    text: "狀態",   type: "string" },
          ...(src.fields.createdAt ? [{ selector: src.fields.createdAt, text: "建立時間", type: "timestamp" }] : []),
          ...(src.fields.extra?.map((e) => ({ selector: e.selector, text: e.text, type: e.type ?? "string" })) ?? []),
        ];
        builtPanels.push({
          id: idCounter++,
          title: p.panelTitle,
          type: "table",
          gridPos: { x: 0, y, w: 24, h: 10 },
          datasource: { type: "yesoreyeram-infinity-datasource", uid },
          fieldConfig: { defaults: {}, overrides: [] },
          options: { sortBy: [{ displayName: "建立時間", desc: true }] },
          targets: [{ ...baseTarget, format: "table", columns, filters }],
        });
        y += 10;

      } else if (p.type === "piechart" || p.type === "barchart") {
        const groupField = p.groupByField === "step"   ? src.fields.step
                         : p.groupByField === "owner"  ? src.fields.owner
                         : p.groupByField === "status" ? src.fields.status
                         : src.fields.step; // 預設 group by 步驟

        builtPanels.push({
          id: idCounter++,
          title: p.panelTitle,
          type: p.type,
          gridPos: { x: 0, y, w: 12, h: 8 },
          datasource: { type: "yesoreyeram-infinity-datasource", uid },
          fieldConfig: { defaults: { color: { mode: "palette-classic" } } },
          options: p.type === "piechart"
            ? { pieType: "pie", legend: { displayMode: "list", placement: "right" } }
            : { xField: "分組", barWidth: 0.6 },
          targets: [{
            ...baseTarget,
            format: "table",
            columns: [{ selector: groupField, text: "分組", type: "string" }],
            filters,
          }],
        });
        y += 8;
      }
    }

    if (builtPanels.length === 0) {
      return {
        content: [{ type: "text", text: `❌ 無法建立 Dashboard：\n${errors.join("\n")}` }],
      };
    }

    const dashboard = {
      title,
      tags: ["mcp", "intent"],
      timezone: "browser",
      refresh: "5m",
      schemaVersion: 39,
      panels: builtPanels,
      time: { from: "now-1d", to: "now" },
    };

    const result = await grafana.createDashboard(dashboard);
    const link   = grafana.buildDashboardUrl(result.url);

    const warn = errors.length > 0 ? `\n\n⚠️ 部分來源略過：\n${errors.join("\n")}` : "";
    return {
      content: [{
        type: "text",
        text: `✅ Dashboard 建立成功！\n\n標題：${title}\nURL：${link}${warn}`,
      }],
    };
  }
);

// ═══════════════════════════════════════════════════════════
// Tool 10 ── analyze_intent
// 解析使用者自然語言，回傳建議的來源與 Panel 組合
// 這是 create_dashboard_from_intent 的前置步驟
// ═══════════════════════════════════════════════════════════
server.tool(
  "analyze_intent",
  `解析使用者的自然語言需求，找出對應的 API 來源，並建議 Panel 組合。
   請在呼叫 create_dashboard_from_intent 之前先呼叫此工具，確認解析結果後再建立 Dashboard。`,
  {
    userInput: z.string().describe("使用者的原始需求，例如 '我想看昨天部門申請的單據進度'"),
  },
  async ({ userInput }) => {
    const matches = semanticSearch(userInput);

    if (matches.length === 0) {
      const all = listApiSources();
      const hint = all.map((s) => `• ${s.name}：${s.keywords.join("、")}`).join("\n");
      return {
        content: [{
          type: "text",
          text: `找不到對應的資料來源。\n\n目前已登記的系統與關鍵字：\n${hint}\n\n請確認說法或請 AP Owner 將系統登記至 Registry。`,
        }],
      };
    }

    // 推測 Panel 類型（根據關鍵字）
    const input = userInput.toLowerCase();
    const suggestedPanels: string[] = [];

    const hasPie   = /進度|分佈|比例|組成|圓餅|pie/.test(input);
    const hasTable = /明細|細項|列表|清單|table/.test(input);
    const hasStat  = /幾筆|數量|多少|總共|單量|stat/.test(input);
    const hasBar   = /比較|排名|bar/.test(input);
    const hasTime  = /趨勢|走勢|變化|折線/.test(input);

    if (hasPie)   suggestedPanels.push("piechart（進度/分佈）");
    if (hasTable) suggestedPanels.push("table（明細列表）");
    if (hasStat)  suggestedPanels.push("stat（數量統計）");
    if (hasBar)   suggestedPanels.push("barchart（比較）");
    if (hasTime)  suggestedPanels.push("timeseries（趨勢）");

    // 預設：若什麼都沒說，給 stat + table + piechart
    if (suggestedPanels.length === 0) {
      suggestedPanels.push("stat（總數）", "table（明細）", "piechart（步驟分佈）");
    }

    // 推測時間篩選
    const filterToday     = /今天|今日|當日/.test(input);
    const filterYesterday = /昨天|昨日/.test(input);
    const timeHint = filterYesterday ? "昨天" : filterToday ? "今天" : "不篩選（顯示全部）";

    const matchSummary = matches
      .slice(0, 3)
      .map((m) => `• ${m.name}（${m.source.description}）命中分數：${m.score}`)
      .join("\n");

    return {
      content: [{
        type: "text",
        text: [
          `📋 意圖解析結果`,
          ``,
          `使用者說：「${userInput}」`,
          ``,
          `🗂 對應資料來源（依相關度排序）：`,
          matchSummary,
          ``,
          `📊 建議 Panel 組合：`,
          suggestedPanels.map((p) => `• ${p}`).join("\n"),
          ``,
          `📅 時間篩選：${timeHint}`,
          ``,
          `請確認以上解析是否正確，確認後我將呼叫 create_dashboard_from_intent 建立 Dashboard。`,
        ].join("\n"),
      }],
    };
  }
);

// ── 啟動 MCP Server ─────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
