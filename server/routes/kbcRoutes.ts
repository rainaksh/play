import type express from 'express';
import crypto from 'crypto';

export type KbcQuizMode = 'mixed' | 'gk_live' | 'math_live';

export interface KbcQuestionRecord {
  id: string;
  kind: 'gk' | 'math';
  source: 'live_opentdb' | 'live_trivia_api' | 'live_math_engine' | 'curated_gk';
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  expertHint: string;
}

function decodeHtmlEntities(raw: string): string {
  return String(raw || '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&deg;/g, '°')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&pi;/g, 'π')
    .replace(/&times;/g, '×')
    .replace(/&divide;/g, '÷')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 65536
        ? String.fromCharCode(code)
        : '';
    });
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildNumericOptions(
  correctVal: number,
  deltas: number[],
  unitSuffix = ''
): { options: string[]; correctAnswer: string } {
  const formatVal = (n: number) => `${n}${unitSuffix}`;
  const seen = new Set<string>([formatVal(correctVal)]);
  const wrong: string[] = [];

  for (const d of deltas) {
    const candidate = correctVal + d;
    if (candidate >= 0) {
      const formatted = formatVal(candidate);
      if (!seen.has(formatted)) {
        seen.add(formatted);
        wrong.push(formatted);
      }
    }
    if (wrong.length === 3) break;
  }

  let step = 1;
  while (wrong.length < 3) {
    const candidate = Math.max(1, correctVal + step * 3 + (step % 2 === 0 ? 2 : -1));
    const formatted = formatVal(candidate);
    if (!seen.has(formatted)) {
      seen.add(formatted);
      wrong.push(formatted);
    }
    step += 1;
  }

  const correctAnswer = formatVal(correctVal);
  return {
    correctAnswer,
    options: shuffleArray([correctAnswer, ...wrong]),
  };
}

