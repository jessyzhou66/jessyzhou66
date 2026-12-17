import { getDb } from './index.js';
import { id, nowIso, scryptHash } from './helpers.js';
import { config } from '../config.js';

const SUBJECTS = [
  { id: 'chinese', name: '语文', textbook: '人教版', sort: 1 },
  { id: 'math', name: '数学', textbook: '北师大版', sort: 2 },
  { id: 'english', name: '英语', textbook: '深圳2026新版（上海教育出版社）', sort: 3 },
  { id: 'science', name: '科学', textbook: '深圳六年级上册通用', sort: 4 },
];

const TOPICS = [
  { id: 'ch_pinyin', subject_id: 'chinese', name: '拼音与字词', sort: 1 },
  { id: 'ch_reading', subject_id: 'chinese', name: '阅读理解', sort: 2 },
  { id: 'ch_writing', subject_id: 'chinese', name: '作文表达', sort: 3 },
  { id: 'ma_fraction', subject_id: 'math', name: '分数混合运算', sort: 1 },
  { id: 'ma_circle', subject_id: 'math', name: '圆的周长与面积', sort: 2 },
  { id: 'ma_ratio', subject_id: 'math', name: '比的化简', sort: 3 },
  { id: 'en_present', subject_id: 'english', name: '一般现在时', sort: 1 },
  { id: 'en_compare', subject_id: 'english', name: '形容词比较级', sort: 2 },
  { id: 'en_daily', subject_id: 'english', name: '日常对话', sort: 3 },
  { id: 'sc_matter', subject_id: 'science', name: '物质的变化', sort: 1 },
  { id: 'sc_energy', subject_id: 'science', name: '能量的转换', sort: 2 },
  { id: 'sc_earth', subject_id: 'science', name: '地球与宇宙', sort: 3 },
];

function opts(a, b, c, d) {
  return [
    { key: 'A', text: a },
    { key: 'B', text: b },
    { key: 'C', text: c },
    { key: 'D', text: d },
  ];
}

