/**
 * Typed lesson-block dispatch (Phase 3 WS6, spec §11.3). Every block type the
 * server's `LESSON_BLOCK_TYPES` (`server/domains/learning/types.ts`) can send
 * has a renderer + a payload shape (`lessonBlockPayloads.ts`); an
 * unrecognized `blockType`, or a payload that fails its shape check, renders
 * `UnknownBlock` and logs instead of throwing — a bad block must not crash
 * the whole lesson.
 */
import type { z } from 'zod';
import type { LessonBlock } from '../../../contracts/api/learning';
import { JourneyReading } from './JourneyReading';
import { Icon } from '../Icon';
import { Button } from '../ui';
import { AnswerFeedback } from '../ui/AnswerFeedback';
import { AnswerOption } from '../ui/AnswerOption';
import { cx } from '../ui/cx';
import {
  CharacterCardBlock,
  FillBlankBlock,
  Kicker,
  LessonVerdict,
  MatchPairsBlock,
  MemoryVerseBlock,
  OrderEventsBlock,
  RevealBlock,
  ScenarioBlock,
  TrueFalseBlock,
} from './InteractiveBlocks';
import { MapBlock } from '../maps/MapBlock';
import { MapTaskBlock } from '../maps/MapTaskBlock';
import { MemoryPairsBlock, SpotErrorBlock, VerseBuilderBlock } from './GameBlocks';
import { BranchBlock, ComparisonBlock, DialogueBlock, PlacesMapBlock, TimelineBlock } from './StoryBlocks';
import { useBlockState } from './lessonAnswersContext';
import { useOptionalMotionCapabilities } from '../motion/MotionProvider';
import { resolveAssetSrc } from './interactiveBlockUtils';
import { LESSON_BLOCK_PAYLOAD_SCHEMAS, type questionPayload } from './lessonBlockPayloads';
import styles from './LessonBlockRenderer.module.css';

function logUnknownBlock(block: LessonBlock, reason: string): void {
  console.warn(`[LessonBlockRenderer] block ${block.id} (type "${block.blockType}") ${reason} — rendering fallback`);
}

function UnknownBlock() {
  return (
    <div className={styles.unknown} role="note">
      Цей елемент уроку тимчасово недоступний.
    </div>
  );
}

function QuestionBlock({
  blockId,
  payload,
  rich,
}: {
  blockId: string;
  payload: z.infer<typeof questionPayload>;
  rich?: boolean;
}) {
  const graded = payload.correctIndex !== undefined;
  const [selected, setSelected] = useBlockState<number | null>(blockId, null, (state) => ({
    done: state !== null,
    correct: state === null || !graded ? null : state === payload.correctIndex,
  }));

  return (
    <div className={styles.question}>
      {rich && <Kicker icon="target">Перевір себе</Kicker>}
      <p className={styles.prompt}>{payload.prompt}</p>
      <div className={styles.options}>
        {payload.options.map((option, index) => {
          let visualState: 'idle' | 'selected' | 'correct' | 'wrong' = 'idle';
          if (selected !== null && graded) {
            if (index === payload.correctIndex) visualState = 'correct';
            else if (index === selected) visualState = 'wrong';
          } else if (index === selected) {
            visualState = 'selected';
          }
          // After the answer only the choice and the right option stay.
          if (rich && graded && selected !== null && visualState === 'idle') return null;
          return (
            <AnswerOption
              key={option}
              visualState={visualState}
              disabled={selected !== null}
              onClick={() => setSelected(index)}
              className={rich ? styles.lessonOption : undefined}
            >
              {option}
            </AnswerOption>
          );
        })}
      </div>
      {selected !== null && graded &&
        (rich ? (
          <LessonVerdict
            tone={selected === payload.correctIndex ? 'correct' : 'wrong'}
            title={selected === payload.correctIndex ? 'Вірно' : 'Не зовсім'}
          >
            {payload.explanation && <p className={styles.verdictExplanation}>{payload.explanation}</p>}
          </LessonVerdict>
        ) : (
          <AnswerFeedback correct={selected === payload.correctIndex} explanation={payload.explanation} />
        ))}
      {rich && selected !== null && graded && selected !== payload.correctIndex && (
        <Button variant="tertiary" onClick={() => setSelected(null)}>Спробувати ще раз</Button>
      )}
    </div>
  );
}

