'use client'

import { useEffect, useState } from 'react'
import type { Player } from '@/types/game'
import { hostSetFinalRuling, hostSetScore } from '@/lib/game-api'

/**
 * The operator's last word on one player's score, for the end-of-game screens
 * on the shared display.
 *
 * Two tools, because there are two kinds of fix. The ruling buttons overturn
 * Final Jeopardy — "they got it" / "they didn't" — and move the score by the
 * wager for you. The box takes a typed total for everything else.
 *
 * These sit on a screen the whole room can see, so they only render once the
 * person at the laptop has asked for them (see the Adjust scores toggle).
 */
export function HostScoreControls({ player, showRuling }: { player: Player; showRuling: boolean }) {
  const [draft, setDraft] = useState(String(player.score))
  const [focused, setFocused] = useState(false)
  const [busy, setBusy] = useState(false)

  // Follow the live score unless the operator is mid-type.
  useEffect(() => {
    if (!focused) setDraft(String(player.score))
  }, [player.score, focused])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try { await fn() } catch (e) { console.warn('[display] score edit failed:', e) }
    setBusy(false)
  }

  const commit = () => {
    const parsed = parseInt(draft.replace(/[^0-9-]/g, ''), 10)
    if (isNaN(parsed)) { setDraft(String(player.score)); return }
    if (parsed !== player.score) run(() => hostSetScore(player.id, parsed))
  }

  const rulingBtn = (correct: boolean) => {
    const on = player.final_correct === correct
    return (
      <button
        type="button"
        disabled={busy}
        aria-pressed={on}
        onClick={() => run(() => hostSetFinalRuling(player.id, correct))}
        className={`rounded-lg border px-4 py-2 text-base font-bold transition-colors disabled:opacity-50 ${
          on
            ? correct
              ? 'border-green-400 bg-green-600/40 text-white'
              : 'border-red-400 bg-red-600/40 text-white'
            : 'border-white/20 bg-white/5 text-white/70 hover:bg-white/10'
        }`}
      >
        {correct ? '✓ Got it' : '✗ Didn’t'}
      </button>
    )
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-3">
      {showRuling && (
        <div className="flex items-center gap-2" role="group" aria-label={`Final Jeopardy ruling for ${player.name}`}>
          <span className="text-xs uppercase tracking-wider text-white/50">Final</span>
          {rulingBtn(true)}
          {rulingBtn(false)}
        </div>
      )}
      <label className="flex items-center gap-2">
        <span className="text-xs uppercase tracking-wider text-white/50">Score $</span>
        <input
          type="text"
          inputMode="numeric"
          value={draft}
          disabled={busy}
          aria-label={`Score for ${player.name}`}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => { setFocused(true); e.target.select() }}
          onBlur={() => { setFocused(false); commit() }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
          className="w-32 rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-right text-lg font-bold tabular-nums text-white focus:border-jeopardy-gold focus:outline-none"
        />
      </label>
    </div>
  )
}

/** The toggle that brings the controls up. Quiet on purpose: it's for one person. */
export function AdjustScoresToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className="rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-base font-semibold text-white/70 hover:bg-white/10 hover:text-white"
    >
      {on ? 'Done adjusting' : 'Adjust scores'}
    </button>
  )
}
