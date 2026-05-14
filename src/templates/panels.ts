// ─────────────────────────────────────────────
// Panel builders for Infinity datasource (v11)
// ─────────────────────────────────────────────

export interface GridPos {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface InfinityColumn {
  selector: string;
  text: string;
  type: "string" | "number" | "timestamp" | "timestamp_epoch" | "timestamp_epoch_s";
}

// ── 基礎 Infinity query target ──────────────────────────────
function infinityTarget(opts: {
  url: string;
  rootSelector: string;
  columns: InfinityColumn[];
  datasourceUid: string;
}) {
  return {
    refId: "A",
    type: "json",
    source: "url",
    format: "timeseries",
    url: opts.url,
    url_options: { method: "GET", data: "" },
    root_selector: opts.rootSelector,
    columns: opts.columns,
    filters: [],
    datasource: {
      type: "yesoreyeram-infinity-datasource",
      uid: opts.datasourceUid,
    },
  };
}

// ── 時間序列折線圖（CoinGecko market_chart） ────────────────
export function timeseriesPanel(opts: {
  id: number;
  title: string;
  datasourceUid: string;
  coin: string;
  days: number;
  gridPos?: GridPos;
}) {
  const url = `https://api.coingecko.com/api/v3/coins/${opts.coin}/market_chart?vs_currency=usd&days=${opts.days}`;
  return {
    id: opts.id,
    title: opts.title,
    type: "timeseries",
    gridPos: opts.gridPos ?? { x: 0, y: 0, w: 24, h: 8 },
    datasource: { type: "yesoreyeram-infinity-datasource", uid: opts.datasourceUid },
    fieldConfig: {
      defaults: {
        unit: "currencyUSD",
        color: { mode: "palette-classic" },
        custom: { lineWidth: 2, fillOpacity: 10 },
      },
    },
    options: {
      tooltip: { mode: "multi" },
      legend: { displayMode: "list", placement: "bottom" },
    },
    targets: [
      infinityTarget({
        url,
        rootSelector: "prices",
        columns: [
          { selector: "0", text: "time", type: "timestamp_epoch_s" },
          { selector: "1", text: `${opts.coin} (USD)`, type: "number" },
        ],
        datasourceUid: opts.datasourceUid,
      }),
    ],
  };
}

// ── 單一數值 Stat 面板（目前市值/現價） ────────────────────
export function statPanel(opts: {
  id: number;
  title: string;
  datasourceUid: string;
  coin: string;
  field: "current_price" | "market_cap" | "price_change_percentage_24h";
  gridPos?: GridPos;
}) {
  const unitMap = {
    current_price: "currencyUSD",
    market_cap: "currencyUSD",
    price_change_percentage_24h: "percent",
  };
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${opts.coin}`;
  return {
    id: opts.id,
    title: opts.title,
    type: "stat",
    gridPos: opts.gridPos ?? { x: 0, y: 0, w: 6, h: 4 },
    datasource: { type: "yesoreyeram-infinity-datasource", uid: opts.datasourceUid },
    fieldConfig: {
      defaults: {
        unit: unitMap[opts.field],
        color: { mode: "thresholds" },
        thresholds: {
          mode: "absolute",
          steps: [
            { color: "green", value: null },
            { color: "red", value: -5 },
          ],
        },
      },
    },
    options: { reduceOptions: { calcs: ["lastNotNull"] }, orientation: "auto", colorMode: "background" },
    targets: [
      {
        ...infinityTarget({
          url,
          rootSelector: "",
          columns: [{ selector: opts.field, text: opts.field, type: "number" }],
          datasourceUid: opts.datasourceUid,
        }),
        format: "table",
      },
    ],
  };
}

// ── Table 面板（多幣種市場概覽） ─────────────────────────────
export function tablePanel(opts: {
  id: number;
  title: string;
  datasourceUid: string;
  coins: string[];  // e.g. ["bitcoin","ethereum","solana"]
  gridPos?: GridPos;
}) {
  const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${opts.coins.join(",")}`;
  return {
    id: opts.id,
    title: opts.title,
    type: "table",
    gridPos: opts.gridPos ?? { x: 0, y: 0, w: 24, h: 8 },
    datasource: { type: "yesoreyeram-infinity-datasource", uid: opts.datasourceUid },
    fieldConfig: {
      defaults: { color: { mode: "thresholds" } },
      overrides: [
        { matcher: { id: "byName", options: "current_price" }, properties: [{ id: "unit", value: "currencyUSD" }] },
        { matcher: { id: "byName", options: "market_cap" },    properties: [{ id: "unit", value: "currencyUSD" }] },
        { matcher: { id: "byName", options: "change_24h" },    properties: [{ id: "unit", value: "percent" }] },
      ],
    },
    options: { sortBy: [{ displayName: "market_cap", desc: true }] },
    targets: [
      {
        ...infinityTarget({
          url,
          rootSelector: "",
          columns: [
            { selector: "name",                          text: "name",          type: "string" },
            { selector: "symbol",                        text: "symbol",        type: "string" },
            { selector: "current_price",                 text: "current_price", type: "number" },
            { selector: "market_cap",                    text: "market_cap",    type: "number" },
            { selector: "price_change_percentage_24h",   text: "change_24h",    type: "number" },
            { selector: "total_volume",                  text: "volume_24h",    type: "number" },
          ],
          datasourceUid: opts.datasourceUid,
        }),
        format: "table",
      },
    ],
  };
}

// ── Case List 通用模板 ────────────────────────────────────
export interface CaseFieldMap {
  id:        string;   // e.g. "case_id"
  owner:     string;   // e.g. "owner"
  step:      string;   // e.g. "current_step"
  status:    string;   // e.g. "status"
  createdAt: string;   // e.g. "created_at"
  // 其餘欄位動態帶入
  extra?: { selector: string; text: string; type: InfinityColumn["type"] }[];
}

export function buildCaseDashboard(opts: {
  title:         string;
  datasourceUid: string;
  url:           string;
  rootSelector:  string;
  fields:        CaseFieldMap;
}) {
  const { title, datasourceUid, url, rootSelector, fields } = opts;

  // 共用 target 工廠
  const makeTarget = (
    columns: InfinityColumn[],
    format: "table" | "timeseries" = "table",
    filters: { field: string; operator: string; value: string }[] = []
  ) => ({
    refId: "A",
    type: "json",
    source: "url",
    format,
    url,
    url_options: { method: "GET", data: "" },
    root_selector: rootSelector,
    columns,
    filters,
    datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
  });

  const idCol: InfinityColumn   = { selector: fields.id,        text: "Case ID",  type: "string" };
  const statusCol: InfinityColumn = { selector: fields.status,  text: "狀態",     type: "string" };

  const panels: Record<string, unknown>[] = [
    // ── Row 1：三個 Stat ──────────────────────────────────
    {
      id: 1, title: "Total Cases", type: "stat",
      gridPos: { x: 0, y: 0, w: 8, h: 4 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: { color: { mode: "thresholds" }, thresholds: { mode: "absolute", steps: [{ color: "blue", value: null }] } } },
      options: { reduceOptions: { calcs: ["count"] }, colorMode: "background" },
      targets: [makeTarget([idCol])],
    },
    {
      id: 2, title: "進行中", type: "stat",
      gridPos: { x: 8, y: 0, w: 8, h: 4 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: { color: { mode: "thresholds" }, thresholds: { mode: "absolute", steps: [{ color: "orange", value: null }] } } },
      options: { reduceOptions: { calcs: ["count"] }, colorMode: "background" },
      targets: [makeTarget([statusCol], "table", [{ field: fields.status, operator: "!=", value: "done" }])],
    },
    {
      id: 3, title: "已完成", type: "stat",
      gridPos: { x: 16, y: 0, w: 8, h: 4 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: { color: { mode: "thresholds" }, thresholds: { mode: "absolute", steps: [{ color: "green", value: null }] } } },
      options: { reduceOptions: { calcs: ["count"] }, colorMode: "background" },
      targets: [makeTarget([statusCol], "table", [{ field: fields.status, operator: "==", value: "done" }])],
    },

    // ── Row 2：Case 列表 Table ─────────────────────────────
    {
      id: 4, title: "Case 列表", type: "table",
      gridPos: { x: 0, y: 4, w: 24, h: 10 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: {}, overrides: [] },
      options: { sortBy: [{ displayName: "建立時間", desc: true }] },
      targets: [makeTarget([
        { selector: fields.id,        text: "Case ID",  type: "string" },
        { selector: fields.owner,     text: "Owner",    type: "string" },
        { selector: fields.step,      text: "步驟",     type: "string" },
        { selector: fields.status,    text: "狀態",     type: "string" },
        { selector: fields.createdAt, text: "建立時間", type: "timestamp" },
        ...(fields.extra ?? []),
      ])],
    },

    // ── Row 3：Owner 分佈 Bar ──────────────────────────────
    {
      id: 5, title: "各 Owner 案件數", type: "barchart",
      gridPos: { x: 0, y: 14, w: 12, h: 8 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: { color: { mode: "palette-classic" } } },
      options: { xField: "Owner", barWidth: 0.6, stacking: "none" },
      targets: [makeTarget([{ selector: fields.owner, text: "Owner", type: "string" }])],
    },

    // ── Row 3：步驟分佈 Bar ────────────────────────────────
    {
      id: 6, title: "各步驟分佈", type: "barchart",
      gridPos: { x: 12, y: 14, w: 12, h: 8 },
      datasource: { type: "yesoreyeram-infinity-datasource", uid: datasourceUid },
      fieldConfig: { defaults: { color: { mode: "palette-classic" } } },
      options: { xField: "步驟", barWidth: 0.6 },
      targets: [makeTarget([{ selector: fields.step, text: "步驟", type: "string" }])],
    },
  ];

  return buildDashboard({ title, panels, tags: ["mcp", "case-list"] });
}

// ── Dashboard 骨架 ─────────────────────────────────────────
export function buildDashboard(opts: {
  title: string;
  panels: Record<string, unknown>[];
  tags?: string[];
  refreshInterval?: string;
}) {
  return {
    title: opts.title,
    tags: opts.tags ?? ["mcp", "coingecko"],
    timezone: "browser",
    refresh: opts.refreshInterval ?? "5m",
    schemaVersion: 39,
    panels: opts.panels,
    time: { from: "now-7d", to: "now" },
    timepicker: {},
  };
}
