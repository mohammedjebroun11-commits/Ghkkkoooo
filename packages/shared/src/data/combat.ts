import type { CombatLesson, CombatSection, FitnessLevel } from '../types';

export const COMBAT_SECTIONS: CombatSection[] = [
  { id: 'boxing', nameAr: 'الملاكمة', nameEn: 'Boxing', emoji: '🥊', focusAr: 'اللكمات، الحركة، الدفاع بالوجه والجسم', focusEn: 'Punches, footwork, head & body defense' },
  { id: 'kickboxing', nameAr: 'الكيك بوكسينغ', nameEn: 'Kickboxing', emoji: '🦵', focusAr: 'دمج اللكمات مع الركلات', focusEn: 'Punches combined with kicks' },
  { id: 'muay_thai', nameAr: 'المواي تاي', nameEn: 'Muay Thai', emoji: '👑', focusAr: 'فن الأطراف الثمانية: ركلات، أكتاف، رُكب', focusEn: 'The art of 8 limbs: kicks, elbows, knees' },
  { id: 'self_defense', nameAr: 'الدفاع عن النفس', nameEn: 'Self-Defense', emoji: '🛡️', focusAr: 'الهروب والوعي والحد من الضرر', focusEn: 'Escapes, awareness, harm reduction' },
  { id: 'combat_fitness', nameAr: 'اللياقة القتالية', nameEn: 'Combat Fitness', emoji: '🔥', focusAr: 'قوة وتحمل خاصة للمقاتلين', focusEn: 'Fighter strength & conditioning' },
  { id: 'speed_reaction', nameAr: 'السرعة ورد الفعل', nameEn: 'Speed & Reaction', emoji: '⚡', focusAr: 'سرعة اليد والعين واتخاذ القرار', focusEn: 'Hand speed, reaction time, decision making' },
  { id: 'footwork', nameAr: 'القدمين والتوازن', nameEn: 'Footwork & Balance', emoji: '👟', focusAr: 'الحركة، الزوايا، الثبات', focusEn: 'Movement, angles, stability' },
  { id: 'bag_shadow', nameAr: 'الكيس والظل', nameEn: 'Bag & Shadow', emoji: '🎯', focusAr: 'برامج التدريب على الكيس وتمرين الظل', focusEn: 'Heavy bag and shadowboxing programs' },
];

interface LessonSeed {
  id: string;
  level: FitnessLevel;
  ar: string; en: string;
  sAr: string; sEn: string;
  dAr: string[]; dEn: string[];
  min: number;
}

const L = (sectionId: string, seeds: LessonSeed[]): CombatLesson[] =>
  seeds.map((s, i) => ({
    id: `${sectionId}_${s.id}`,
    sectionId,
    order: i + 1,
    level: s.level,
    nameAr: s.ar,
    nameEn: s.en,
    summaryAr: s.sAr,
    summaryEn: s.sEn,
    drillsAr: s.dAr,
    drillsEn: s.dEn,
    durationMin: s.min,
    safetyAr: 'أحِمْ يداك بالرباط دائماً، ابدأ بقوة أقل، وتوقف عند ألم مفاجئ أو دوار. لا تُطبق الحركات على أي شخص خارج تدريب متفق عليه ومُراقَب.',
    safetyEn: 'Always wrap your hands, start with lower intensity, and stop on sudden pain or dizziness. Never apply techniques on anyone outside a consensual, supervised training context.',
  }));