type PayloadOf<T extends keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS> = z.infer<(typeof LESSON_BLOCK_PAYLOAD_SCHEMAS)[T]>;

function BlockByType({
  blockId,
  blockType,
  payload,
  richBlocks,
}: {
  blockId: string;
  blockType: keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS;
  payload: unknown;
  richBlocks?: boolean;
}) {
  // An <img> cannot see the app's motion setting, so «name.anim.svg» has a
  // still twin «name.svg» next to it.
  const calm = useOptionalMotionCapabilities()?.effectiveIntensity === 'minimal';
  switch (blockType) {
    case 'heading':
      return <h2 className={styles.heading}>{(payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.heading>).text}</h2>;
    case 'text':
      return <p className={styles.text}>{(payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.text>).text}</p>;
    case 'scripture': {
      const { reference, translation, text, isParaphrase, reading } = payload as z.infer<
        typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.scripture
      >;
      if (richBlocks && reading && isParaphrase) {
        return <JourneyReading key={reference} reference={reference} reading={reading} retelling={text} />;
      }
      return (
        <blockquote className={richBlocks ? styles.scriptureParchment : styles.scripture}>
          <p className={styles.scriptureText}>{text}</p>
          <footer className={styles.scriptureMeta}>
            <cite>{reference}</cite>
            <span className={styles.translation}>{translation}</span>
            {isParaphrase && <span className={styles.paraphraseTag}>переказ</span>}
          </footer>
        </blockquote>
      );
    }
    case 'explanation': {
      const { text } = payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.explanation>;
      if (richBlocks) {
        return (
          <div className={styles.insight}>
            <span className={styles.insightIcon}>
              <Icon name="star" size={17} />
            </span>
            <div className={styles.insightBody}>
              <p className={styles.insightKicker}>Інсайт</p>
              <p className={styles.insightText}>{text}</p>
            </div>
          </div>
        );
      }
      return <p className={styles.explanation}>{text}</p>;
    }
    case 'glossary': {
      const { term, definition } = payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.glossary>;
      if (richBlocks) {
        return (
          <dl className={cx(styles.glossary, styles.aside)}>
            <Kicker icon="book-open">Слово</Kicker>
            <dt>{term}</dt>
            <dd>{definition}</dd>
          </dl>
        );
      }
      return (
        <dl className={styles.glossary}>
          <dt>{term}</dt>
          <dd>{definition}</dd>
        </dl>
      );
    }
    case 'image': {
      const { src, alt, caption, width, height } = payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.image>;
      return (
        <figure className={styles.image}>
          <img
            src={resolveAssetSrc(calm ? src.replace(/\.anim\.svg$/, '.svg') : src)}
            alt={alt}
            width={width}
            height={height}
            // Real ratio when known; otherwise the CSS default (16/9) still
            // reserves a box so the image can never cause layout shift.
            style={width && height ? { aspectRatio: `${width} / ${height}` } : undefined}
            loading="lazy"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      );
    }
    case 'reflection': {
      const { prompt } = payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.reflection>;
      if (richBlocks) {
        // WS1 T5: a question to think over, not small grey italics.
        return (
          <aside className={styles.think}>
            <Kicker icon="sparkles">Подумай</Kicker>
            <p className={styles.thinkText}>{prompt}</p>
          </aside>
        );
      }
      return <p className={styles.reflection}>{prompt}</p>;
    }
    case 'question':
      return <QuestionBlock blockId={blockId} payload={payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.question>} rich={richBlocks} />;
    case 'summary': {
      const { text } = payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.summary>;
      if (richBlocks) {
        // WS1 T5: the lesson's takeaway gets its own surface and label.
        return (
          <aside className={styles.aside}>
            <Kicker icon="star">Що запам'ятати</Kicker>
            <p className={styles.summary}>{text}</p>
          </aside>
        );
      }
      return <p className={styles.summary}>{text}</p>;
    }
    case 'next_step':
      return <p className={styles.nextStep}>{(payload as z.infer<typeof LESSON_BLOCK_PAYLOAD_SCHEMAS.next_step>).text}</p>;
    case 'true_false':
      return <TrueFalseBlock blockId={blockId} payload={payload as PayloadOf<'true_false'>} rich={richBlocks} />;
    case 'order_events':
      return <OrderEventsBlock blockId={blockId} payload={payload as PayloadOf<'order_events'>} rich={richBlocks} />;
    case 'fill_blank':
      return <FillBlankBlock blockId={blockId} payload={payload as PayloadOf<'fill_blank'>} rich={richBlocks} />;
    case 'match_pairs':
      return <MatchPairsBlock blockId={blockId} payload={payload as PayloadOf<'match_pairs'>} rich={richBlocks} />;
    case 'reveal':
      return <RevealBlock blockId={blockId} payload={payload as PayloadOf<'reveal'>} rich={richBlocks} />;
    case 'scenario':
      return <ScenarioBlock blockId={blockId} payload={payload as PayloadOf<'scenario'>} rich={richBlocks} />;
    case 'character_card':
      return <CharacterCardBlock blockId={blockId} payload={payload as PayloadOf<'character_card'>} rich={richBlocks} />;
    case 'memory_verse':
      return <MemoryVerseBlock blockId={blockId} payload={payload as PayloadOf<'memory_verse'>} rich={richBlocks} />;
    case 'memory_pairs':
      return <MemoryPairsBlock blockId={blockId} payload={payload as PayloadOf<'memory_pairs'>} />;
    case 'verse_builder':
      return <VerseBuilderBlock blockId={blockId} payload={payload as PayloadOf<'verse_builder'>} />;
    case 'spot_error':
      return <SpotErrorBlock blockId={blockId} payload={payload as PayloadOf<'spot_error'>} />;
    case 'dialogue':
      return <DialogueBlock payload={payload as PayloadOf<'dialogue'>} />;
    case 'places_map':
      return <PlacesMapBlock payload={payload as PayloadOf<'places_map'>} />;
    case 'map':
      return <MapBlock payload={payload as PayloadOf<'map'>} />;
    case 'map_task':
      return <MapTaskBlock blockId={blockId} payload={payload as PayloadOf<'map_task'>} />;
    case 'timeline':
      return <TimelineBlock payload={payload as PayloadOf<'timeline'>} />;
    case 'comparison':
      return <ComparisonBlock payload={payload as PayloadOf<'comparison'>} />;
    case 'branch':
      return <BranchBlock blockId={blockId} payload={payload as PayloadOf<'branch'>} />;
  }
}

/** `richBlocks` (Phase 3.5 §4 audit, designSystemV2 only): scripture reads as a parchment card and `explanation` becomes an "insight" callout, instead of the plain-paragraph legacy look. */
export function LessonBlockRenderer({ block, richBlocks }: { block: LessonBlock; richBlocks?: boolean }) {
  const schema = LESSON_BLOCK_PAYLOAD_SCHEMAS[block.blockType as keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS];
  if (!schema) {
    logUnknownBlock(block, 'is not a recognized block type');
    return <UnknownBlock />;
  }
  const parsed = schema.safeParse(block.payload);
  if (!parsed.success) {
    logUnknownBlock(block, 'has an invalid payload');
    return <UnknownBlock />;
  }
  return (
    <BlockByType
      blockId={block.id}
      blockType={block.blockType as keyof typeof LESSON_BLOCK_PAYLOAD_SCHEMAS}
      payload={parsed.data}
      richBlocks={richBlocks}
    />
  );
}