const QUESTIONS = {
  ch_pinyin: [
    { type: 'single', stem: '下列词语中加点字读音全部正确的一项是？', options: opts('勉强(qiáng)', '附和(hè)', '参差(cān)', '处理(chù)'), answer: 'B', analysis: '附和读 hè；勉强应读 qiǎng，参差应读 cēn，处理应读 chǔ。故 B 正确。', difficulty: 1 },
    { type: 'single', stem: '“一叶扁舟”中“扁”的正确读音是？', options: opts('biǎn', 'piān', 'biàn', 'pián'), answer: 'B', analysis: '“扁舟”指小船，“扁”读 piān。', difficulty: 2 },
    { type: 'judge', stem: '《落花生》的作者是老舍。', answer: 'false', analysis: '《落花生》的作者是许地山，不是老舍。', difficulty: 1 },
    { type: 'fill', stem: '“千里莺啼绿映红”的下一句是“__________”。', answer: '水村山郭酒旗风', analysis: '出自杜牧《江南春》，全句为“千里莺啼绿映红，水村山郭酒旗风”。', difficulty: 2 },
    { type: 'numeric', stem: '汉字“赢”一共有多少画？', answer: '17', analysis: '“赢”字共 17 画，书写时注意上下结构。', difficulty: 3 },
    { type: 'single', stem: '下列词语书写完全正确的一项是？', options: opts('再接再励', '迫不急待', '一如既往', '谈笑风声'), answer: 'C', analysis: '正确写法应为“再接再厉”“迫不及待”“谈笑风生”，“一如既往”书写正确。', difficulty: 1 },
  ],
  ch_reading: [
    { type: 'single', stem: '“小草从石缝里钻出来，无论风吹雨打都不低头。”这句话主要赞美了小草的什么品质？', options: opts('美丽', '顽强', '芳香', '高大'), answer: 'B', analysis: '“钻出来”“不低头”表现小草在恶劣环境中坚强不屈，赞美其顽强。', difficulty: 1 },
    { type: 'single', stem: '“他话不多，却总在别人需要时默默伸出援手。”这段话主要表现人物的什么特点？', options: opts('幽默', '善良', '胆小', '懒惰'), answer: 'B', analysis: '“默默伸出援手”体现人物热心、善良。', difficulty: 1 },
    { type: 'judge', stem: '概括文章主要内容时，应抓住人物、事件和结果等要素。', answer: 'true', analysis: '概括主要内容要抓住“谁、做什么、结果如何”等关键要素。', difficulty: 1 },
    { type: 'single', stem: '中心句通常出现在段落的什么位置？', options: opts('开头或结尾', '一定在中间', '从不出现', '只在标题里'), answer: 'A', analysis: '中心句常在段首（总起）或段尾（总结），位置并不绝对。', difficulty: 2 },
    { type: 'single', stem: '“比喻”这种修辞手法的主要作用是？', options: opts('使表达更生动形象', '强调数量', '表示反问', '说明原因'), answer: 'A', analysis: '比喻用相似事物打比方，使表达更生动、形象、易懂。', difficulty: 1 },
    { type: 'judge', stem: '阅读时遇到不认识的字词，可以联系上下文猜测意思。', answer: 'true', analysis: '联系上下文是理解生词的重要方法，有助于整体把握文意。', difficulty: 1 },
  ],
  ch_writing: [
    { type: 'single', stem: '写人作文中，最能突出人物特点的是？', options: opts('具体事例', '罗列形容词', '堆砌成语', '只写外貌'), answer: 'A', analysis: '通过具体、典型的事例描写，人物形象才真实、鲜明。', difficulty: 1 },
    { type: 'single', stem: '记叙文一般要写清“六要素”，下列不属于六要素的是？', options: opts('时间', '地点', '人物', '字数'), answer: 'D', analysis: '六要素是时间、地点、人物、起因、经过、结果，“字数”不是要素。', difficulty: 2 },
    { type: 'judge', stem: '作文开头开门见山、结尾点明中心，可以使文章结构清晰。', answer: 'true', analysis: '首尾呼应、开门见山与结尾点题能让结构更清晰、中心更突出。', difficulty: 1 },
    { type: 'fill', stem: '记叙文的六要素是时间、地点、人物、起因、经过和__________。', answer: '结果', analysis: '六要素完整表述为：时间、地点、人物、起因、经过、结果。', difficulty: 2 },
    { type: 'single', stem: '写作文时，为了使中心突出，所选材料应该？', options: opts('紧扣中心', '越多越好', '越离奇越好', '与中心无关'), answer: 'A', analysis: '材料要围绕中心选择，典型、紧扣主题的材料才能突出中心。', difficulty: 1 },
    { type: 'judge', stem: '修改作文时，标点符号的错误可以不必理会。', answer: 'false', analysis: '标点符号影响句意表达，修改作文时也应认真检查标点。', difficulty: 1 },
  ],
  ma_fraction: [
    { type: 'fill', stem: '计算 1/2 + 1/3 的结果（用分数表示，如 5/6）。', answer: '5/6', analysis: '通分：1/2=3/6，1/3=2/6，相加得 5/6。', difficulty: 1 },
    { type: 'numeric', stem: '计算 3/4 × 8 的结果。', answer: '6', analysis: '3/4 × 8 = 3 × 2 = 6。', difficulty: 1 },
    { type: 'numeric', stem: '计算 2/5 ÷ 4/15 的结果（用小数表示）。', answer: '1.5', analysis: '除以一个数等于乘它的倒数：2/5 × 15/4 = 30/20 = 3/2 = 1.5。', difficulty: 2 },
    { type: 'single', stem: '计算 1 − 2/7 的结果是？', options: opts('5/7', '2/7', '7/5', '1/7'), answer: 'A', analysis: '1 = 7/7，7/7 − 2/7 = 5/7。', difficulty: 1 },
    { type: 'judge', stem: '分数乘法中，可以先约分再相乘，结果不变。', answer: 'true', analysis: '先约分再相乘可简化计算，且不改变最终结果。', difficulty: 2 },
    { type: 'numeric', stem: '一根绳子长 6 米，用去 1/3，还剩多少米？', answer: '4', analysis: '用去 6 × 1/3 = 2 米，还剩 6 − 2 = 4 米。', difficulty: 2 },
  ],
  ma_circle: [
    { type: 'numeric', stem: '半径 3 厘米的圆，周长是多少厘米？（π 取 3.14）', answer: '18.84', analysis: 'C = 2πr = 2 × 3.14 × 3 = 18.84 厘米。', difficulty: 1 },
    { type: 'numeric', stem: '半径 2 厘米的圆，面积是多少平方厘米？（π 取 3.14）', answer: '12.56', analysis: 'S = πr² = 3.14 × 2² = 12.56 平方厘米。', difficulty: 1 },
    { type: 'single', stem: '同一个圆中，直径是半径的多少倍？', options: opts('一半', '2 倍', '3 倍', '相等'), answer: 'B', analysis: 'd = 2r，直径是半径的 2 倍。', difficulty: 1 },
    { type: 'numeric', stem: '直径 10 厘米的圆，周长是多少厘米？（π 取 3.14）', answer: '31.4', analysis: 'C = πd = 3.14 × 10 = 31.4 厘米。', difficulty: 1 },
    { type: 'judge', stem: '圆的面积公式是 S = πr²。', answer: 'true', analysis: '圆的面积等于圆周率乘半径的平方，即 S = πr²。', difficulty: 1 },
    { type: 'single', stem: '一个圆的半径扩大到原来的 2 倍，面积扩大到原来的多少倍？', options: opts('2 倍', '4 倍', '8 倍', '不变'), answer: 'B', analysis: '面积与半径的平方成正比，半径扩大 2 倍，面积扩大 2² = 4 倍。', difficulty: 2 },
  ],
  ma_ratio: [
    { type: 'fill', stem: '化简比 12:18 = ______（写成 a:b 形式）。', answer: '2:3', analysis: '前后项同时除以最大公因数 6，得 2:3。', difficulty: 1 },
    { type: 'fill', stem: '化简比 0.5:0.25 = ______（写成 a:b 形式）。', answer: '2:1', analysis: '前后项同时乘 4，得 2:1。', difficulty: 2 },
    { type: 'numeric', stem: '求比值 3:4 = ？（用小数表示）', answer: '0.75', analysis: '比值 = 前项 ÷ 后项 = 3 ÷ 4 = 0.75。', difficulty: 1 },
    { type: 'single', stem: '比的前项和后项同时乘或除以相同的数（0 除外），比值会怎样？', options: opts('改变', '不变', '变大', '变小'), answer: 'B', analysis: '这是比的基本性质：前后项同乘或同除以相同数（0 除外），比值不变。', difficulty: 1 },
    { type: 'judge', stem: '最简整数比的前项和后项一定是互质的。', answer: 'true', analysis: '最简整数比的前后项公因数只有 1，即互质。', difficulty: 2 },
    { type: 'numeric', stem: '甲:乙 = 2:5，若甲是 4，则乙是多少？', answer: '10', analysis: '甲由 2 变成 4，扩大 2 倍，乙也扩大 2 倍：5 × 2 = 10。', difficulty: 2 },
  ],
  en_present: [
    { type: 'single', stem: 'He ____ to school by bike every day.', options: opts('go', 'goes', 'going', 'went'), answer: 'B', analysis: '主语 He 是第三人称单数，一般现在时动词加 -es：goes。', difficulty: 1 },
    { type: 'single', stem: 'They ____ football on Sundays.', options: opts('plays', 'play', 'played', 'playing'), answer: 'B', analysis: '主语 They 是复数，一般现在时用动词原形 play。', difficulty: 1 },
    { type: 'judge', stem: '“She have a dog.”这句话语法正确。', answer: 'false', analysis: '主语 She 是第三人称单数，应用 has，正确句子为 She has a dog.', difficulty: 1 },
    { type: 'fill', stem: 'My mother ____ (cook) dinner every evening. 用所给词的正确形式填空。', answer: 'cooks', analysis: '主语 My mother 为第三人称单数，一般现在时用 cooks。', difficulty: 2 },
    { type: 'single', stem: '____ your father work in Shenzhen?', options: opts('Do', 'Does', 'Is', 'Are'), answer: 'B', analysis: '主语 your father 是第三人称单数，一般现在时疑问句用 Does 引导。', difficulty: 2 },
    { type: 'judge', stem: '一般现在时表示经常发生的动作或存在的状态。', answer: 'true', analysis: '一般现在时常与 every day、often、usually 等连用，表示习惯性动作或状态。', difficulty: 1 },
  ],
  en_compare: [
    { type: 'single', stem: 'This book is ____ than that one.', options: opts('interesting', 'more interesting', 'most interesting', 'interestinger'), answer: 'B', analysis: '多音节形容词比较级前加 more，故用 more interesting。', difficulty: 1 },
    { type: 'fill', stem: 'Tom is ____ (tall) than his brother. 用正确形式填空。', answer: 'taller', analysis: '单音节形容词比较级加 -er，tall → taller。', difficulty: 1 },
    { type: 'single', stem: 'Which is ____, the sun or the moon?', options: opts('big', 'bigger', 'biggest', 'more big'), answer: 'B', analysis: '两者比较用比较级 bigger。', difficulty: 2 },
    { type: 'judge', stem: '“good”的比较级是“better”。', answer: 'true', analysis: 'good 是不规则变化，比较级为 better，最高级为 best。', difficulty: 1 },
    { type: 'fill', stem: 'My bag is ____ (heavy) than yours. 用正确形式填空。', answer: 'heavier', analysis: 'heavy 变比较级，把 y 变 i 再加 -er：heavier。', difficulty: 2 },
    { type: 'single', stem: 'Lily is the ____ student in her class.', options: opts('tall', 'taller', 'tallest', 'more tall'), answer: 'C', analysis: '三者及以上比较用最高级，tall 的最高级为 tallest。', difficulty: 2 },
  ],
  en_daily: [
    { type: 'single', stem: '— How are you? — ____', options: opts("I'm fine, thank you.", "I'm ten.", "It's Monday.", 'Yes, I do.'), answer: 'A', analysis: '问“你好吗”，回答 I\'m fine, thank you. 最合适。', difficulty: 1 },
    { type: 'single', stem: "— What's the weather like today? — ____", options: opts("It's sunny.", "It's five o'clock.", "I'm happy.", "It's a book."), answer: 'A', analysis: '问天气，应回答天气状况，如 It\'s sunny.', difficulty: 1 },
    { type: 'single', stem: '— Thank you very much. — ____', options: opts("You're welcome.", "I'm sorry.", 'Goodbye.', 'Yes, please.'), answer: 'A', analysis: '对感谢的常用回应是 You\'re welcome.', difficulty: 1 },
    { type: 'judge', stem: '见到老师打招呼可以说“Good morning, Miss Li.”', answer: 'true', analysis: 'Good morning 是上午问候语，礼貌自然。', difficulty: 1 },
    { type: 'fill', stem: "— What's your favourite subject? — I like ____（英语）。(填英文)", answer: 'English', analysis: '“英语”的英文是 English，首字母大写。', difficulty: 2 },
    { type: 'single', stem: '— May I come in? — ____', options: opts('Come in, please.', "I'm fine.", "It's red.", 'Thank you.'), answer: 'A', analysis: '请求进入时，许可回答 Come in, please. 得体。', difficulty: 1 },
  ],
  sc_matter: [
    { type: 'single', stem: '下列变化中属于化学变化的是？', options: opts('水结成冰', '铁生锈', '玻璃破碎', '水蒸发'), answer: 'B', analysis: '铁生锈生成了新物质（铁锈），属于化学变化；其余为物理变化。', difficulty: 1 },
    { type: 'single', stem: '下列变化中属于物理变化的是？', options: opts('蜡烛燃烧', '食物腐败', '铁丝弯曲', '纸张燃烧'), answer: 'C', analysis: '铁丝弯曲只是形状改变，没有新物质生成，属物理变化。', difficulty: 1 },
    { type: 'judge', stem: '化学变化常常伴随发光、发热、变色或产生气体等现象。', answer: 'true', analysis: '这些现象可作为判断化学变化的参考，但根本依据是有无新物质生成。', difficulty: 1 },
    { type: 'single', stem: '小苏打和白醋混合会产生大量气泡，这种气体主要是？', options: opts('氧气', '二氧化碳', '氢气', '氮气'), answer: 'B', analysis: '小苏打与白醋反应生成二氧化碳，能使澄清石灰水变浑浊。', difficulty: 2 },
    { type: 'judge', stem: '物理变化过程中一定没有新物质生成。', answer: 'true', analysis: '物理变化的本质是没有新物质生成，只发生形态、状态等改变。', difficulty: 1 },
    { type: 'fill', stem: '判断物质是否发生化学变化，关键看是否有__________生成。', answer: '新物质', analysis: '化学变化的本质特征是有新物质生成。', difficulty: 1 },
  ],
  sc_energy: [
    { type: 'single', stem: '电灯工作时，电能主要转化为？', options: opts('声能', '光能和热能', '化学能', '核能'), answer: 'B', analysis: '电灯发光发热，把电能主要转化为光能和热能。', difficulty: 1 },
    { type: 'single', stem: '植物进行光合作用，把光能转化为？', options: opts('电能', '化学能', '声能', '核能'), answer: 'B', analysis: '光合作用把光能转化为储存在有机物中的化学能。', difficulty: 1 },
    { type: 'judge', stem: '能量可以从一种形式转换成另一种形式，但总量会减少。', answer: 'false', analysis: '能量转换过程中总量守恒，不会凭空减少。', difficulty: 2 },
    { type: 'single', stem: '手摇发电机发电，主要把什么能转化为电能？', options: opts('机械能', '电能', '光能', '化学能'), answer: 'A', analysis: '摇动手柄提供机械能，发电机把机械能转化为电能。', difficulty: 1 },
    { type: 'fill', stem: '能量既不会凭空产生，也不会凭空消失，这一规律叫能量__________定律。', answer: '守恒', analysis: '这就是能量守恒定律。', difficulty: 2 },
    { type: 'judge', stem: '太阳能热水器是把太阳能转化为热能。', answer: 'true', analysis: '太阳能热水器吸收太阳光，把太阳能转化为水的热能。', difficulty: 1 },
  ],
  sc_earth: [
    { type: 'single', stem: '地球自转一周的时间大约是？', options: opts('1 小时', '24 小时', '1 个月', '1 年'), answer: 'B', analysis: '地球自转一周约 24 小时，形成昼夜交替。', difficulty: 1 },
    { type: 'single', stem: '地球公转一周的时间大约是？', options: opts('1 天', '1 个月', '1 年', '10 年'), answer: 'C', analysis: '地球绕太阳公转一周约 1 年。', difficulty: 1 },
    { type: 'judge', stem: '昼夜交替现象是由地球自转形成的。', answer: 'true', analysis: '地球自转使不同地区依次面向太阳，形成昼夜交替。', difficulty: 1 },
    { type: 'single', stem: '月相变化的一个周期大约是？', options: opts('7 天', '15 天', '30 天', '365 天'), answer: 'C', analysis: '月相变化周期约为一个朔望月，约 29.5 天，接近 30 天。', difficulty: 2 },
    { type: 'judge', stem: '太阳是太阳系中唯一的恒星。', answer: 'true', analysis: '太阳是太阳系的中心天体，也是太阳系中唯一的恒星。', difficulty: 1 },
    { type: 'fill', stem: '地球围绕太阳运动叫做地球的__________。', answer: '公转', analysis: '地球绕太阳运动叫公转，绕地轴转动叫自转。', difficulty: 1 },
  ],
};

