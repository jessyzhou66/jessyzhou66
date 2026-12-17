import { config } from '../../config.js';
import { buildExplanationPrompt, buildWritingPrompt, buildReadingPrompt } from '../prompts.js';

function joinUrl(base, suffix) {
  return `${base.replace(/\/+$/, '')}/${suffix.replace(/^\/+/, '')}`;
}

async function chat(messages) {
  const url = joinUrl(config.llm.baseUrl, 'chat/completions');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.llm.timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.llm.apiKey}`,
      },
      body: JSON.stringify({
        model: config.llm.model,
        messages,
        temperature: 0.4,
        max_tokens: 700,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`LLM HTTP ${res.status}`);
    }
    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content;
    if (!text || typeof text !== 'string') throw new Error('LLM empty response');
    return text.trim();
  } finally {
    clearTimeout(timer);
  }
}

function splitSteps(text) {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length <= 1) {
    return [text];
  }
  return lines.slice(0, 8);
}

export async function generate(kind, input) {
  if (kind === 'writing') {
    const p = buildWritingPrompt(input);
    const text = await chat([{ role: 'system', content: p.system }, { role: 'user', content: p.user }]);
    return { outline: text, comments: '以上为 AI 生成建议。', tips: '' };
  }
  if (kind === 'reading') {
    const p = buildReadingPrompt(input);
    const text = await chat([{ role: 'system', content: p.system }, { role: 'user', content: p.user }]);
    return { approach: text, answers: (input.questions || []).map((q) => ({ question: q, answer: '见 AI 解析' })) };
  }
  const p = buildExplanationPrompt(input);
  const userContent = input.imageDataUrl
    ? [
        { type: 'text', text: p.user },
        { type: 'image_url', image_url: { url: input.imageDataUrl } },
      ]
    : p.user;
  const text = await chat([{ role: 'system', content: p.system }, { role: 'user', content: userContent }]);
  return { reply: text, steps: splitSteps(text) };
}