function generateMathQuestion(
  difficulty: 'easy' | 'medium' | 'hard',
  indexTag: number
): KbcQuestionRecord {
  const id = `kbc_math_${difficulty}_${Date.now()}_${indexTag}_${crypto.randomInt(100, 999)}`;

  if (difficulty === 'easy') {
    const variant = crypto.randomInt(0, 5);
    if (variant === 0) {
      const a = crypto.randomInt(6, 16);
      const b = crypto.randomInt(4, 12);
      const c = crypto.randomInt(10, 45);
      const ans = a * b + c;
      const { options, correctAnswer } = buildNumericOptions(ans, [-10, 10, -4, 6, 12]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · BODMAS',
        difficulty,
        question: `Calculate: ${a} × ${b} + ${c} = ?`,
        options,
        correctAnswer,
        explanation: `BODMAS ke anusaar pehle guna karein: (${a} × ${b}) = ${a * b}, phir + ${c} = ${ans}.`,
        expertHint: `Pehle multiplication (${a} × ${b}) solve karein, phir usme ${c} jodein.`,
      };
    }
    if (variant === 1) {
      const pct = [10, 15, 20, 25, 30, 40][crypto.randomInt(0, 6)];
      const base = [200, 300, 400, 500, 600, 800][crypto.randomInt(0, 6)];
      const ans = Math.round((pct / 100) * base);
      const { options, correctAnswer } = buildNumericOptions(ans, [-20, 20, 40, -15, 30]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Percentage',
        difficulty,
        question: `${base} ka ${pct}% kitna hoga? (What is ${pct}% of ${base}?)`,
        options,
        correctAnswer,
        explanation: `${pct}% of ${base} = (${pct} / 100) × ${base} = ${ans}.`,
        expertHint: `${base} ka 10% hota hai ${base / 10}, uske hisaab se ${pct}% aasaani se nikal aayega.`,
      };
    }
    if (variant === 2) {
      const n1 = crypto.randomInt(11, 21);
      const add = crypto.randomInt(15, 50);
      const ans = n1 * n1 + add;
      const { options, correctAnswer } = buildNumericOptions(ans, [-12, 12, 22, -20, 8]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Squares',
        difficulty,
        question: `Maang nikaalein (Evaluate): ${n1}² + ${add} = ?`,
        options,
        correctAnswer,
        explanation: `${n1}² = ${n1 * n1}, aur ${n1 * n1} + ${add} = ${ans}.`,
        expertHint: `${n1} ko ${n1} se guna karein (${n1 * n1}) aur usme ${add} jodein.`,
      };
    }
    if (variant === 3) {
      const base = crypto.randomInt(12, 35);
      const n1 = base - 6;
      const n2 = base;
      const n3 = base + 6;
      const n4 = base + 12;
      const ans = (n1 + n2 + n3 + n4) / 4;
      const { options, correctAnswer } = buildNumericOptions(ans, [-3, 3, 6, -6, 4]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Averages',
        difficulty,
        question: `In chaar sankhyaon ka ausat (Average) kya hoga: ${n1}, ${n2}, ${n3}, ${n4}?`,
        options,
        correctAnswer,
        explanation: `Kul yog = ${n1 + n2 + n3 + n4}. 4 se bhaag dene par ausat = ${ans}.`,
        expertHint: `Chaaron numbers ko jodkar 4 se divide karein — beech ke do numbers ka madhya bhi yahi hoga.`,
      };
    }
    const diff = crypto.randomInt(4, 11);
    const start = crypto.randomInt(7, 25);
    const seq = [start, start + diff, start + diff * 2, start + diff * 3];
    const ans = start + diff * 4;
    const { options, correctAnswer } = buildNumericOptions(ans, [-diff, diff, 2, -3, 5]);
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Number Series',
      difficulty,
      question: `Agli sankhya chunein (Next number in series): ${seq.join(', ')}, ?`,
      options,
      correctAnswer,
      explanation: `Har kadam par +${diff} joda ja raha hai, isliye ${seq[3]} + ${diff} = ${ans}.`,
      expertHint: `Do lagatar sankhyaon ke beech ka antar (+${diff}) dekhein.`,
    };
  }

  if (difficulty === 'medium') {
    const variant = crypto.randomInt(0, 5);
    if (variant === 0) {
      const cp = [400, 500, 600, 800, 1200, 1500][crypto.randomInt(0, 6)];
      const profitPct = [15, 20, 25, 30][crypto.randomInt(0, 4)];
      const ans = Math.round(cp * (1 + profitPct / 100));
      const { options, correctAnswer } = buildNumericOptions(ans, [-40, 50, 80, -60, 100]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Profit & Loss',
        difficulty,
        question: `Ek item ka Cost Price ${cp} Coins hai. ${profitPct}% Profit ke baad Selling Price kya hoga?`,
        options,
        correctAnswer,
        explanation: `Profit = ${cp} ka ${profitPct}% = ${(cp * profitPct) / 100}. Selling Price = ${cp} + ${(cp * profitPct) / 100} = ${ans}.`,
        expertHint: `${cp} mein uska ${profitPct}% munafa jodein.`,
      };
    }
    if (variant === 1) {
      const speedKmh = [36, 54, 72, 90, 108][crypto.randomInt(0, 5)];
      const ans = (speedKmh * 5) / 18;
      const { options, correctAnswer } = buildNumericOptions(ans, [-5, 5, 10, -3, 4], ' m/s');
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Speed & Time',
        difficulty,
        question: `Ek train ${speedKmh} km/h ki raftaar se chal rahi hai. Meter per second (m/s) mein speed kya hogi?`,
        options,
        correctAnswer,
        explanation: `km/h ko m/s mein badalne ke liye 5/18 se guna karte hain: ${speedKmh} × (5/18) = ${ans} m/s.`,
        expertHint: `Classic formula yaad rakhein: km/h × 5 ÷ 18 = m/s.`,
      };
    }
    if (variant === 2) {
      const p = [2000, 3000, 4000, 5000, 6000][crypto.randomInt(0, 5)];
      const r = [5, 6, 8, 10, 12][crypto.randomInt(0, 5)];
      const t = crypto.randomInt(2, 5);
      const ans = (p * r * t) / 100;
      const { options, correctAnswer } = buildNumericOptions(ans, [-120, 150, 240, -200, 300]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Simple Interest',
        difficulty,
        question: `${p} Coins par ${r}% varshik dar se ${t} saal ka Simple Interest (Sadharan Byaj) kitna hoga?`,
        options,
        correctAnswer,
        explanation: `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ${ans}.`,
        expertHint: `(Mool dhan × Dar × Samay) ÷ 100 lagayein.`,
      };
    }
    if (variant === 3) {
      const a = crypto.randomInt(2, 6);
      const b = crypto.randomInt(a + 1, 9);
      const mult = crypto.randomInt(40, 120);
      const total = (a + b) * mult;
      const ans = b * mult;
      const { options, correctAnswer } = buildNumericOptions(ans, [-mult, mult, 60, -80, 120]);
      return {
        id,
        kind: 'math',
        source: 'live_math_engine',
        category: 'Math Live · Ratio & Share',
        difficulty,
        question: `${total} Coins ko ${a}:${b} ke anupat (Ratio) mein baanta gaya. Bada hissa (Larger share) kitna hoga?`,
        options,
        correctAnswer,
        explanation: `Kul bhag = ${a} + ${b} = ${a + b}. Ek bhag = ${total} ÷ ${a + b} = ${mult}. Bada hissa = ${b} × ${mult} = ${ans}.`,
        expertHint: `${total} ko (${a} + ${b}) se divide karein aur ${b} se guna karein.`,
      };
    }
    const xVal = crypto.randomInt(4, 19);
    const coeff = crypto.randomInt(3, 8);
    const sub = crypto.randomInt(5, 21);
    const rhs = coeff * xVal - sub;
    const { options, correctAnswer } = buildNumericOptions(xVal, [-2, 2, 4, -3, 5]);
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Algebra',
      difficulty,
      question: `Hal karein (Solve for x): ${coeff}x − ${sub} = ${rhs}`,
      options,
      correctAnswer,
      explanation: `${coeff}x = ${rhs} + ${sub} = ${rhs + sub} ⇒ x = ${rhs + sub} ÷ ${coeff} = ${xVal}.`,
      expertHint: `${sub} ko right side le jaakar jodein, phir ${coeff} se divide karein.`,
    };
  }

  // HARD (Q9 - Q12)
  const variant = crypto.randomInt(0, 5);
  if (variant === 0) {
    const triples: Array<[number, number, number]> = [
      [5, 12, 13],
      [6, 8, 10],
      [8, 15, 17],
      [9, 12, 15],
      [7, 24, 25],
    ];
    const [a, b, c] = triples[crypto.randomInt(0, triples.length)];
    const { options, correctAnswer } = buildNumericOptions(c, [-2, 2, 4, -1, 6]);
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Geometry',
      difficulty,
      question: `Ek Right-Angled Triangle ki do bhujaayein ${a} cm aur ${b} cm hain. Hypotenuse (Karn) ki lambai kya hogi?`,
      options,
      correctAnswer,
      explanation: `Pythagoras: √(${a}² + ${b}²) = √(${a * a} + ${b * b}) = √${c * c} = ${c}.`,
      expertHint: `Pythagoras theorem √(a² + b²) lagayein.`,
    };
  }
  if (variant === 1) {
    const pairs: Array<[number, number, number]> = [
      [10, 15, 6],
      [12, 24, 8],
      [15, 30, 10],
      [20, 30, 12],
      [24, 40, 15],
    ];
    const [d1, d2, together] = pairs[crypto.randomInt(0, pairs.length)];
    const { options, correctAnswer } = buildNumericOptions(together, [-2, 2, 4, 6, -3], ' days');
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Time & Work',
      difficulty,
      question: `A ek kaam ${d1} din mein aur B wahi kaam ${d2} din mein karta hai. Dono milkar kitne din mein poora karenge?`,
      options,
      correctAnswer,
      explanation: `Formula: (A × B) / (A + B) = (${d1} × ${d2}) / (${d1} + ${d2}) = ${together} days.`,
      expertHint: `Shortcut (A × B) ÷ (A + B) ka upyog karein.`,
    };
  }
  if (variant === 2) {
    const start = crypto.randomInt(2, 6);
    const s1 = start;
    const s2 = s1 * 2 + 1;
    const s3 = s2 * 2 + 1;
    const s4 = s3 * 2 + 1;
    const ans = s4 * 2 + 1;
    const { options, correctAnswer } = buildNumericOptions(ans, [-4, 4, 8, -8, 12]);
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Logic Series',
      difficulty,
      question: `Pattern pehchanein (Find next term): ${s1}, ${s2}, ${s3}, ${s4}, ?`,
      options,
      correctAnswer,
      explanation: `Har agla number (pichla × 2 + 1) hai: ${s4} × 2 + 1 = ${ans}.`,
      expertHint: `Har term ko 2 se guna karke +1 jodne ka pattern dekhein.`,
    };
  }
  if (variant === 3) {
    const rates: Array<[number, number, number]> = [
      [20, 10, 8],
      [25, 20, 0],
      [30, 10, 17],
      [40, 25, 5],
      [50, 20, 20],
    ];
    const [inc, dec, net] = rates[crypto.randomInt(0, rates.length)];
    const { options, correctAnswer } = buildNumericOptions(net, [-4, 5, 10, 8, -2], '%');
    return {
      id,
      kind: 'math',
      source: 'live_math_engine',
      category: 'Math Live · Successive %',
      difficulty,
      question: `Ek player ka score pehle ${inc}% badhta hai aur phir ${dec}% ghat-ta hai. Kul net badlav (Net Gain %) kitna hoga?`,
      options,
      correctAnswer,
      explanation: `Net % = +${inc} − ${dec} − (${inc}×${dec})/100 = ${inc - dec} − ${(inc * dec) / 100} = ${net}%.`,
      expertHint: `Successive percentage formula: a - b - (ab/100) lagayein.`,
    };
  }
  const n = crypto.randomInt(8, 17);
  const ans = n * n;
  const { options, correctAnswer } = buildNumericOptions(ans, [-n, n, 12, -16, 20]);
  return {
    id,
    kind: 'math',
    source: 'live_math_engine',
    category: 'Math Live · Number Theory',
    difficulty,
    question: `Pratham ${n} odd sankhyaon (1 + 3 + 5 + ... up to ${n} terms) ka kul yog (Sum) kya hoga?`,
    options,
    correctAnswer,
    explanation: `First N odd numbers ka sum hamesha N² hota hai: ${n}² = ${ans}.`,
    expertHint: `1 se shuru hone wali pehli N odd sankhyaon ka sum N² hota hai.`,
  };
}

