import { PASSAGE_LIBRARY, type LibraryPassage } from '../data/passages';
import { buildAdaptivePassage } from './scoring';
import type { DifficultyLevel, PracticeCategory, TypingPassage } from '../types/game';

/**
 * Stateful Passage Manager that remembers recently used passage IDs during a session,
 * avoids repeats until the filtered pool is exhausted, reshuffles cleanly, and
 * enforces that Reset never immediately reloads the same passage.
 */
export class PassageManager {
  private usedIds: Set<string> = new Set();
  private lastId: string | null = null;

  public getUsedIds(): string[] {
    return Array.from(this.usedIds);
  }

  public clearHistory(): void {
    this.usedIds.clear();
    this.lastId = null;
  }

  public selectNext(options: {
    category: PracticeCategory | 'race';
    difficulty?: DifficultyLevel;
    durationSeconds?: number;
    excludeId?: string | null;
    customText?: string;
    passageId?: string;
    charMistakeCounts?: Record<string, number>;
    rng?: () => number;
  }): TypingPassage {
    const rng = options.rng || Math.random;

    if (options.category === 'custom' && options.customText && options.customText.trim().length >= 10) {
      return {
        id: 'custom-passage',
        title: 'Custom Text Session',
        category: 'custom',
        difficulty: 'custom',
        text: options.customText.trim().replace(/\s+/g, ' '),
      };
    }

    if (options.category === 'adaptive') {
      return buildAdaptivePassage(options.charMistakeCounts);
    }

    if (options.passageId) {
      const exact = PASSAGE_LIBRARY.find((p) => p.id === options.passageId);
      if (exact) {
        this.recordUsed(exact.id);
        return this.toTypingPassage(exact);
      }
    }

    // 1. Filter pool by category
    let categoryPool = PASSAGE_LIBRARY.filter((p) =>
      p.practiceCategories.includes(options.category),
    );
    if (categoryPool.length === 0) {
      categoryPool = PASSAGE_LIBRARY.filter((p) => p.practiceCategories.includes('race'));
    }

    // 2. Match length/difficulty tier when enough passages exist
    const preferredPool = this.filterByDifficultyAndDuration(
      categoryPool,
      options.difficulty,
      options.durationSeconds,
    );
    const activePool = preferredPool.length >= 3 ? preferredPool : categoryPool;

    const exclude = options.excludeId ?? this.lastId;

    // 3. Remove already-used passages and the immediate excludeId
    let candidates = activePool.filter((p) => !this.usedIds.has(p.id) && p.id !== exclude);

    // 4. Fallback to full category pool unused items before reshuffling
    if (candidates.length === 0) {
      candidates = categoryPool.filter((p) => !this.usedIds.has(p.id) && p.id !== exclude);
    }

    // 5. Pool exhausted: reshuffle by clearing usedIds for this pool while still excluding lastId
    if (candidates.length === 0) {
      for (const p of categoryPool) {
        this.usedIds.delete(p.id);
      }
      candidates = activePool.filter((p) => p.id !== exclude);
      if (candidates.length === 0) {
        candidates = categoryPool.filter((p) => p.id !== exclude);
      }
      if (candidates.length === 0) {
        candidates = categoryPool;
      }
    }

    const picked = candidates[Math.floor(rng() * candidates.length)];
    this.recordUsed(picked.id);
    return this.toTypingPassage(picked);
  }

  /**
   * Builds a non-repeating ordered sequence of passages for continuous races or multiplayer sync.
   */
  public buildSequence(options: {
    count: number;
    category: PracticeCategory | 'race';
    difficulty?: DifficultyLevel;
    durationSeconds?: number;
    excludeFirstId?: string | null;
    customText?: string;
    charMistakeCounts?: Record<string, number>;
    rng?: () => number;
  }): TypingPassage[] {
    const seq: TypingPassage[] = [];
    let exclude = options.excludeFirstId ?? this.lastId;
    for (let i = 0; i < options.count; i++) {
      const next = this.selectNext({
        category: options.category,
        difficulty: options.difficulty,
        durationSeconds: options.durationSeconds,
        excludeId: exclude,
        customText: options.customText,
        charMistakeCounts: options.charMistakeCounts,
        rng: options.rng,
      });
      seq.push(next);
      exclude = next.id;
    }
    return seq;
  }

  private filterByDifficultyAndDuration(
    pool: LibraryPassage[],
    difficulty?: DifficultyLevel,
    durationSeconds?: number,
  ): LibraryPassage[] {
    if (!difficulty && !durationSeconds) return pool;

    return pool.filter((p) => {
      if (durationSeconds && durationSeconds <= 20) {
        return p.lengthTier === 'short' || p.lengthTier === 'medium';
      }
      if (difficulty === 'beginner' || difficulty === 'easy') {
        return p.difficulty === 'beginner' || p.difficulty === 'easy' || p.lengthTier !== 'long';
      }
      if (difficulty === 'hard' || difficulty === 'expert') {
        return p.difficulty !== 'beginner';
      }
      return true;
    });
  }

  private recordUsed(id: string): void {
    this.usedIds.add(id);
    this.lastId = id;
  }

  private toTypingPassage(p: LibraryPassage): TypingPassage {
    return {
      id: p.id,
      title: p.title,
      category: p.practiceCategories[0] || 'race',
      difficulty: p.difficulty,
      text: p.text,
    };
  }
}

export const sessionPassageManager = new PassageManager();
