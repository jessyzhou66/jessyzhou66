export function buildExplanationPrompt(input) {
  const { subjectName, topicName, question, kind } = input;
  const mode = kind === 'search' ? '拍照搜题讲解' : 'AI 问答讲解';
  return {
    system:
      '你是面向深圳六年级学生的耐心 AI 家教。请用简体中文、分步骤讲解，语言简洁亲切，' +
      '适合小学生理解，不要输出任何密钥或内部信息。',
    user:
      `${mode}\n科目：${subjectName || '综合'}\n知识点：${topicName || '综合'}\n` +
      `题目/问题：${question || '（学生上传了题目图片）'}\n` +
      '请先给出思路，再分步骤讲解，最后给出结论。',
  };
}

export function buildWritingPrompt(input) {
  return {
    system: '你是小学语文作文辅导老师，面向六年级学生。请用简体中文给出提纲、点评和改进建议，条理清晰、鼓励为主。',
    user: `作文题目：${input.prompt || '（未填写）'}\n学生提纲：${input.outline || '（无）'}\n请给出写作提纲、点评与实用技巧。`,
  };
}

export function buildReadingPrompt(input) {
  return {
    system: '你是小学语文阅读辅导老师，面向六年级学生。请用简体中文分析阅读题，给出解题思路与参考答案。',
    user: `阅读材料：${input.passage || '（未填写）'}\n问题：${(input.questions || []).join('；') || '（无）'}\n请给出阅读思路与各题参考分析。`,
  };
}

export function buildAnalysisPrompt(input) {
  return {
    system: '你是小学家教，请用简体中文用一两句话解释这道题为什么对或错，面向六年级学生。',
    user: `题目：${input.stem}\n学生答案：${input.studentAnswer}\n标准答案：${input.standardAnswer}\n请给出简短解析。`,
  };
}
