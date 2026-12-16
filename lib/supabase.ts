import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://swvpnkugndyjhegceodo.supabase.co';
const supabaseAnonKey = 'sb_publishable_bqqJ54I67hNWt3oHYbjjHw_3Hs3d8M4';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface ChallengeDay {
  day_number: number;
  date_label: string | null;
  episode_number: number;
  episode_title: string;
  episode_watched: boolean;
  episode_phrases: { phrase: string; meaning: string }[];
  journal_note: string;
  is_frozen: boolean;
}

export interface GrammarUnit {
  id: number;
  day_number: number;
  unit_number: number;
  title: string;
  notes: string;
  is_completed: boolean;
}

export interface VocabWord {
  id: string;
  day_number: number;
  word: string;
  translation: string;
  example: string;
  mnemonic: string;
  level: string;
  category: string;
  is_verb: boolean;
  v2: string;
  v3: string;
  learned: boolean;
  learned_at: string | null;
  correct_streak: number;
  sr_level: number;
  next_review: string;
  review_count: number;
  wrong_count: number;
  type_wrong_count: number;
  verb_wrong_count: number;
}
