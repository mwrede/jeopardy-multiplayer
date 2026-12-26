export type GameStatus = 'lobby' | 'active' | 'round_end' | 'final_jeopardy' | 'finished'

export type GamePhase =
  | 'lobby'
  | 'game_voting'
  | 'board_selection'
  | 'clue_reading'
  | 'buzz_window'
  | 'player_answering'
  /** Unlimited-buzzer mode: everyone who buzzed answers at once, on their own. */
  | 'open_answering'
  /** A beat to show the room a wrong answer before the buzzers come back. */
  | 'answer_wrong'
  | 'daily_double_wager'
  | 'daily_double_answering'
  | 'clue_result'
  | 'round_end'
  | 'final_category'
  | 'final_wager'
  | 'final_clue'
  | 'final_answering'
  | 'final_reveal'
  | 'game_over'

export interface Game {
  id: string
  room_code: string
  status: GameStatus
  current_round: number
  current_clue_id: string | null
  current_player_id: string | null
  phase: GamePhase
  buzz_window_open: boolean
  buzz_window_start: string | null
  /** Duration of the CURRENT buzz window. Reopened windows are shorter. Null = use settings. */
  buzz_window_ms?: number | null
  settings: GameSettings
  created_at: string
  updated_at: string
  final_category_name: string | null
  final_clue_text: string | null
  final_answer: string | null
  is_public: boolean
  vote_options: Array<{ sourceGameId: number; title: string; airDate: string | null; season: string }> | null
  vote_deadline: string | null
  rematch_room_code: string | null
}

export type GameLength = 'full' | 'half' | 'rapid'

/**
 * party       — board on a shared screen, players buzz on phones
 * multiplayer — everyone on their own device, board and all
 * host        — a human host runs the board and judges; players see only a
 *               buzzer, and the clue only once the host opens it
 */
export type GameMode = 'party' | 'multiplayer' | 'host'

export interface GameSettings {
  mode: 'casual' | 'strict'
  judgment: 'ai' | 'voting'
  gameMode: GameMode
  gameLength: GameLength
  reading_period_ms: number
  buzz_window_ms: number
  answer_time_ms: number
  daily_double_answer_ms: number
  /**
   * How long the player who uncovered a Daily Double has to name a wager.
   * Without one the board simply stopped: nothing but that player's own
   * typing could move the game on, so a phone that died on a Daily Double
   * ended the game for the room.
   */
  daily_double_wager_ms?: number
  final_answer_ms: number
  /** How long to lock in a Final Jeopardy wager before the round moves on. */
  final_wager_ms?: number
  /**
   * UNLIMITED BUZZER. Off = the show's rule: fastest buzz wins the clue and
   * everyone else is locked out. On = the buzzer stops being a race. Everyone
   * who rings in answers, on their own, and every correct answer scores full
   * value — so a clue can pay several people at once and the game stops being
   * about thumb speed. You still buzz, and your time is still recorded.
   */
  unlimitedBuzzer?: boolean
  /**
   * How long to keep collecting buzzes after the FIRST one lands before
   * picking a winner. Exists because phones don't all arm at the same instant:
   * one that missed the realtime push and armed off the 2s poll sends its buzz
   * seconds later than the rest, and without a collection window its (possibly
   * faster) reaction never gets compared at all. Raise it if the room still
   * feels unfair, lower it if resolution feels sluggish.
   */
  buzz_collect_ms?: number
}

/**
 * FINAL JEOPARDY'S TWO CLOCKS.
 *
 * The show gives 30 seconds of think music to write an answer on a card, and
 * a whole commercial break to settle on a wager. This isn't the show: the
 * wager has to be read, reasoned about and typed on a phone, and so does the
 * answer. Both ran on 30 seconds, and both were short.
 *
 * Nothing is lost by being generous. Both phases end the moment everyone has
 * locked in (see useFinalAutoAdvance), so these are ceilings for the slowest
 * person in the room, not a wait everyone sits through.
 */
