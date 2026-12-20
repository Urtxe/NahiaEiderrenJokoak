import { useEffect, useRef, useState } from 'react';
import type { GameResult, Language } from '../types';
import { calculateStars, numberChoices, shuffle } from '../utils/gameLogic';
import { useAnswerFeedback } from './AnswerFeedback';

type Mode = 'fill' | 'choose' | 'solve';
type Group = 1 | 6;
type Props = { lang: Language; onComplete: (result: GameResult) => void };
const range = (start: number, count: number) => Array.from({ length: count }, (_, i) => start + i);

export function MultiplicationTables({ lang, onComplete }: Props) {
  const [group, setGroup] = useState<Group>(1);
  const [mode, setMode] = useState<Mode | null>(null);
  const [table, setTable] = useState(1);
  const t = (eu: string, es: string) => lang === 'eu' ? eu : es;
  const modes: { id: Mode; icon: string; title: string; description: string }[] = [
    { id: 'fill', icon: '📝', title: t('Emaitzak bete', 'Completar resultados'), description: t('Osatu taula goitik behera.', 'Completa la tabla de arriba abajo.') },
    { id: 'choose', icon: '🎯', title: t('Emaitza aukeratu', 'Elegir resultado'), description: t('Aukeratu lau emaitzen artean.', 'Elige entre cuatro resultados.') },
    { id: 'solve', icon: '✏️', title: t('Biderketa ebatzi', 'Resolver multiplicación'), description: t('Idatzi biderketaren emaitza.', 'Escribe el resultado de la multiplicación.') },
  ];
  return <section className="game-shell learning-game">
    <div className="game-top"><div><span className="eyebrow">✖️ {t('MATEMATIKA', 'MATEMÁTICAS')}</span><h2>{t('Biderketa taulak', 'Tablas de multiplicar')}</h2></div></div>
    <div className="choice-row multiplication-tabs" aria-label={t('Taulen multzoa', 'Grupo de tablas')}>
      {([1, 6] as const).map(start => <button key={start} aria-pressed={group === start} className={group === start ? 'selected' : ''} onClick={() => { setGroup(start); setMode(null); setTable(start); }}>{start}–{start + 4}</button>)}
    </div>
    {!mode ? <div className="multiplication-modes">{modes.map(m => <button className="multiplication-mode" key={m.id} onClick={() => setMode(m.id)}><span>{m.icon}</span><strong>{m.title}</strong><small>{m.description}</small></button>)}</div>
      : <>
        <button className="secondary multiplication-back" onClick={() => setMode(null)}>← {t('Ariketak', 'Ejercicios')}</button>
        <h3>{modes.find(m => m.id === mode)?.title}</h3>
        {mode === 'fill' && <><div className="choice-row multiplication-tabs" aria-label={t('Aukeratu taula', 'Elige una tabla')}>
          {range(group, 5).map(n => <button key={n} aria-pressed={table === n} className={table === n ? 'selected' : ''} onClick={() => setTable(n)}>{n}</button>)}
        </div><FillTable key={table} table={table} lang={lang} onComplete={onComplete} /></>}
        {mode !== 'fill' && <Questions key={`${group}-${mode}`} group={group} mode={mode} lang={lang} onComplete={onComplete} />}
      </>}
  </section>;
}

function finish(correct: number, total: number, onComplete: Props['onComplete']) {
  onComplete({ game: 'multiplication', score: correct, correct, total, stars: calculateStars(correct, total) });
}

function useCorrectionRound(total: number, onComplete: Props['onComplete']) {
  const [phase, setPhase] = useState<'first' | 'review' | 'retry'>('first');
  const [queue, setQueue] = useState(() => range(0, total));
  const [cursor, setCursor] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [missed, setMissed] = useState<number[]>([]);
  const record = (ok: boolean) => {
    const index = queue[cursor];
    const nextMissed = ok ? missed : [...missed, index];
    const nextResults = phase === 'first' ? [...results, ok] : results;
    if (phase === 'first') setResults(nextResults);
    if (cursor + 1 < queue.length) {
      setMissed(nextMissed);
      setCursor(cursor + 1);
    } else if (nextMissed.length) {
      setMissed(nextMissed);
      setPhase('review');
    } else {
      finish(nextResults.filter(Boolean).length, total, onComplete);
    }
  };
  const retry = () => {
    setQueue(missed);
    setCursor(0);
    setMissed([]);
    setPhase('retry');
  };
  return { phase, index: queue[cursor], cursor, queue, results, record, retry, missed };
}