export const COMBAT_LESSONS: CombatLesson[] = [
  ...L('boxing', [
    { id: 'stance', level: 'beginner', ar: 'الوقفة الأساسية', en: 'Basic Stance', sAr: 'الأساس الذي يُبنى عليه كل شيء: توازن، حماية، جاهزية.', sEn: 'The base for everything: balance, protection, readiness.', dAr: ['الوقفة الأورثوكس (يسار للأمام)', 'ثني الركبتين قليلاً وتوزيع الوزن', 'رفع اليدين لحماية الوجه', 'التنفس والاسترخاء في الكتفين'], dEn: ['Orthodox stance', 'Knees slightly bent, weight distribution', 'Hands up protecting the face', 'Breathe, relax shoulders'], min: 10 },
    { id: 'jab', level: 'beginner', ar: 'اللكمة المستقيمة (جاب)', en: 'The Jab', sAr: 'أهم لكمة: مسافة، قياس، وبدء الهجوم.', sEn: 'The most important punch: range, measure, and attack starter.', dAr: ['دفع من القدم الخلفية', 'تمديد اليد مع دوران الكتف', 'العودة فوراً للحماية', '3× 60 ثانية تكرار أمام المرآة'], dEn: ['Push off rear foot', 'Extend with shoulder rotation', 'Return to guard immediately', '3 × 60s reps in front of a mirror'], min: 15 },
    { id: 'cross', level: 'beginner', ar: 'اللكمة المستقيمة القوية (كروس)', en: 'The Cross', sAr: 'القوة تأتي من الأرض عبر الورك.', sEn: 'Power comes from the ground through the hip.', dAr: ['تدوير القدم الخلفية والورك', 'اللكمة الخطية المستقيمة', 'الجاب ثم الكروس (1-2)', '3× 90 ثانية'], dEn: ['Rotate rear foot and hip', 'Straight linear punch', 'Jab then cross (1-2)', '3 × 90s'], min: 15 },
    { id: 'hook', level: 'intermediate', ar: 'اللكمة الجانبية (هوك)', en: 'The Hook', sAr: 'زوايا الجانب بثبات المعصم.', sEn: 'Side angles with a locked wrist.', dAr: ['دوران القدم الأمامية', 'زاوية 90 درجة في الكوع', 'ثبات المعصم والقبضة', 'دمج 1-2-3'], dEn: ['Pivot front foot', '90° elbow angle', 'Solid wrist and fist', 'Combine 1-2-3'], min: 15 },
    { id: 'defense', level: 'intermediate', ar: 'الدفاع: الصد والانزلاق', en: 'Defense: Blocks & Slips', sAr: 'أفضل هجوم يبدأ بدفاع جيد.', sEn: 'The best offense starts with good defense.', dAr: ['صد بالقفازات', 'انزلاق الرأس يميناً ويساراً', 'التوازن أثناء الحركة', 'شراكة تدريب آمنة بسرعة منخفضة'], dEn: ['Glove blocks', 'Head slips left/right', 'Balance while moving', 'Partner drills at low speed only'], min: 20 },
    { id: 'combo', level: 'advanced', ar: 'توليفات متقدمة', en: 'Advanced Combos', sAr: 'ربط اللكمات بالحركة والزوايا.', sEn: 'Linking punches with movement and angles.', dAr: ['1-2-خروج بزاوية', '1-2-3-2', 'العمل على الكيس بجولات 3 دقائق', '3 جولات راحة دقيقة'], dEn: ['1-2 with angle exit', '1-2-3-2', '3-minute bag rounds', '3 rounds, 1 min rest'], min: 30 },
  ]),
  ...L('kickboxing', [
    { id: 'kick_basic', level: 'beginner', ar: 'الركلة الدائرية الأساسية', en: 'Basic Round Kick', sAr: 'الركلة بدوران الورك وليس من الركبة فقط.', sEn: 'Kick with hip rotation, not just the knee.', dAr: ['تدوير القدم الداعمة', 'تأرجح الساق كالسوط', 'العودة للوقفة', '20 تكرار لكل ساق'], dEn: ['Pivot support foot', 'Swing the leg like a whip', 'Return to stance', '20 reps each leg'], min: 15 },
    { id: 'punch_kick', level: 'intermediate', ar: 'دمج اليد والقدم', en: 'Punch–Kick Combinations', sAr: 'الانتقال السلس بين اللكمات والركلات.', sEn: 'Smooth transitions between punches and kicks.', dAr: ['جاب-كروس-ركلة', 'الحفاظ على الوقفة بعد الركلة', 'الشادوبوكسينغ 3 جولات'], dEn: ['Jab-cross-kick', 'Recover stance after the kick', '3 rounds shadow kickboxing'], min: 20 },
    { id: 'low_kick', level: 'intermediate', ar: 'الركلة المنخفضة', en: 'Low Kick', sAr: 'استهداف الساق بزاوية منخفضة.', sEn: 'Targeting the leg with a low angle.', dAr: ['الزاوية 45 درجة', 'الساق كالمضرب على الكرة', 'تمرين على الكيس المنخفض'], dEn: ['45° angle', 'Leg swings like a bat', 'Drill on a low target'], min: 15 },
    { id: 'kb_spar_prep', level: 'advanced', ar: 'التحضير للسَبار', en: 'Sparring Prep', sAr: 'مسافات، توقيت، ودفع/استقبال.', sEn: 'Ranges, timing, give and take.', dAr: ['جولات لمس خفيف بموافقة الطرفين', 'أدوات حماية إلزامية', 'ضوابط صارمة للقوة'], dEn: ['Light touch rounds with mutual consent', 'Mandatory protective gear', 'Strict power control'], min: 30 },
  ]),
  ...L('muay_thai', [
    { id: 'mt_stance', level: 'beginner', ar: 'وقفة المواي تاي', en: 'Muay Thai Stance', sAr: 'وقفة أوسع وأكثر تناسباً للركلات.', sEn: 'A wider stance that suits kicking.', dAr: ['توزيع الوزن على وسط القدم', 'اليدان مرتفعتان', 'حركة خطوة-خطوة'], dEn: ['Weight mid-foot', 'High guard', 'Step-and-slide movement'], min: 10 },
    { id: 'teep', level: 'beginner', ar: 'الركلة الدافعة (تيب)', en: 'The Teep (Push Kick)', sAr: 'مسافة وسيطرة لا إيذاء.', sEn: 'Range control, not damage.', dAr: ['رفع الركبة', 'دفع بالكعب', 'العودة للتوازن', '3× 20 لكل ساق'], dEn: ['Knee up', 'Push with the heel', 'Recover balance', '3 × 20 each leg'], min: 12 },
    { id: 'knee', level: 'intermediate', ar: 'الرُكبة', en: 'Knee Strikes', sAr: 'الرُكبة في المسافة القريبة.', sEn: 'Knees for close range.', dAr: ['قبضة العنق (تدريباً على الكيس)', 'سحب الورك', 'رُكبة مستقيمة ومائلة'], dEn: ['Plum grip (drilled on the bag)', 'Hip pull', 'Straight and diagonal knees'], min: 15 },
    { id: 'elbow', level: 'advanced', ar: 'الأكتاف', en: 'Elbow Strikes', sAr: 'قوة قريبة عالية الخطورة — تدريب بالسرعة فقط.', sEn: 'Close-range power — speed drills only.', dAr: ['الكوع الأفقي والقطري', 'على الكيس فقط', 'بدون تطبيق على شريك'], dEn: ['Horizontal and diagonal elbows', 'Bag only', 'Never on a partner'], min: 15 },
    { id: 'clinch', level: 'advanced', ar: 'الكليتش (العناق القتالي)', en: 'Clinch Basics', sAr: 'التحكم في المسافة القريبة بأمان.', sEn: 'Safe close-range control.', dAr: ['تمارين توازن', 'إبعاد رأس الشريك بلطف بسرعة منخفضة', 'توقيت الخروج'], dEn: ['Balance drills', 'Gentle low-speed head positioning with partner', 'Exit timing'], min: 20 },
  ]),
  ...L('self_defense', [
    { id: 'awareness', level: 'beginner', ar: 'الوعي وتجنب الخطر', en: 'Awareness & Avoidance', sAr: 'أفضل دفاع هو ألا تكون هناك.', sEn: 'The best defense is not being there.', dAr: ['قراءة المحيط', 'مسافات آمنة', 'الصوت الحازم والحدود الواضحة'], dEn: ['Situational awareness', 'Safe distances', 'Firm voice and boundaries'], min: 10 },
    { id: 'wrist_escape', level: 'beginner', ar: 'التحرر من القبضة', en: 'Wrist Escapes', sAr: 'التحرر من الإمساك بالمعصم.', sEn: 'Escaping a wrist grab.', dAr: ['الحركة باتجاه الإبهام', 'استخدام الجسم لا القوة', 'الخلفية ثم الهروب'], dEn: ['Move toward the thumb', 'Use body mechanics, not force', 'Break grip, then leave'], min: 12 },
    { id: 'bearhug', level: 'intermediate', ar: 'التحرر من العناق الخلفي', en: 'Rear Bear-Hug Escape', sAr: 'تثبيت القاعدة ثم الإنزال.', sEn: 'Drop your base, then break the hold.', dAr: ['إنزال الوزن', 'تبعيد الأكتاف', 'الدوران والهروب'], dEn: ['Drop weight', 'Widen shoulders', 'Turn and escape'], min: 12 },
    { id: 'ground_getup', level: 'intermediate', ar: 'الوقوف من الأرض بأمان', en: 'Safe Ground Get-Up', sAr: 'النهوض مهارة حماية أساسية.', sEn: 'Getting up is a core safety skill.', dAr: ['الحارس التقني', 'الحماية بالساق', 'النهوض بزاوية'], dEn: ['Technical stand-up', 'Kick for protection', 'Angle your get-up'], min: 15 },
    { id: 'law_ethics', level: 'advanced', ar: 'القانون والأخلاق', en: 'Law & Ethics', sAr: 'التناسب والضرورة والهروب أولاً.', sEn: 'Proportionality, necessity, escape first.', dAr: ['متى تتدخل ومتى تنسحب', 'الحد من الضرر', 'المسؤولية القانونية'], dEn: ['When to engage vs disengage', 'Harm minimization', 'Legal responsibility'], min: 10 },
  ]),
  ...L('combat_fitness', [
    { id: 'cf_circuit', level: 'beginner', ar: 'دائرة لياقة قتالية', en: 'Fighter Circuit', sAr: 'قوة وتحمل بأنماط حركة قتالية.', sEn: 'Strength and endurance with fight patterns.', dAr: ['سكوات 20', 'ضغط 15', 'جامب روب 60 ثانية', 'بلانك 45 ثانية — 3 جولات'], dEn: ['20 squats', '15 push-ups', '60s jump rope', '45s plank — 3 rounds'], min: 25 },
    { id: 'cf_power', level: 'intermediate', ar: 'القوة الانفجارية', en: 'Explosive Power', sAr: 'مدفعة الحركة للقوة القتالية.', sEn: 'Ballistic work for fight power.', dAr: ['قفز الصندوق الآمن', 'رمي كرة دوارة', 'مدفعة الضغط'], dEn: ['Safe box jumps', 'Medicine-ball throws', 'Clap push-up progression'], min: 25 },
    { id: 'cf_conditioning', level: 'advanced', ar: 'تأهيل الجولات', en: 'Round Conditioning', sAr: 'تحمل جولات 3 دقائق براحة دقيقة.', sEn: '3-minute rounds with 1-minute rests.', dAr: ['5 جولات: ظل/كيس/برپ/سكوات/عالي الركبة', 'التحكم في التنفس'], dEn: ['5 rounds: shadow/bag/burpees/squats/high knees', 'Breathe with control'], min: 25 },
  ]),
  ...L('speed_reaction', [
    { id: 'sr_hand', level: 'beginner', ar: 'سرعة اليد', en: 'Hand Speed', sAr: 'سرعة بدون فقدان الشكل.', sEn: 'Speed without losing form.', dAr: ['جاب أقصى سرعة 15 ثانية × 5', 'قياس عدد اللكمات', 'الحفاظ على الحماية'], dEn: ['Max-speed jab 15s × 5', 'Count punches', 'Keep the guard'], min: 12 },
    { id: 'sr_reaction', level: 'intermediate', ar: 'رد الفعل البصري', en: 'Visual Reaction', sAr: 'قراءة الإشارة والاستجابة.', sEn: 'Read the cue, respond fast.', dAr: ['تمرين النقاط الملونة', 'شريك يظهر إشارة وتستجيب', 'تدريج السرعة'], dEn: ['Colored-cue drills', 'Partner shows a signal, you respond', 'Progressive speed'], min: 15 },
    { id: 'sr_decision', level: 'advanced', ar: 'اتخاذ القرار', en: 'Decision Making', sAr: 'اختيار الهجوم/الدفاع في لحظة.', sEn: 'Choosing attack/defense in a split second.', dAr: ['لعبة الهجوم/الدفاع بالمكالمات', 'قراءة الكتف قبل اليد'], dEn: ['Call-out attack/defense game', 'Read the shoulder before the hand'], min: 15 },
  ]),
  ...L('footwork', [
    { id: 'fw_step', level: 'beginner', ar: 'الخطوة الأساسية', en: 'Basic Step', sAr: 'لا تتقاطع القدمان أبداً.', sEn: 'Feet never cross.', dAr: ['خطوة دفع-سحب', 'الحفاظ على المسافة', '50 تكرار بالاتجاهات'], dEn: ['Push-step, drag-step', 'Maintain range', '50 reps each direction'], min: 10 },
    { id: 'fw_pivot', level: 'intermediate', ar: 'الالتفاف (بِفوت)', en: 'Pivoting', sAr: 'الخروج بالزاوية لا بالتراجع.', sEn: 'Exit by angle, not by backing up.', dAr: ['التفاف على القدم الأمامية 45°/90°', 'دمج الالتفاف مع الجاب'], dEn: ['45°/90° pivots on lead foot', 'Combine pivot with jab'], min: 12 },
    { id: 'fw_balance', level: 'intermediate', ar: 'التوازن', en: 'Balance', sAr: 'ثبات أثناء الحركة.', sEn: 'Stability in motion.', dAr: ['وقفة بساق واحدة', 'تمارين سطح غير مستقر', 'الحركة مع الحماية'], dEn: ['Single-leg holds', 'Unstable-surface work', 'Move while keeping guard'], min: 12 },
  ]),
  ...L('bag_shadow', [
    { id: 'bs_shadow', level: 'beginner', ar: 'تمرين الظل', en: 'Shadowboxing', sAr: 'خصمك الوهمي: تقنية ومواقف.', sEn: 'Your imaginary opponent: technique and situations.', dAr: ['3 جولات × 2 دقيقة', 'التركيز على الشكل لا القوة', 'المرآة لضبط الوضع'], dEn: ['3 × 2-min rounds', 'Form over power', 'Mirror for posture checks'], min: 12 },
    { id: 'bag_basics', level: 'beginner', ar: 'أساسيات الكيس', en: 'Heavy Bag Basics', sAr: 'القوة مع حماية المعصم والكتف.', sEn: 'Power while protecting wrist and shoulder. Never bag without wraps and gloves.', dAr: ['رباط اليد والقفازات إلزامي', 'لكمات متتالية لا فردية', 'الحركة حول الكيس'], dEn: ['Wraps and gloves mandatory', 'Punch in combinations, not singles', 'Move around the bag'], min: 15 },
    { id: 'bag_rounds', level: 'intermediate', ar: 'جولات الكيس', en: 'Bag Rounds', sAr: 'برنامج جولات متدرج.', sEn: 'Progressive round program.', dAr: ['جولة لكمات', 'جولة ركلات', 'جولة خلط + خروج بزاوية'], dEn: ['Punch round', 'Kick round', 'Mixed round with angle exits'], min: 20 },
    { id: 'bag_advanced', level: 'advanced', ar: 'كيس متقدم: توقيت وتعب', en: 'Advanced Bag: Timing & Fatigue', sAr: 'التقنية تحت التعب.', sEn: 'Technique under fatigue.', dAr: ['جولة برپ + كيس', 'الحفاظ على الحماية في آخر 30 ثانية'], dEn: ['Burpee + bag rounds', 'Guard held in the last 30 seconds'], min: 25 },
  ]),
];

export function lessonsBySection(sectionId: string): CombatLesson[] {
  return COMBAT_LESSONS.filter((l) => l.sectionId === sectionId).sort((a, b) => a.order - b.order);
}

export function lessonById(id: string): CombatLesson | undefined {
  return COMBAT_LESSONS.find((l) => l.id === id);
}
