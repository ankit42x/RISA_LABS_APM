// Vercel / Node serverless function: the AI endpoint for the standalone Growth Center.
// The page runs the agent loop and the tools (the data never leaves the browser except as tool results);
// this function only holds the API key and forwards one model turn at a time.
// Request body (Anthropic Messages format): { messages: [...], tools: [{name, description, input_schema}] }
// Response: { content: [{type:'text',text} | {type:'tool_use',id,name,input}], stop_reason }
// Env: ANTHROPIC_API_KEY (+ optional ANTHROPIC_MODEL)  or  GEMINI_API_KEY (+ optional GEMINI_MODEL, GEMINI_THINKING)
// Gemini 3+ models require each function call's thought signature to be sent back; it rides along on the tool_use block as `signature`.

const MAX_BODY = 600000;
const DEFAULT_GEMINI = 'gemini-3.5-flash';
const MAX_MESSAGES = 60;
// Only the Growth Center's own tools may be declared, so the endpoint is not a general-purpose model proxy.
const ALLOWED_TOOLS = new Set(['get_overview', 'get_campaigns', 'get_timeseries', 'compare_periods', 'query_records', 'calculate', 'simulate_budget_shift', 'get_plan_2027', 'list_tasks', 'propose_task', 'propose_task_update', 'get_data_dictionary']);

function sanitizeSchema(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return { type: 'string' };
  const out = {};
  const type = s.type || (s.properties ? 'object' : s.items ? 'array' : 'string');
  out.type = type;
  if (s.description) out.description = String(s.description).slice(0, 500);
  if (type === 'string' && Array.isArray(s.enum)) out.enum = s.enum.map(String);
  if (type === 'object') {
    out.properties = {};
    for (const [k, v] of Object.entries(s.properties || {})) out.properties[k] = sanitizeSchema(v);
    if (Array.isArray(s.required) && s.required.length) out.required = s.required.filter(r => out.properties[r]);
    if (!Object.keys(out.properties).length) delete out.properties;
  }
  if (type === 'array') out.items = sanitizeSchema(s.items || { type: 'string' });
  return out;
}

function toGemini(messages, tools) {
  const names = {};
  const contents = [];
  for (const m of messages) {
    const role = m.role === 'assistant' ? 'model' : 'user';
    const parts = [];
    if (typeof m.content === 'string') parts.push({ text: m.content });
    else for (const b of m.content || []) {
      if (b.type === 'text' && b.text) parts.push(b.signature ? { text: b.text, thoughtSignature: b.signature } : { text: b.text });
      else if (b.type === 'tool_use') { names[b.id] = b.name; const fc = { functionCall: { name: b.name, args: b.input || {} } }; if (b.signature) fc.thoughtSignature = b.signature; parts.push(fc); }
      else if (b.type === 'tool_result') {
        let response; try { response = JSON.parse(b.content); if (typeof response !== 'object' || Array.isArray(response) || response === null) response = { result: response }; } catch (e) { response = { result: String(b.content) }; }
        parts.push({ functionResponse: { name: names[b.tool_use_id] || 'tool', response } });
      }
    }
    if (!parts.length) continue;
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts); else contents.push({ role, parts });
  }
  const model = String(process.env.GEMINI_MODEL || DEFAULT_GEMINI);
  // Gemini 3+ is tuned for the default temperature (1.0); only older models get a low one.
  const generationConfig = /^gemini-[12]\./.test(model) ? { temperature: 0.2, maxOutputTokens: 8192 } : { maxOutputTokens: 8192 };
  if (process.env.GEMINI_THINKING) generationConfig.thinkingConfig = { thinkingLevel: process.env.GEMINI_THINKING };
  const body = { contents, generationConfig };
  if (tools && tools.length) body.tools = [{ functionDeclarations: tools.map(t => ({ name: t.name, description: String(t.description || '').slice(0, 1000), parameters: sanitizeSchema(t.input_schema || { type: 'object', properties: {} }) })) }];
  return body;
}

function fromGemini(data) {
  const cand = (data.candidates || [])[0] || {};
  const parts = (cand.content || {}).parts || [];
  const content = []; let i = 0;
  for (const p of parts) {
    if (p.thought) continue; // thought summaries are not part of the answer
    if (p.functionCall) { const b = { type: 'tool_use', id: `call_${Date.now().toString(36)}_${i++}`, name: p.functionCall.name, input: p.functionCall.args || {} }; if (p.thoughtSignature) b.signature = p.thoughtSignature; content.push(b); }
    else if (p.text) { const b = { type: 'text', text: p.text }; if (p.thoughtSignature) b.signature = p.thoughtSignature; content.push(b); }
  }
  if (!content.length) content.push({ type: 'text', text: `The model returned no answer (finish reason: ${cand.finishReason || (data.promptFeedback && data.promptFeedback.blockReason) || 'unknown'}). Try rephrasing or asking again.` });
  return { content, stop_reason: content.some(b => b.type === 'tool_use') ? 'tool_use' : cand.finishReason === 'MAX_TOKENS' ? 'max_tokens' : 'end_turn' };
}

async function handler(req, res) {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('POST only'); }
  let body = req.body;
  if (typeof body === 'string') { if (body.length > MAX_BODY) { res.statusCode = 413; return res.end('Too large'); } body = JSON.parse(body); }
  const { messages, tools } = body || {};
  if (!Array.isArray(messages) || !messages.length) { res.statusCode = 400; return res.end('messages required'); }
  if (messages.length > MAX_MESSAGES || JSON.stringify(body).length > MAX_BODY) { res.statusCode = 413; return res.end('Conversation too long — start a new chat in the analyst panel.'); }
  if (!Array.isArray(tools) || tools.some(t => !t || !ALLOWED_TOOLS.has(t.name))) { res.statusCode = 400; return res.end('This endpoint only serves the Growth Center analyst.'); }
  try {
    if (process.env.ANTHROPIC_API_KEY) {
      const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 2048, messages, tools }) });
      const data = await r.json(); res.statusCode = r.status; res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(r.ok ? { content: data.content, stop_reason: data.stop_reason } : data));
    }
    if (process.env.GEMINI_API_KEY) {
      const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI;
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY }, body: JSON.stringify(toGemini(messages, tools)) });
      const data = await r.json(); res.setHeader('content-type', 'application/json');
      if (!r.ok) { res.statusCode = r.status; return res.end(JSON.stringify(data)); }
      res.statusCode = 200; return res.end(JSON.stringify(fromGemini(data)));
    }
    res.statusCode = 500; return res.end('Set ANTHROPIC_API_KEY or GEMINI_API_KEY in the deployment environment.');
  } catch (e) { res.statusCode = 502; return res.end('Upstream error: ' + (e && e.message)); }
}
module.exports = handler;
module.exports.toGemini = toGemini; module.exports.fromGemini = fromGemini; module.exports.sanitizeSchema = sanitizeSchema;