function ReviewPrompt({ lang, count, retry }: { lang: Language; count: number; retry: () => void }) {
  return <div className="multiplication-review" role="status">
    <h3>{lang === 'eu' ? 'Zuzendu akatsak' : 'Corrige los errores'}</h3>
    <p>{lang === 'eu' ? `${count} biderketa berriro egin behar dituzu.` : `Tienes que repetir ${count} multiplicaciones.`}</p>
    <button className="primary" onClick={retry}>{lang === 'eu' ? 'Zuzendu akatsak' : 'Corregir errores'} →</button>
  </div>;
}

function FillTable({ table, lang, onComplete }: Props & { table: number }) {
  const round = useCorrectionRound(10, onComplete);
  const [answers, setAnswers] = useState<string[]>(Array(10).fill(''));
  const [marked, setMarked] = useState<Record<number, boolean>>({});
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const { phase, index } = round;
  useEffect(() => { if (phase !== 'review') inputs.current[index]?.focus(); }, [index, phase]);
  const check = () => {
    if (!answers[index].trim()) return;
    const ok = Number(answers[index]) === table * (index + 1);
    setMarked(old => ({ ...old, [index]: ok }));
    round.record(ok);
  };
  const retry = () => {
    const wrong = new Set(round.missed);
    setAnswers(old => old.map((value, i) => wrong.has(i) ? '' : value));
    setMarked(old => Object.fromEntries(Object.entries(old).filter(([i]) => !wrong.has(Number(i)))));
    round.retry();
  };
  const visible = phase === 'retry' ? round.queue : range(0, 10);
  return <div className="multiplication-table">
    {phase === 'review' && <ReviewPrompt lang={lang} count={round.missed.length} retry={retry} />}
    {visible.map(i => {
      const current = phase !== 'review' && i === index;
      return <form key={i} className={`multiplication-line ${marked[i] === true ? 'completed' : marked[i] === false ? 'incorrect' : ''}`} onSubmit={e => { e.preventDefault(); if (current) check(); }}>
        <label htmlFor={`product-${i}`}>{table} × {i + 1} =</label>
        <input id={`product-${i}`} ref={el => { inputs.current[i] = el; }} inputMode="numeric" pattern="[0-9]*" autoComplete="off" disabled={!current} aria-invalid={marked[i] === false || undefined} value={answers[i]} onChange={e => { const value = e.target.value.replace(/\D/g, '').slice(0, 3); setAnswers(old => old.map((v, j) => j === i ? value : v)); }} />
        {current ? <button className="primary" type="submit" disabled={!answers[i]} aria-label={lang === 'eu' ? 'Erantzuna bidali' : 'Enviar respuesta'}>→</button>
          : marked[i] !== undefined && <span aria-label={marked[i] ? (lang === 'eu' ? 'Zuzena' : 'Correcto') : (lang === 'eu' ? 'Okerra' : 'Incorrecto')}>{marked[i] ? '✓' : '✗'}</span>}
      </form>;
    })}
  </div>;
}

function Questions({ group, mode, lang, onComplete }: Props & { group: Group; mode: Exclude<Mode, 'fill'> }) {
  const { advancing, showFeedback } = useAnswerFeedback();
  const [questions] = useState(() => shuffle(range(group, 5).flatMap(a => range(1, 10).map(b => ({ a, b })))).slice(0, 10).map(q => ({ ...q, options: numberChoices(q.a * q.b).options })));
  const round = useCorrectionRound(questions.length, onComplete);
  const [value, setValue] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!advancing && round.phase !== 'review') input.current?.focus(); }, [round.index, round.phase, advancing]);
  const q = questions[round.index];
  const check = (answer: number) => {
    if (advancing) return;
    const ok = answer === q.a * q.b;
    showFeedback(ok, ok ? undefined : (lang === 'eu' ? 'Erantzun okerra.' : 'Respuesta incorrecta.'), () => {
      setValue('');
      round.record(ok);
    });
  };
  if (round.phase === 'review') return <ReviewPrompt lang={lang} count={round.missed.length} retry={round.retry} />;
  return <div className="math-board">
    <span className="counter">{round.cursor + 1} / {round.queue.length}</span>
    {round.phase === 'retry' && <p>{lang === 'eu' ? 'Zuzendu akatsak' : 'Corrige los errores'}</p>}
    <div className="math-question">{q.a} × {q.b} = <span>?</span></div>
    {mode === 'choose' ? <div className="answers">{q.options.map(n => <button className="answer" key={n} disabled={advancing} onClick={() => check(n)}>{n}</button>)}</div>
      : <form className="multiplication-entry" onSubmit={e => { e.preventDefault(); if (value) check(Number(value)); }}>
        <input ref={input} aria-label={lang === 'eu' ? 'Emaitza' : 'Resultado'} inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value} disabled={advancing} onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        <button className="primary" disabled={!value || advancing}>{lang === 'eu' ? 'Egiaztatu' : 'Comprobar'} ✓</button>
      </form>}
  </div>;
}