const CURATED_GK_BANK: Array<Omit<KbcQuestionRecord, 'id' | 'source' | 'kind'>> = [
  {
    category: 'India Heritage & GK',
    difficulty: 'easy',
    question: 'Bharat ka Rashtriya Gaan "Jana Gana Mana" kisne likha tha?',
    options: ['Rabindranath Tagore', 'Bankim Chandra Chatterjee', 'Sarojini Naidu', 'Subhas Chandra Bose'],
    correctAnswer: 'Rabindranath Tagore',
    explanation: 'Rabindranath Tagore ne 1911 mein Jana Gana Mana ki rachna ki thi.',
    expertHint: 'Inhe 1913 mein Gitanjali ke liye Nobel Prize bhi mila tha.',
  },
  {
    category: 'Space & Science',
    difficulty: 'easy',
    question: 'Chandrayaan-3 ne Chandrama ke kis hisse par safalta-purvak soft landing ki thi?',
    options: ['South Pole (Dakshin Dhruv)', 'North Pole', 'Mare Tranquillitatis', 'Equatorial Rim'],
    correctAnswer: 'South Pole (Dakshin Dhruv)',
    explanation: '23 August 2023 ko Bharat Moon ke South Pole par land karne wala pehla desh bana.',
    expertHint: 'ISRO ka yeh mission lunar south region par paani ke sanket khojne gaya tha.',
  },
  {
    category: 'World Geography',
    difficulty: 'easy',
    question: 'Saur Mandal (Solar System) ka sabse bada grah (Largest Planet) kaun sa hai?',
    options: ['Jupiter (Brihaspati)', 'Saturn (Shani)', 'Neptune', 'Mars (Mangal)'],
    correctAnswer: 'Jupiter (Brihaspati)',
    explanation: 'Jupiter saur mandal ka sabse bada gas giant grah hai.',
    expertHint: 'Is grah par mashhoor Great Red Spot bhi sthit hai.',
  },
  {
    category: 'Indian Sports',
    difficulty: 'easy',
    question: 'Olympics mein Athletics mein Bharat ke liye pehla Gold Medal kisne jeeta?',
    options: ['Neeraj Chopra', 'Abhinav Bindra', 'Milkha Singh', 'P.V. Sindhu'],
    correctAnswer: 'Neeraj Chopra',
    explanation: 'Tokyo 2020 Olympics mein Neeraj Chopra ne Javelin Throw mein Gold jeeta.',
    expertHint: 'Yeh khiladi Javelin Throw (Bhala Fek) se jude hain.',
  },
  {
    category: 'Science & Physics',
    difficulty: 'medium',
    question: 'Prakash (Light) ko Surya se Prithvi tak pahunchne mein lagbhag kitna samay lagta hai?',
    options: ['8 minute 20 second', '2 minute 10 second', '24 minute', '45 second'],
    correctAnswer: '8 minute 20 second',
    explanation: 'Surya aur Prithvi ke beech 15 crore km ki doori light ~500 seconds (8m 20s) mein tay karti hai.',
    expertHint: 'Yeh samay lagbhag 500 seconds ke kareeb hota hai.',
  },
  {
    category: 'Indian Constitution',
    difficulty: 'medium',
    question: 'Bharatiya Samvidhan (Indian Constitution) ke Drafting Committee ke Chairman kaun the?',
    options: ['Dr. B.R. Ambedkar', 'Dr. Rajendra Prasad', 'Sardar Patel', 'Jawaharlal Nehru'],
    correctAnswer: 'Dr. B.R. Ambedkar',
    explanation: 'Dr. Bhimrao Ramji Ambedkar Drafting Committee ke adhyaksh the.',
    expertHint: 'Unhe Bharatiya Samvidhan ka shilpkar (Architect) kaha jata hai.',
  },
  {
    category: 'Computing & Tech',
    difficulty: 'medium',
    question: 'CPU ke andar ALU ka poora roop (Full Form) kya hota hai?',
    options: [
      'Arithmetic Logic Unit',
      'Advanced Link Utility',
      'Array Loading Unit',
      'Automated Linear User',
    ],
    correctAnswer: 'Arithmetic Logic Unit',
    explanation: 'ALU computer processor ke andar ganit aur logical faisle karta hai.',
    expertHint: 'Yeh mathematics aur logical operations handle karne wali unit hai.',
  },
  {
    category: 'World Geography',
    difficulty: 'medium',
    question: 'Duniya ki sabse gehri samudri khaai (Deepest Ocean Trench) kaun si hai?',
    options: ['Mariana Trench', 'Java Trench', 'Puerto Rico Trench', 'Tonga Trench'],
    correctAnswer: 'Mariana Trench',
    explanation: 'Pacific Ocean mein sthit Mariana Trench ka Challenger Deep lagbhag 10,984 meter gehra hai.',
    expertHint: 'Yeh Pacific Ocean mein Philippines ke paas sthit hai.',
  },
  {
    category: 'History & Nobel',
    difficulty: 'hard',
    question: 'Physics ke liye Nobel Puraskar paane wale pehle Bharatiya aur Asian vaigyanik kaun the?',
    options: ['C.V. Raman', 'Satyendra Nath Bose', 'Homi J. Bhabha', 'Subrahmanyan Chandrasekhar'],
    correctAnswer: 'C.V. Raman',
    explanation: '1930 mein Raman Effect ki khoj ke liye Sir C.V. Raman ko Nobel Prize mila.',
    expertHint: 'Har saal 28 February ko unki khoj ke samman mein National Science Day manaya jata hai.',
  },
  {
    category: 'Chemistry & Elements',
    difficulty: 'hard',
    question: 'Kis dhatu (Metal) ka rasayanik pratik (Chemical Symbol) "W" hota hai?',
    options: ['Tungsten', 'Wolframite Alloy', 'Bismuth', 'Titanium'],
    correctAnswer: 'Tungsten',
    explanation: 'Tungsten ka purana naam Wolfram tha, jiske kaaran iska symbol "W" rakha gaya.',
    expertHint: 'Bulb ke filament banane mein isi high-melting-point metal ka use hota hai.',
  },
  {
    category: 'Indian Astronomy',
    difficulty: 'hard',
    question: 'ISRO ke pehle Solar Mission Aditya-L1 mein "L1" kya darshata hai?',
    options: ['Lagrange Point 1', 'Lunar Orbit 1', 'Low Altitude 1', 'Laser Link 1'],
    correctAnswer: 'Lagrange Point 1',
    explanation: 'Aditya-L1 Sun-Earth system ke Lagrange Point 1 ke halo orbit mein sthapit hai.',
    expertHint: 'Yeh gravitational balance points Italian-French mathematician ke naam par hain.',
  },
  {
    category: 'Global Economics & Institutions',
    difficulty: 'hard',
    question: 'International Court of Justice (ICJ) ka mukhyalay (Headquarters) kis shahar mein hai?',
    options: ['The Hague', 'Geneva', 'Vienna', 'New York'],
    correctAnswer: 'The Hague',
    explanation: 'ICJ Netherlands ke The Hague shahar ke Peace Palace mein sthit hai.',
    expertHint: 'Yeh Netherlands desh ka ek pramukh international nyayik shahar hai.',
  },
];

