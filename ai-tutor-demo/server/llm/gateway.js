import { config, llmMode } from '../config.js';
import * as openai from './provider/openai.js';
import * as mock from './provider/mock.js';

export async function generate(kind, input) {
  if (!config.isLlmConfigured) {
    return { source: 'mock', content: mock.generate(kind, input), warning: null };
  }
  try {
    const content = await openai.generate(kind, input);
    return { source: 'llm', content, warning: null };
  } catch (err) {
    console.error('[llm] 调用失败，已降级演示模式:', err.message);
    return {
      source: 'fallback',
      content: mock.generate(kind, input),
      warning: 'AI 服务暂不可用，已切换演示模式。',
    };
  }
}

export function mode() {
  return llmMode();
}
