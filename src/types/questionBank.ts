export type QuestionCategory = 'product-facts' | 'sales-angles' | 'objection-handling' | 'roleplay' | 'suitability' | 'compliance' | 'advisory-skills' | 'closing';
export type BankType = 'study' | 'exam';

export interface QuestionBankQuestion {
  id: string;
  product_slug: string;
  bank_type: BankType;
  category: QuestionCategory;
  question: string;
  options: string[];
  correct_answer: number;
  explanation: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

// Shape used by existing quiz/study components
export interface QuizQuestion {
  id?: string;              // question_bank_questions.id, populated when questions come from DB
  question: string;
  options: string[];
  correct: number;
  explanation: string;
  category: QuestionCategory;
}

export const PRODUCT_SLUGS = [
  'pro-achiever',
  'platinum-wealth-venture',
  'healthshield-gold-max',
  'pro-lifetime-protector',
  'solitaire-pa',
  'ultimate-critical-cover',
  'guaranteed-protect-plus',
  'smart-goal-10',
  'smart-flexi-growth',
  'smart-flexi-rewards-ii',
  'smart-wealth-builder',
  'retirement-saver',
  'platinum-gift-for-life-plus-sgd',
  'platinum-gift-for-life-plus-usd',
  'platinum-infinite-wealth-usd',
  'invest-easy',
  'wealth-venture',
  'elite-secure-income',
  'platinum-retirement-elite',
  'platinum-wealth-elite-2',
  'platinum-wealth-legacy',
  'centurion-pa',
  'hospital-income',
  'pay-protector',
  'premier-disability-cover',
  'secure-flexi-term',
  'mum2baby',
] as const;

export const PRODUCT_LABELS: Record<string, string> = {
  'pro-achiever': 'Pro Achiever',
  'platinum-wealth-venture': 'Platinum Wealth Venture',
  'healthshield-gold-max': 'HealthShield Gold Max',
  'pro-lifetime-protector': 'Pro Lifetime Protector',
  'solitaire-pa': 'Solitaire PA',
  'ultimate-critical-cover': 'Ultimate Critical Cover',
  'guaranteed-protect-plus': 'Guaranteed Protect Plus',
  'smart-goal-10': 'Smart Goal 10',
  'smart-flexi-growth': 'Smart Flexi Growth',
  'smart-flexi-rewards-ii': 'Smart Flexi Rewards II',
  'smart-wealth-builder': 'Smart Wealth Builder',
  'retirement-saver': 'Retirement Saver',
  'platinum-gift-for-life-plus-sgd': 'Platinum Gift for Life Plus (SGD)',
  'platinum-gift-for-life-plus-usd': 'Platinum Gift for Life Plus (USD)',
  'platinum-infinite-wealth-usd': 'Platinum Infinite Wealth (USD)',
  'invest-easy': 'Invest Easy',
  'wealth-venture': 'Wealth Venture',
  'elite-secure-income': 'Elite Secure Income',
  'platinum-retirement-elite': 'Platinum Retirement Elite',
  'platinum-wealth-elite-2': 'Platinum Wealth Elite 2.0',
  'platinum-wealth-legacy': 'Platinum Wealth Legacy',
  'centurion-pa': 'Centurion PA',
  'hospital-income': 'Hospital Income',
  'pay-protector': 'Pay Protector',
  'premier-disability-cover': 'Premier Disability Cover',
  'secure-flexi-term': 'Secure Flexi Term',
  'mum2baby': 'Mum2Baby',
};

export const CATEGORY_LABELS: Record<QuestionCategory, string> = {
  'product-facts': 'Product Facts',
  'sales-angles': 'Sales Angles',
  'objection-handling': 'Objection Handling',
  roleplay: 'Roleplay',
  suitability: 'Suitability',
  compliance: 'Compliance',
  'advisory-skills': 'Advisory Skills',
  closing: 'Closing',
};

export function dbRowToQuizQuestion(row: QuestionBankQuestion): QuizQuestion {
  return {
    id: row.id,
    question: row.question,
    options: row.options,
    correct: row.correct_answer,
    explanation: row.explanation,
    category: row.category,
  };
}
