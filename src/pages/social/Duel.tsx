import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DUEL_QUESTIONS, type DuelQuestion, type DuelView } from '../../../contracts/api/duels';
import { Icon } from '../../components/Icon';
import { ScripturePanel } from '../../components/ScripturePanel';
import { AnswerFeedback, AnswerOption, AppPage, Button, PageHeader, ProgressBar } from '../../components/ui';
import { usePreferences } from '../../hooks/usePreferences';
import { buildOptionOrder } from '../../lib/optionShuffle';
import { buildDuelLink, shareText } from '../../lib/telegram';
import { timeLeft } from './standing';
import { themeTitle, useDuel, useDuelAction } from './useDuels';
import styles from './Duel.module.css';

const LIST = '/social/challenges';

function Play({ duel, done }: { duel: DuelView; done: () => void }) {
  const navigate = useNavigate();
  const action = useDuelAction();
  // The answered question stays on screen until «Далі».
  const [index, setIndex] = useState(duel.answered);
  const [chosen, choose] = useState<number>();
  const question = duel.questions[index];
  // Time ran out while the question was open.
  if (!question) return <Result duel={duel} />;
  const answered = question.choice !== undefined;
  const picked = question.choice ?? (action.isPending ? chosen : undefined);
  const order = buildOptionOrder(question.options, duel.id + ':' + index);
  const last = index === DUEL_QUESTIONS - 1;
  return <>
    <PageHeader onBack={() => navigate(LIST)} title="Дуель" description={duel.alias} />
    <ProgressBar value={100 * (index + (answered ? 1 : 0)) / DUEL_QUESTIONS} label={`Питання ${index + 1} з ${DUEL_QUESTIONS}`} />
    <h2 className={styles.question}>{question.text}</h2>
    <div className={styles.options} key={index}>
      {order.map((canonical, i) => <AnswerOption key={canonical} index={i} disabled={picked !== undefined}
        visualState={!answered ? canonical === picked ? 'selected' : 'idle'
          : canonical === question.correctIndex ? 'correct' : canonical === picked ? 'wrong' : 'hidden'}
        onClick={() => { choose(canonical); action.mutate({ type: 'answer', id: duel.id, index, choice: canonical }); }}>
        {question.options[canonical]}
      </AnswerOption>)}
    </div>
    {action.isError && <p role="alert">{action.error.message}</p>}
    {answered && <>
      <AnswerFeedback correct={question.choice === question.correctIndex}
        explanation={question.explanation} reference={question.reference} />
      <Button fullWidth onClick={() => last ? done() : setIndex(index + 1)}>{last ? 'До результату' : 'Далі'}</Button>
    </>}
  </>;
}

function Review({ question, index, alias }: { question: DuelQuestion; index: number; alias: string }) {
  const { bibleTranslation } = usePreferences();
  const [open, setOpen] = useState(false);
  const mark = (choice: number) => choice === question.correctIndex ? 'правильно' : question.options[choice];
  return <details className={styles.review}>
    <summary>
      <Icon name={question.choice === question.correctIndex ? 'check' : 'minus'} size={18} />
      <span>{index + 1}. {question.text}</span>
    </summary>
    <p><b>{question.options[question.correctIndex!]}</b></p>
    <p className={styles.note}>Ви: {mark(question.choice!)}
      {question.rivalChoice !== undefined && <><br />{alias}: {mark(question.rivalChoice)}</>}</p>
    {question.explanation && <p>{question.explanation}</p>}
    {question.reference && <>
      <Button variant="secondary" fullWidth aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Згорнути текст' : 'Читати тут'} · {question.reference}
      </Button>
      {open && <ScripturePanel reference={question.reference} translation={bibleTranslation} />}
    </>}
  </details>;
}