async function fetchLiveOpenTdb(limit = 16): Promise<KbcQuestionRecord[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(`https://opentdb.com/api.php?amount=${limit}&type=multiple`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      response_code?: number;
      results?: Array<{
        category: string;
        difficulty: string;
        question: string;
        correct_answer: string;
        incorrect_answers: string[];
      }>;
    };
    if (data.response_code !== 0 || !Array.isArray(data.results)) return [];
    return data.results.map((item, idx) => {
      const correct = decodeHtmlEntities(item.correct_answer);
      const wrong = item.incorrect_answers.map((x) => decodeHtmlEntities(x));
      const diff: 'easy' | 'medium' | 'hard' =
        item.difficulty === 'hard'
          ? 'hard'
          : item.difficulty === 'medium'
          ? 'medium'
          : 'easy';
      const category = decodeHtmlEntities(item.category);
      return {
        id: `kbc_otdb_${Date.now()}_${idx}_${crypto.randomInt(100, 999)}`,
        kind: 'gk',
        source: 'live_opentdb',
        category,
        difficulty: diff,
        question: decodeHtmlEntities(item.question),
        options: shuffleArray([correct, ...wrong]),
        correctAnswer: correct,
        explanation: `Live OpenTDB Verified Answer (${category}): ${correct}.`,
        expertHint: `Yeh prashn ${category} (${diff}) vishay se hai — vikalpon mein sabse satik naam/tathya chunein.`,
      };
    });
  } catch {
    return [];
  }
}