export const FINAL_WAGER_MS = 60000
export const FINAL_ANSWER_MS = 60000

/**
 * PARTY MODE GETS LONGER CLOCKS.
 *
 * With the board on a TV, the clue is across the room and the answer is typed
 * on a phone: people read it off the screen, talk it over, look down, and
 * type. A minute kept running out on rooms that were still mid-thought. On
 * your own device the clue is under your thumbs and a minute is plenty, so
 * the other modes keep it.
 *
 * Still only ceilings — both phases end as soon as everyone has locked in.
 */
export const PARTY_FINAL_WAGER_MS = 90000
export const PARTY_FINAL_ANSWER_MS = 120000

const isParty = (settings?: Partial<GameSettings> | null) => settings?.gameMode === 'party'

/**
 * The wager clock for a game, never shorter than the current floor.
 *
 * `Math.max` rather than a plain fallback because these durations have never
 * been settable: whatever sits in a game's settings is just the default
 * frozen at the moment that row was created, so it carries no intent to
 * honour. Without the floor, raising the number here would only reach games
 * created afterwards, and every game already in play would keep the old
 * 30 seconds. A game that somehow asks for longer still gets longer.
 */
export function finalWagerMs(settings?: Partial<GameSettings> | null): number {
  const floor = isParty(settings) ? PARTY_FINAL_WAGER_MS : FINAL_WAGER_MS
  return Math.max(floor, settings?.final_wager_ms ?? 0)
}

/** The answer clock for a game, never shorter than the current floor. */
export function finalAnswerMs(settings?: Partial<GameSettings> | null): number {
  const floor = isParty(settings) ? PARTY_FINAL_ANSWER_MS : FINAL_ANSWER_MS
  return Math.max(floor, settings?.final_answer_ms ?? 0)
}

export const GAME_LENGTH_CONFIG: Record<GameLength, {
  categories: number
  cluesPerCat: number
  values1: number[]
  values2: number[]
  dd1: number
  dd2: number
}> = {
  full:  { categories: 6, cluesPerCat: 5, values1: [200, 400, 600, 800, 1000], values2: [400, 800, 1200, 1600, 2000], dd1: 1, dd2: 2 },
  half:  { categories: 6, cluesPerCat: 3, values1: [200, 400, 600],            values2: [400, 800, 1200],              dd1: 1, dd2: 1 },
  rapid: { categories: 3, cluesPerCat: 3, values1: [200, 400, 600],            values2: [400, 800, 1200],              dd1: 1, dd2: 1 },
}

export const DEFAULT_CASUAL_SETTINGS: GameSettings = {
  mode: 'casual',
  judgment: 'ai',
  gameMode: 'party',
  gameLength: 'full',
  // 0 = compute per-clue based on question length + TTS. Casual/party mode
  // reads each clue aloud on the TV; the buzzer opens when the voice ends.
  reading_period_ms: 0,
  buzz_window_ms: 10000,
  answer_time_ms: 20000,
  daily_double_answer_ms: 20000,
  daily_double_wager_ms: 20000,
  final_answer_ms: FINAL_ANSWER_MS,
  final_wager_ms: FINAL_WAGER_MS,
  unlimitedBuzzer: false,
  buzz_collect_ms: 1200,
}

// Game search result for browsing J-Archive games
export interface GameSearchResult {
  game_id_source: number
  game_title: string
  air_date: string | null
  player1: string
  player2: string
  player3: string
  season: string
  clue_count: number
}

// Structured filters for game search
export interface GameSearchFilters {
  query?: string       // free text search (title, notes, player names)
  season?: string      // exact season match
  notesFilter?: string // ilike filter on notes field (for tournament types)
  dateFrom?: string    // YYYY-MM-DD
  dateTo?: string      // YYYY-MM-DD
  page?: number
  limit?: number
}