function Result({ duel }: { duel: DuelView }) {
  const navigate = useNavigate();
  const action = useDuelAction();
  const { won, lost, drawn } = duel.tally;
  const over = duel.rivalScore !== null;
  const title = { won: 'Ви попереду!', lost: `${duel.alias} попереду`, draw: 'Нічия', wait: 'Ваші відповіді збережено',
    expired: 'Час дуелі вийшов', play: '' }[duel.state];
  const again = `${LIST}?with=${duel.rivalId}${duel.themeId ? '&theme=' + duel.themeId : ''}`;
  return <>
    <PageHeader onBack={() => navigate(LIST)} title="Дуель" description={duel.alias} />
    <section className={styles.card}>
      <h2>{title}</h2>
      {over ? <div className={styles.versus}>
        <span><b>{duel.score}</b>Ви</span><i aria-hidden="true">:</i><span><b>{duel.rivalScore}</b>{duel.alias}</span>
      </div> : duel.score !== null && <p>{duel.score} з {DUEL_QUESTIONS} правильно</p>}
      <p className={styles.note}>{themeTitle(duel.themeId)}{over && ` · Загальний рахунок ${won}:${lost}` + (drawn ? `, нічиїх ${drawn}` : '')}</p>
      {duel.state === 'wait' && <>
        <p>{duel.alias} побачить ті самі питання. Ваш результат відкриється після гри. {timeLeft(duel.expires!)}.</p>
        <Button fullWidth onClick={() => shareText('Викликаю тебе на дуель у Bible Games: 10 питань, 48 годин', buildDuelLink(duel.id))}>Надіслати виклик у Telegram</Button>
      </>}
      {duel.state === 'expired' && <p>Обидва не встигли зіграти за 48 годин, тому переможця немає.</p>}
      {(over || duel.state === 'expired') && <Button fullWidth onClick={() => navigate(again)}>{over ? 'Реванш' : 'Викликати ще раз'}</Button>}
      {duel.state === 'wait' && duel.droppable && <Button variant="tertiary" disabled={action.isPending}
        onClick={() => action.mutate({ type: 'drop', id: duel.id }, { onSuccess: () => navigate(LIST) })}>Скасувати дуель</Button>}
      {action.isError && <p role="alert">{action.error.message}</p>}
    </section>
    {duel.questions.length > 0 && <section className={styles.stack} aria-label="Питання дуелі">
      {duel.questions.map((q, i) => <Review key={i} question={q} index={i} alias={duel.alias} />)}
    </section>}
  </>;
}

function Invitation({ duel, start }: { duel: DuelView; start: () => void }) {
  const navigate = useNavigate();
  const action = useDuelAction();
  return <>
    <PageHeader onBack={() => navigate(LIST)} title="Виклик на дуель" />
    <section className={styles.card}>
      <h2>{duel.alias} кличе вас на дуель</h2>
      <p>{DUEL_QUESTIONS} питань, ті самі для обох. Можна зупинитися й продовжити пізніше.</p>
      <p className={styles.note}>{themeTitle(duel.themeId)} · {timeLeft(duel.expires!)}</p>
      <Button fullWidth onClick={start}>Прийняти виклик</Button>
      <Button variant="tertiary" disabled={action.isPending}
        onClick={() => action.mutate({ type: 'drop', id: duel.id }, { onSuccess: () => navigate(LIST) })}>Відмовитися</Button>
      {action.isError && <p role="alert">{action.error.message}</p>}
    </section>
  </>;
}

function Match({ duel }: { duel: DuelView }) {
  const [playing, setPlaying] = useState(duel.state === 'play' && (duel.mine || duel.answered > 0));
  if (playing) return <Play duel={duel} done={() => setPlaying(false)} />;
  if (duel.state === 'play') return <Invitation duel={duel} start={() => setPlaying(true)} />;
  return <Result duel={duel} />;
}

export function Duel() {
  const { challengeId = '' } = useParams();
  const navigate = useNavigate();
  const { data, error, refetch } = useDuel(challengeId);
  return <AppPage noBottomNav>
    {data ? <Match key={data.id} duel={data} /> : <>
      <PageHeader onBack={() => navigate(LIST)} title="Дуель" />
      {error ? <section className={styles.card}>
        <p role="alert">{error.message}</p>
        <Button variant="secondary" onClick={() => void refetch()}>Спробувати ще раз</Button>
      </section> : <p>Завантажуємо дуель…</p>}
    </>}
  </AppPage>;
}
