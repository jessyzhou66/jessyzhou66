const STEP_TEMPLATES = [
  '先读题，圈出关键信息和已知条件。',
  '回忆对应的课本知识点，明确要用到的方法。',
  '按顺序分步计算或分析，注意每一步的理由。',
  '检查结果是否合理，再写出完整答案。',
];

export function explain(input) {
  const subject = input.subjectName || '综合';
  const topic = input.topicName || '本知识点';
  const question = (input.question || '').trim();
  const qText = question || '你上传的题目图片';
  const steps = STEP_TEMPLATES.map((s, i) => `第${i + 1}步：${s}`);
  if (question) {
    steps[1] = `第2步：这道${subject}题考查的是「${topic}」，先明确题目的要求。`;
    steps[2] = `第3步：围绕“${question.slice(0, 40)}${question.length > 40 ? '…' : ''}”，把条件一步步代入解题。`;
  }
  return {
    reply:
      `这是一道${subject}「${topic}」相关的题目。我们不要急着看答案，先理清思路：` +
      `读懂题意 → 找到对应知识点 → 分步作答 → 检查。演示模式下给你一份结构化讲解，` +
      `补充文字题目可以获得更贴合的分析哦。`,
    steps,
  };
}

export function writing(input) {
  const prompt = input.prompt || '我的作文';
  const outline = input.outline
    ? input.outline
    : '开头：点明主题；中间：用一两件具体的事例展开；结尾：写出感受、点明中心。';
  return {
    outline,
    comments: `围绕《${prompt}》，建议用具体事例代替空泛的形容词，让文章更真实。`,
    tips: '①开头开门见山；②中间详写一件事；③结尾首尾呼应、点明中心；④注意标点和书写。',
  };
}

export function reading(input) {
  const questions = input.questions || [];
  const answers = questions.map((q, i) => ({
    question: q,
    answer: `参考思路：先回到原文定位相关信息，再用自己的话概括作答。（第${i + 1}题）`,
  }));
  return {
    approach: '阅读题先通读全文把握大意，再带着问题回原文定位关键句，最后组织语言完整作答。',
    answers,
  };
}

export function generate(kind, input) {
  switch (kind) {
    case 'writing':
      return writing(input);
    case 'reading':
      return reading(input);
    case 'ask':
    case 'search':
    default:
      return explain(input);
  }
}