export const DEFAULT_STRICT_SETTINGS: GameSettings = {
  mode: 'strict',
  judgment: 'ai',
  gameMode: 'party',
  gameLength: 'full',
  reading_period_ms: 3000,
  buzz_window_ms: 10000,
  answer_time_ms: 20000,
  daily_double_answer_ms: 20000,
  daily_double_wager_ms: 20000,
  final_answer_ms: FINAL_ANSWER_MS,
  final_wager_ms: FINAL_WAGER_MS,
  unlimitedBuzzer: false,
  buzz_collect_ms: 1200,
}

export interface Player {
  id: string
  game_id: string
  name: string
  score: number
  is_connected: boolean
  join_order: number
  latency_ms: number | null
  is_ready: boolean
  is_creator: boolean
  vote_choice: number | null
  final_wager: number | null
  final_answer: string | null
  final_correct: boolean | null
}

export interface Category {
  id: string
  game_id: string
  name: string
  round_number: number
  position: number
}

export interface Clue {
  id: string
  category_id: string
  value: number
  question: string
  answer: string
  is_daily_double: boolean
  is_answered: boolean
  answered_by: string | null
  answered_correct: boolean | null
  /** Year this clue originally aired; null for custom boards and until
   *  supabase-migration-clue-source-year.sql has been run. */
  source_year?: number | null
}

export interface Buzz {
  id: string
  game_id: string
  clue_id: string
  player_id: string
  server_timestamp: string
  client_timestamp: number | null
  latency_offset: number | null
  adjusted_time: string | null
  /** Time from the buzzer arming on that player's device to them pressing it. */
  reaction_ms: number | null
  is_winner: boolean
  answer: string | null
  is_correct: boolean | null
}

// Realtime event types
export type RealtimeEvent =
  | { type: 'game_state'; payload: Partial<Game> }
  | { type: 'player_joined'; payload: Player }
  | { type: 'player_ready'; payload: { player_id: string; is_ready: boolean } }
  | { type: 'clue_selected'; payload: { clue_id: string; clue: Clue; is_daily_double: boolean } }
  | { type: 'buzz_window_open'; payload: { clue_id: string; deadline: string } }
  | { type: 'buzz_winner'; payload: { player_id: string; player_name: string } }
  | { type: 'buzz_lockout'; payload: { player_id: string; duration_ms: number } }
  | { type: 'answer_result'; payload: { player_id: string; answer: string; correct: boolean; score_change: number; new_score: number } }
  | { type: 'clue_timeout'; payload: { clue_id: string; correct_answer: string } }
  | { type: 'score_update'; payload: { players: Pick<Player, 'id' | 'score'>[] } }
  | { type: 'turn_change'; payload: { player_id: string } }
  | { type: 'daily_double'; payload: { player_id: string } }
  | { type: 'wager_confirmed'; payload: { player_id: string; wager: number } }
  | { type: 'final_category'; payload: { category_name: string } }
  | { type: 'final_clue'; payload: { question: string } }
  | { type: 'final_reveal'; payload: { player_id: string; answer: string; wager: number; correct: boolean; new_score: number } }
  | { type: 'game_over'; payload: { rankings: { player_id: string; name: string; score: number; rank: number }[] } }
  | { type: 'timer_sync'; payload: { timer_name: string; remaining_ms: number } }
  | { type: 'player_disconnected'; payload: { player_id: string } }
  | { type: 'player_reconnected'; payload: { player_id: string } }

// Board representation for the UI
export interface BoardCell {
  clue_id: string
  value: number
  is_answered: boolean
  is_daily_double: boolean // only known server-side until selected
}

export interface BoardColumn {
  category: Category
  cells: BoardCell[]
}

export type Board = BoardColumn[]

// Custom board builder types
export interface CustomClue {
  question: string
  answer: string
  value: number
  isDailyDouble?: boolean
}

export interface CustomCategory {
  name: string
  clues: CustomClue[]
}

export interface CustomRound {
  categories: CustomCategory[]
}

export interface CustomBoard {
  rounds: CustomRound[]
  finalJeopardy?: {
    categoryName: string
    question: string
    answer: string
  }
}