function upsertUser(db, user) {
  const { hash, salt } = scryptHash(user.password);
  db.prepare(
    `INSERT INTO users (id, username, display_name, role, password_hash, password_salt, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET display_name=excluded.display_name, role=excluded.role,
       password_hash=excluded.password_hash, password_salt=excluded.password_salt`
  ).run(user.id, user.username, user.display_name, user.role, hash, salt, nowIso());
}

export function runSeed(db = getDb()) {
  const ts = nowIso();

  upsertUser(db, { id: 'u_student_a', username: 'student_a', display_name: '小A', role: 'student', password: config.demoPasswords.studentA });
  upsertUser(db, { id: 'u_student_b', username: 'student_b', display_name: '小B', role: 'student', password: config.demoPasswords.studentB });
  upsertUser(db, { id: 'u_parent', username: 'parent', display_name: '家长', role: 'parent', password: config.demoPasswords.parent });

  db.prepare('INSERT OR IGNORE INTO parent_bindings (parent_id, student_id) VALUES (?, ?)').run('u_parent', 'u_student_a');
  db.prepare('INSERT OR IGNORE INTO parent_bindings (parent_id, student_id) VALUES (?, ?)').run('u_parent', 'u_student_b');

  for (const s of SUBJECTS) {
    db.prepare(
      `INSERT INTO subjects (id, name, textbook, sort) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name, textbook=excluded.textbook, sort=excluded.sort`
    ).run(s.id, s.name, s.textbook, s.sort);
  }

  for (const t of TOPICS) {
    db.prepare(
      `INSERT INTO topics (id, subject_id, name, sort) VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET subject_id=excluded.subject_id, name=excluded.name, sort=excluded.sort`
    ).run(t.id, t.subject_id, t.name, t.sort);
  }

  const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
  for (const [topicId, list] of Object.entries(QUESTIONS)) {
    const topic = topicById[topicId];
    if (!topic) throw new Error(`Unknown topic ${topicId}`);
    list.forEach((q, index) => {
      const qid = `q_${topicId}_${index + 1}`;
      db.prepare(
        `INSERT INTO questions (id, subject_id, topic_id, type, stem, options_json, answer, builtin_analysis, difficulty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET subject_id=excluded.subject_id, topic_id=excluded.topic_id,
           type=excluded.type, stem=excluded.stem, options_json=excluded.options_json,
           answer=excluded.answer, builtin_analysis=excluded.builtin_analysis, difficulty=excluded.difficulty`
      ).run(
        qid, topic.subject_id, topicId, q.type, q.stem,
        q.options ? JSON.stringify(q.options) : null,
        q.answer, q.analysis, q.difficulty
      );
    });
  }

  for (const sid of ['u_student_a', 'u_student_b']) {
    db.prepare('INSERT OR IGNORE INTO rewards (student_id, points, badges_json, updated_at) VALUES (?, 0, ?, ?)')
      .run(sid, '[]', ts);
  }

  return {
    users: 3,
    subjects: SUBJECTS.length,
    topics: TOPICS.length,
    questions: Object.values(QUESTIONS).reduce((n, arr) => n + arr.length, 0),
  };
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const summary = runSeed();
  console.log('[seed] 完成:', JSON.stringify(summary));
}
