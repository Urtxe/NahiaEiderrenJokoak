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

function FillTable({ table, lang, onComplete }: Props & { table: number }) {
  const [answers, setAnswers] = useState<string[]>(Array(10).fill(''));
  const [row, setRow] = useState(0);
  const [mistake, setMistake] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [error, setError] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => { inputs.current[row]?.focus(); }, [row]);
  const check = () => {
    if (!answers[row].trim()) return;
    if (Number(answers[row]) !== table * (row + 1)) { setMistake(true); setError(true); inputs.current[row]?.select(); return; }
    const score = correct + (mistake ? 0 : 1);
    setCorrect(score); setMistake(false); setError(false);
    if (row === 9) { setRow(10); finish(score, 10, onComplete); }
    else setRow(row + 1);
  };
  return <div className="multiplication-table">
    {range(1, 10).map((n, i) => <form key={n} className={`multiplication-line ${i < row ? 'completed' : ''}`} onSubmit={e => { e.preventDefault(); if (i === row) check(); }}>
      <label htmlFor={`product-${n}`}>{table} × {n} =</label>
      <input id={`product-${n}`} ref={el => { inputs.current[i] = el; }} inputMode="numeric" pattern="[0-9]*" autoComplete="off" disabled={i !== row} value={answers[i]} onChange={e => { const value = e.target.value.replace(/\D/g, '').slice(0, 3); setAnswers(old => old.map((v, j) => j === i ? value : v)); setError(false); }} />
      {i < row && <span aria-label={lang === 'eu' ? 'Zuzena' : 'Correcto'}>✓</span>}
      {i === row && <button className="primary" type="submit" disabled={!answers[i]}>✓</button>}
    </form>)}
    <p role="status">{error ? (lang === 'eu' ? 'Saiatu berriro!' : '¡Inténtalo de nuevo!') : ''}</p>
  </div>;
}

function Questions({ group, mode, lang, onComplete }: Props & { group: Group; mode: Exclude<Mode, 'fill'> }) {
  const { advancing, showFeedback } = useAnswerFeedback();
  const [questions] = useState(() => shuffle(range(group, 5).flatMap(a => range(1, 10).map(b => ({ a, b })))).slice(0, 10).map(q => ({ ...q, options: numberChoices(q.a * q.b).options })));
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState('');
  const [mistake, setMistake] = useState(false);
  const [correct, setCorrect] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!advancing) input.current?.focus(); }, [index, advancing]);
  const q = questions[index];
  const check = (answer: number) => {
    if (advancing) return;
    if (answer !== q.a * q.b) { setMistake(true); showFeedback(false, lang === 'eu' ? 'Kalkulatu berriro lasai.' : 'Vuelve a calcular con calma.'); return; }
    const score = correct + (mistake ? 0 : 1);
    showFeedback(true, undefined, () => {
      if (index === questions.length - 1) finish(score, questions.length, onComplete);
      else { setIndex(index + 1); setValue(''); setMistake(false); setCorrect(score); }
    });
  };
  return <div className="math-board">
    <span className="counter">{index + 1} / {questions.length}</span>
    <div className="math-question">{q.a} × {q.b} = <span>?</span></div>
    {mode === 'choose' ? <div className="answers">{q.options.map(n => <button className="answer" key={n} disabled={advancing} onClick={() => check(n)}>{n}</button>)}</div>
      : <form className="multiplication-entry" onSubmit={e => { e.preventDefault(); if (value) check(Number(value)); }}>
        <input ref={input} aria-label={lang === 'eu' ? 'Emaitza' : 'Resultado'} inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={value} disabled={advancing} onChange={e => setValue(e.target.value.replace(/\D/g, '').slice(0, 3))} />
        <button className="primary" disabled={!value || advancing}>{lang === 'eu' ? 'Egiaztatu' : 'Comprobar'} ✓</button>
      </form>}
  </div>;
}
