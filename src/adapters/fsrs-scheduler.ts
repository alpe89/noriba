import { createEmptyCard, fsrs, Rating, State, type Card, type Grade as FsrsGrade } from 'ts-fsrs'
import type { CardState, Grade } from '../domain/types.ts'
import type { Scheduler } from '../ports/index.ts'

const RATING: Record<Grade, FsrsGrade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
}
const STATE = { learning: State.Learning, review: State.Review, relearning: State.Relearning }

const toFsrs = (c: CardState): Card => ({
  due: new Date(c.due),
  stability: c.stability,
  difficulty: c.difficulty,
  elapsed_days: 0,
  scheduled_days: c.scheduledDays,
  learning_steps: c.learningSteps,
  reps: c.reps,
  lapses: c.lapses,
  state: STATE[c.phase],
  last_review: new Date(c.lastReview),
})

export function createFsrsScheduler(): Scheduler {
  const engine = fsrs({ request_retention: 0.9, enable_fuzz: true, maximum_interval: 365 })
  return {
    review(id, previous, grade, now) {
      const at = new Date(now)
      const { card } = engine.next(previous ? toFsrs(previous) : createEmptyCard(at), at, RATING[grade])
      return {
        id,
        introducedAt: previous?.introducedAt ?? now,
        due: card.due.getTime(),
        stability: card.stability,
        difficulty: card.difficulty,
        scheduledDays: card.scheduled_days,
        learningSteps: card.learning_steps,
        reps: card.reps,
        lapses: card.lapses,
        phase: card.state === State.Review ? 'review' : card.state === State.Relearning ? 'relearning' : 'learning',
        lastReview: now,
      }
    },
  }
}