async function fetchLiveTriviaApiV2(limit = 14): Promise<KbcQuestionRecord[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(`https://the-trivia-api.com/v2/questions?limit=${limit}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return [];
    const data = (await resp.json()) as Array<{
      id: string;
      category: string;
      difficulty: string;
      question?: { text?: string };
      correctAnswer: string;
      incorrectAnswers: string[];
    }>;
    if (!Array.isArray(data)) return [];
    return data
      .filter((item) => item.question?.text && item.correctAnswer && Array.isArray(item.incorrectAnswers))
      .map((item, idx) => {
        const diff: 'easy' | 'medium' | 'hard' =
          item.difficulty === 'hard'
            ? 'hard'
            : item.difficulty === 'medium'
            ? 'medium'
            : 'easy';
        const category = decodeHtmlEntities(item.category.replace(/_/g, ' '));
        const correct = decodeHtmlEntities(item.correctAnswer);
        return {
          id: `kbc_tapi_${Date.now()}_${idx}_${crypto.randomInt(100, 999)}`,
          kind: 'gk',
          source: 'live_trivia_api',
          category,
          difficulty: diff,
          question: decodeHtmlEntities(item.question?.text || ''),
          options: shuffleArray([correct, ...item.incorrectAnswers.slice(0, 3).map(decodeHtmlEntities)]),
          correctAnswer: correct,
          explanation: `Live Trivia API Verified (${category}): ${correct}.`,
          expertHint: `Vishay "${category}" ke adhar par galat vikalpon ko hata kar sahi jawab chunein.`,
        };
      });
  } catch {
    return [];
  }
}

function takeByDifficulty(
  pool: KbcQuestionRecord[],
  diff: 'easy' | 'medium' | 'hard',
  usedTexts: Set<string>
): KbcQuestionRecord | null {
  const exactIdx = pool.findIndex(
    (q) => q.difficulty === diff && !usedTexts.has(q.question.toLowerCase())
  );
  if (exactIdx !== -1) {
    const [picked] = pool.splice(exactIdx, 1);
    usedTexts.add(picked.question.toLowerCase());
    return picked;
  }
  const anyIdx = pool.findIndex((q) => !usedTexts.has(q.question.toLowerCase()));
  if (anyIdx !== -1) {
    const [picked] = pool.splice(anyIdx, 1);
    usedTexts.add(picked.question.toLowerCase());
    return { ...picked, difficulty: diff };
  }
  return null;
}

export function registerKbcRoutes(app: express.Express) {
  app.get('/api/games/kbc-quiz', async (req, res) => {
    const rawMode = String(req.query.mode || 'mixed').trim();
    const mode: KbcQuizMode =
      rawMode === 'gk_live' || rawMode === 'math_live' ? rawMode : 'mixed';

    let gkPool: KbcQuestionRecord[] = [];
    if (mode !== 'math_live') {
      const [otdb, tapi] = await Promise.all([
        fetchLiveOpenTdb(16),
        fetchLiveTriviaApiV2(14),
      ]);
      gkPool = shuffleArray([...otdb, ...tapi]);
      const curatedPool: KbcQuestionRecord[] = shuffleArray(CURATED_GK_BANK).map((item, idx) => ({
        ...item,
        id: `kbc_cur_${Date.now()}_${idx}`,
        kind: 'gk',
        source: 'curated_gk',
        options: shuffleArray(item.options),
      }));
      gkPool.push(...curatedPool);
    }

    const usedTexts = new Set<string>();
    const ladderSchedule: Array<'easy' | 'medium' | 'hard'> = [
      'easy',
      'easy',
      'easy',
      'easy',
      'medium',
      'medium',
      'medium',
      'medium',
      'hard',
      'hard',
      'hard',
      'hard',
    ];

    const questions: KbcQuestionRecord[] = ladderSchedule.map((diff, idx) => {
      if (mode === 'math_live') {
        return generateMathQuestion(diff, idx);
      }
      if (mode === 'gk_live') {
        return (
          takeByDifficulty(gkPool, diff, usedTexts) ||
          generateMathQuestion(diff, idx)
        );
      }
      // Mixed KBC Ladder: Alternating Live GK & Live Math (Q3, Q5, Q7, Q10, Q11 Math; rest Live GK)
      const isMathSlot = idx === 2 || idx === 4 || idx === 6 || idx === 9 || idx === 10;
      if (isMathSlot) {
        return generateMathQuestion(diff, idx);
      }
      return (
        takeByDifficulty(gkPool, diff, usedTexts) ||
        generateMathQuestion(diff, idx)
      );
    });

    const backupQuestions: KbcQuestionRecord[] = (['easy', 'medium', 'hard'] as const).map(
      (diff, idx) => {
        if (mode === 'math_live') {
          return generateMathQuestion(diff, 100 + idx);
        }
        return (
          takeByDifficulty(gkPool, diff, usedTexts) ||
          generateMathQuestion(diff, 100 + idx)
        );
      }
    );

    const liveApiCount = questions.filter(
      (q) => q.source === 'live_opentdb' || q.source === 'live_trivia_api'
    ).length;
    const mathGeneratedCount = questions.filter((q) => q.kind === 'math').length;
    const gkCount = questions.filter((q) => q.kind === 'gk').length;

    const sources = new Set<string>();
    if (liveApiCount > 0) sources.add('Live OpenTDB & Trivia API');
    if (mathGeneratedCount > 0) sources.add('Live Math Engine');
    if (sources.size === 0) sources.add('Curated KBC GK Deck');

    return res.json({
      mode,
      questions,
      backupQuestions,
      liveStats: {
        liveApiCount,
        mathGeneratedCount,
        gkCount,
        sourceSummary: Array.from(sources).join(' + '),
      },
      fetchedAt: new Date().toISOString(),
    });
  });
}
