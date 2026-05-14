// ─────────────────────────────────────────────────────────
// API Registry — 10 個金融／加密貨幣公開 API
// 來源：CoinGecko、CoinCap、Frankfurter（全部免費、無需 API Key）
// ─────────────────────────────────────────────────────────

export interface ApiSource {
  url:          string;
  rootSelector: string;
  description:  string;
  semantic: {
    keywords:   string[];
    ownerHint:  string;
    stepHint:   string;
    statusHint: string;
  };
  fields: {
    id:        string;
    owner:     string;
    step:      string;
    status:    string;
    createdAt: string | null;
    extra?:    { selector: string; text: string; type?: "string" | "number" | "timestamp" }[];
  };
  statusValues: {
    done:    string;
    active?: string;
  };
}

export const API_REGISTRY: Record<string, ApiSource> = {

  // ── 1. CoinGecko：前 50 大幣種市場總覽 ──────────────────
  "加密貨幣市場": {
    url:          "https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1",
    rootSelector: "",
    description:  "CoinGecko 前 50 大加密貨幣即時市場數據，含現價、市值、24h漲跌",
    semantic: {
      keywords:   ["加密貨幣", "幣種", "市場", "crypto", "市值排行", "市場總覽"],
      ownerHint:  "幣種名稱",
      stepHint:   "幣種代碼（symbol）",
      statusHint: "24h 價格變動方向",
    },
    fields: {
      id:        "id",
      owner:     "name",
      step:      "symbol",
      status:    "price_change_percentage_24h",
      createdAt: null,
      extra: [
        { selector: "current_price",               text: "現價 (USD)",    type: "number" },
        { selector: "market_cap",                  text: "市值",          type: "number" },
        { selector: "total_volume",                text: "24h 成交量",    type: "number" },
        { selector: "circulating_supply",          text: "流通供應量",    type: "number" },
        { selector: "ath",                         text: "歷史高點",      type: "number" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 2. CoinGecko：熱門趨勢幣種 ──────────────────────────
  "熱門趨勢": {
    url:          "https://api.coingecko.com/api/v3/search/trending",
    rootSelector: "coins",
    description:  "CoinGecko 目前最熱門的趨勢加密貨幣排行（每 10 分鐘更新）",
    semantic: {
      keywords:   ["趨勢", "熱門", "trending", "熱搜", "討論度"],
      ownerHint:  "幣種名稱",
      stepHint:   "市值排名",
      statusHint: "24h 價格變動",
    },
    fields: {
      id:        "item.id",
      owner:     "item.name",
      step:      "item.market_cap_rank",
      status:    "item.data.price_change_percentage_24h.usd",
      createdAt: null,
      extra: [
        { selector: "item.symbol",           text: "代碼",      type: "string" },
        { selector: "item.score",            text: "熱門分數",  type: "number" },
        { selector: "item.data.price",       text: "現價",      type: "string" },
        { selector: "item.data.market_cap",  text: "市值",      type: "string" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 3. CoinGecko：交易所排行 ──────────────────────────────
  "加密貨幣交易所": {
    url:          "https://api.coingecko.com/api/v3/exchanges?per_page=30",
    rootSelector: "",
    description:  "CoinGecko 前 30 大加密貨幣交易所排行，含信任分數與交易量",
    semantic: {
      keywords:   ["交易所", "exchange", "binance", "幣安", "coinbase", "交易平台"],
      ownerHint:  "交易所名稱",
      stepHint:   "國家",
      statusHint: "信任分數（trust_score）",
    },
    fields: {
      id:        "id",
      owner:     "name",
      step:      "country",
      status:    "trust_score",
      createdAt: null,
      extra: [
        { selector: "trade_volume_24h_btc",        text: "24h 交易量 (BTC)", type: "number" },
        { selector: "trust_score_rank",            text: "信任排名",         type: "number" },
        { selector: "has_trading_incentive",       text: "有交易激勵",       type: "string" },
        { selector: "year_established",            text: "成立年份",         type: "number" },
      ],
    },
    statusValues: { done: "10", active: "7" },
  },

  // ── 4. CoinGecko：幣種分類市場 ──────────────────────────
  "幣種分類": {
    url:          "https://api.coingecko.com/api/v3/coins/categories",
    rootSelector: "",
    description:  "CoinGecko 各幣種分類（DeFi、NFT、Layer1 等）市值與漲跌幅",
    semantic: {
      keywords:   ["分類", "category", "DeFi", "NFT", "Layer1", "Layer2", "生態系"],
      ownerHint:  "分類名稱",
      stepHint:   "分類 ID",
      statusHint: "24h 市值變動百分比",
    },
    fields: {
      id:        "id",
      owner:     "name",
      step:      "id",
      status:    "market_cap_change_24h",
      createdAt: "updated_at",
      extra: [
        { selector: "market_cap",              text: "總市值",        type: "number" },
        { selector: "volume_24h",              text: "24h 交易量",    type: "number" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 5. CoinGecko：Bitcoin 交易對（Tickers）───────────────
  "Bitcoin交易對": {
    url:          "https://api.coingecko.com/api/v3/coins/bitcoin/tickers?page=1",
    rootSelector: "tickers",
    description:  "Bitcoin 在各交易所的即時交易對，含成交價與成交量",
    semantic: {
      keywords:   ["BTC", "bitcoin", "比特幣", "交易對", "ticker", "盤口"],
      ownerHint:  "交易所名稱",
      stepHint:   "交易對（target）",
      statusHint: "是否異常（is_anomaly）",
    },
    fields: {
      id:        "market.identifier",
      owner:     "market.name",
      step:      "target",
      status:    "is_anomaly",
      createdAt: "last_traded_at",
      extra: [
        { selector: "last",           text: "最新成交價", type: "number" },
        { selector: "volume",         text: "成交量",     type: "number" },
        { selector: "bid_ask_spread_percentage", text: "買賣價差 %", type: "number" },
        { selector: "base",           text: "基礎幣",     type: "string" },
      ],
    },
    statusValues: { done: "false", active: "false" },
  },

  // ── 6. CoinCap：加密資產列表 ──────────────────────────────
  "CoinCap資產": {
    url:          "https://api.coincap.io/v2/assets?limit=50",
    rootSelector: "data",
    description:  "CoinCap 前 50 大加密貨幣資產，含供應量與市場數據",
    semantic: {
      keywords:   ["資產", "asset", "coin", "幣", "供應量", "coinCap"],
      ownerHint:  "資產名稱",
      stepHint:   "代碼（symbol）",
      statusHint: "24h 漲跌幅",
    },
    fields: {
      id:        "id",
      owner:     "name",
      step:      "symbol",
      status:    "changePercent24Hr",
      createdAt: null,
      extra: [
        { selector: "priceUsd",             text: "現價 (USD)",   type: "number" },
        { selector: "marketCapUsd",         text: "市值",         type: "number" },
        { selector: "volumeUsd24Hr",        text: "24h 交易量",   type: "number" },
        { selector: "supply",               text: "流通供應量",   type: "number" },
        { selector: "maxSupply",            text: "最大供應量",   type: "number" },
        { selector: "rank",                 text: "市值排名",     type: "number" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 7. CoinCap：法幣與加密貨幣匯率 ──────────────────────
  "匯率總覽": {
    url:          "https://api.coincap.io/v2/rates",
    rootSelector: "data",
    description:  "CoinCap 各幣種對 USD 的即時匯率，含法幣與加密貨幣",
    semantic: {
      keywords:   ["匯率", "rate", "換算", "法幣", "fiat", "USD", "兌換"],
      ownerHint:  "幣種名稱",
      stepHint:   "代碼（symbol）",
      statusHint: "類型（crypto / fiat）",
    },
    fields: {
      id:        "id",
      owner:     "currencySymbol",
      step:      "type",
      status:    "type",
      createdAt: null,
      extra: [
        { selector: "rateUsd",   text: "USD 匯率",  type: "number" },
        { selector: "symbol",    text: "代碼",      type: "string" },
      ],
    },
    statusValues: { done: "fiat", active: "crypto" },
  },

  // ── 8. CoinCap：交易所列表 ────────────────────────────────
  "CoinCap交易所": {
    url:          "https://api.coincap.io/v2/exchanges?limit=30",
    rootSelector: "data",
    description:  "CoinCap 前 30 大加密貨幣交易所，含交易量與交易對數量",
    semantic: {
      keywords:   ["交易所", "coinCap交易所", "現貨交易所", "交易量排行"],
      ownerHint:  "交易所名稱",
      stepHint:   "交易所 ID",
      statusHint: "交易百分比（percentTotalVolume）",
    },
    fields: {
      id:        "exchangeId",
      owner:     "name",
      step:      "exchangeId",
      status:    "percentTotalVolume",
      createdAt: "updated",
      extra: [
        { selector: "volumeUsd",              text: "24h 交易量 (USD)", type: "number" },
        { selector: "tradingPairs",           text: "交易對數量",       type: "number" },
        { selector: "socket",                 text: "支援 WebSocket",   type: "string" },
        { selector: "rank",                   text: "排名",             type: "number" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 9. CoinCap：交易市場（Market Pairs）────────────────
  "市場交易對": {
    url:          "https://api.coincap.io/v2/markets?limit=50",
    rootSelector: "data",
    description:  "CoinCap 各交易所的市場交易對明細，含成交量與價格",
    semantic: {
      keywords:   ["市場", "market", "交易對", "pair", "現貨", "成交"],
      ownerHint:  "交易所名稱",
      stepHint:   "交易對",
      statusHint: "價差百分比（priceUsd）",
    },
    fields: {
      id:        "exchangeId",
      owner:     "exchangeId",
      step:      "baseSymbol",
      status:    "quoteSymbol",
      createdAt: "updated",
      extra: [
        { selector: "priceUsd",         text: "USD 價格",     type: "number" },
        { selector: "volumeUsd24Hr",    text: "24h 交易量",   type: "number" },
        { selector: "percentExchangeVolume", text: "交易所佔比 %", type: "number" },
        { selector: "tradesCount24Hr",  text: "24h 交易筆數", type: "number" },
        { selector: "baseId",           text: "基礎幣 ID",    type: "string" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

  // ── 10. Frankfurter：歐洲央行外匯匯率 ──────────────────
  "外匯匯率": {
    url:          "https://api.frankfurter.app/latest?from=USD",
    rootSelector: "",
    description:  "Frankfurter（歐洲央行）美元對各法幣即時匯率，每日更新",
    semantic: {
      keywords:   ["外匯", "forex", "法幣匯率", "歐元", "日圓", "EUR", "JPY", "GBP", "匯率", "央行"],
      ownerHint:  "基準幣別",
      stepHint:   "目標幣別代碼",
      statusHint: "匯率數值",
    },
    fields: {
      id:        "base",
      owner:     "base",
      step:      "date",
      status:    "amount",
      createdAt: "date",
      extra: [
        { selector: "rates", text: "各幣匯率 (JSON)", type: "string" },
      ],
    },
    statusValues: { done: "0", active: "0" },
  },

};

// ── Helpers ────────────────────────────────────────────────

export function findApiSource(name: string): ApiSource | null {
  const normalized = name.replace(/\s/g, "").toLowerCase();
  const key = Object.keys(API_REGISTRY).find(
    (k) => k.replace(/\s/g, "").toLowerCase() === normalized
  );
  return key ? API_REGISTRY[key] : null;
}

export function semanticSearch(
  userInput: string
): { name: string; source: ApiSource; score: number }[] {
  const input = userInput.toLowerCase();
  const results: { name: string; source: ApiSource; score: number }[] = [];

  for (const [name, source] of Object.entries(API_REGISTRY)) {
    let score = 0;
    if (input.includes(name.toLowerCase())) score += 10;
    for (const kw of source.semantic.keywords) {
      if (input.includes(kw.toLowerCase())) score += 3;
    }
    if (input.includes(source.description.toLowerCase())) score += 1;
    if (score > 0) results.push({ name, source, score });
  }

  return results.sort((a, b) => b.score - a.score);
}

export function listApiSources(): { name: string; description: string; keywords: string[] }[] {
  return Object.entries(API_REGISTRY).map(([name, src]) => ({
    name,
    description: src.description,
    keywords:    src.semantic.keywords,
  }));
}
