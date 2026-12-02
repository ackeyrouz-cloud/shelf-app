// Every Anthropic call goes through here: one SDK client, the model and
// effort for each route, an identical-input cache, and per-call cost logging.

const crypto = require('node:crypto');
const Anthropic = require('@anthropic-ai/sdk').default;

// Per route. The defaults are what production runs today (Claude Sonnet 5 at
// its default effort); a cheaper model or a lower effort is only switched on
// with an env var once scripts/cost-eval.mjs shows it passes on that route:
// MODEL_RECIPES=claude-haiku-5-5, EFFORT_RECIPES=medium, and so on.
const ROUTES = {
  identify: { model: 'claude-sonnet-5', maxTokens: 2000, cacheTtlMs: 10 * 60 * 1000 },
  recipes: { model: 'claude-sonnet-5', maxTokens: 16384, cacheTtlMs: 2 * 60 * 1000 },
  estimate: { model: 'claude-sonnet-5', maxTokens: 2000, cacheTtlMs: 60 * 60 * 1000 },
  estimatePhoto: { model: 'claude-sonnet-5', maxTokens: 2000, cacheTtlMs: 10 * 60 * 1000 },
  shopping: { model: 'claude-sonnet-5', maxTokens: 3000, cacheTtlMs: 10 * 60 * 1000 },
  training: { model: 'claude-sonnet-5', maxTokens: 2000, cacheTtlMs: 10 * 60 * 1000 },
};
const ENV_KEY = {
  identify: 'IDENTIFY',
  recipes: 'RECIPES',
  estimate: 'ESTIMATE',
  estimatePhoto: 'ESTIMATE_PHOTO',
  shopping: 'SHOPPING',
  training: 'TRAINING',
};
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];

function routeConfig(route) {
  const base = ROUTES[route];
  if (!base) throw new Error(`Unknown route ${route}`);
  const key = ENV_KEY[route];
  const effort = process.env[`EFFORT_${key}`];
  return {
    ...base,
    model: process.env[`MODEL_${key}`] || base.model,
    effort: EFFORTS.includes(effort) ? effort : null,
  };
}

// USD per million tokens (platform.claude.com/docs/en/about-claude/pricing,
// read 2026-12-01). Cache writes are the 5-minute rate.
const PRICES = {
  'claude-sonnet-5': { input: 2, cacheWrite: 2.5, cacheRead: 0.2, output: 10 },
  'claude-sonnet-5-5': { input: 2, cacheWrite: 2.5, cacheRead: 0.1, output: 10 },
  'claude-haiku-5-5': { input: 0.1, cacheWrite: 0.125, cacheRead: 0.01, output: 0.5 },
  'claude-opus-5-5': { input: 4, cacheWrite: 5, cacheRead: 0.2, output: 20 },
};

function costUsd(model, usage) {
  const p = PRICES[model];
  if (!p || !usage) return null;
  return (
    ((usage.input_tokens || 0) * p.input +
      (usage.cache_creation_input_tokens || 0) * p.cacheWrite +
      (usage.cache_read_input_tokens || 0) * p.cacheRead +
      (usage.output_tokens || 0) * p.output) /
    1e6
  );
}

// Today's spend per user, in memory (resets on restart and at UTC midnight).
// Read with GET /cost-report; user ids are hashed before they're kept.
const daily = { day: null, users: new Map(), calls: 0, usd: 0, cacheHits: 0 };
function record(userId, usd) {
  const day = new Date().toISOString().slice(0, 10);
  if (daily.day !== day) Object.assign(daily, { day, users: new Map(), calls: 0, usd: 0, cacheHits: 0 });
  const who = crypto.createHash('sha256').update(String(userId)).digest('hex').slice(0, 12);
  daily.users.set(who, (daily.users.get(who) || 0) + (usd || 0));
  daily.calls += 1;
  daily.usd += usd || 0;
}
function costReport() {
  const active = daily.users.size;
  return {
    day: daily.day,
    activeUsers: active,
    calls: daily.calls,
    identicalInputHits: daily.cacheHits,
    usd: Number(daily.usd.toFixed(4)),
    usdPerActiveUser: active ? Number((daily.usd / active).toFixed(4)) : 0,
  };
}

// The same user sending the same input within a short window gets the same
// answer without a second call: double taps, retries after a dropped
// connection, the same meal typed twice. Keyed per user, so one person's
// timing can never reveal what someone else asked. Bounded, oldest out first.
const MAX_CACHED = 500;
const answers = new Map(); // key -> { at, value }
const inFlight = new Map(); // key -> Promise
function cacheKey(route, userId, cfg, payload) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify([route, String(userId), cfg.model, cfg.effort, payload]))
    .digest('hex');
}

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  // Generation on a large pantry has measured up to ~94 s; this leaves margin
  // and still fails well before the 5-minute default.
  timeout: 130 * 1000,
  maxRetries: 1,
});

/**
 * One Messages call for a route. `system` is the route's fixed instructions
 * (cached across users once it's long enough for the model's minimum);
 * `content` is this request's user content. Returns the API message.
 */
async function callClaude({ route, userId, system, content }) {
  const cfg = routeConfig(route);
  const key = cacheKey(route, userId, cfg, { system, content });
  const hit = answers.get(key);
  if (hit && Date.now() - hit.at < cfg.cacheTtlMs) {
    daily.cacheHits += 1;
    console.log(JSON.stringify({ claude: route, model: cfg.model, identicalInput: true }));
    return hit.value;
  }
  if (inFlight.has(key)) return inFlight.get(key);

  const request = (async () => {
    const started = Date.now();
    const params = {
      model: cfg.model,
      max_tokens: cfg.maxTokens,
      messages: [{ role: 'user', content }],
    };
    if (system) params.system = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }];
    if (cfg.effort) params.output_config = { effort: cfg.effort };
    const message = await client.messages.create(params);
    const usd = costUsd(cfg.model, message.usage);
    record(userId, usd);
    console.log(
      JSON.stringify({
        claude: route,
        model: cfg.model,
        effort: cfg.effort,
        ms: Date.now() - started,
        stop: message.stop_reason,
        usage: message.usage,
        usd: usd == null ? null : Number(usd.toFixed(5)),
      }),
    );
    // Only complete answers are worth reusing.
    if (message.stop_reason === 'end_turn') {
      answers.set(key, { at: Date.now(), value: message });
      if (answers.size > MAX_CACHED) answers.delete(answers.keys().next().value);
    }
    return message;
  })();
  inFlight.set(key, request);
  try {
    return await request;
  } finally {
    inFlight.delete(key);
  }
}

function textOf(message) {
  const block = (message.content || []).find((b) => b.type === 'text');
  return block ? block.text : null;
}

// One error shape for every route: { error, code } plus the legacy flag the
// app already reads (timeout / overloaded / rateLimited).
function claudeErrorResponse(err, fallbackMessage) {
  if (err instanceof Anthropic.APIConnectionTimeoutError) {
    return { status: 504, body: { error: 'Request timed out', code: 'timeout', timeout: true } };
  }
  if (err instanceof Anthropic.RateLimitError) {
    return { status: 503, body: { error: 'Service busy, try again shortly', code: 'overloaded', overloaded: true } };
  }
  if (err instanceof Anthropic.APIError && (err.status === 529 || err.status === 503)) {
    return { status: 503, body: { error: 'Service overloaded', code: 'overloaded', overloaded: true } };
  }
  return { status: 500, body: { error: fallbackMessage, code: 'failed' } };
}

module.exports = { callClaude, textOf, claudeErrorResponse, costReport, costUsd, routeConfig, PRICES };
