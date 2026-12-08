import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  buttonStyle, dateFormat, fieldStyle, primaryButtonStyle, RecordsPage, RecordsTable, requestRecords, useRecords, type RecordProps,
} from './StudentRecords';
import type { QuizAttemptSummary } from './types';

type Language = RecordProps['language'];
type TranslationFields = { name: string; purpose: string | null; usageScenario: string | null; precautions: string | null };
type Translation = TranslationFields & { id: number; equipmentId: number; languageCode: string };
type Answer = { id: number; questionId: string; selectedAnswer: number; isCorrect: number };
type QuizAnswer = Answer & { attemptId: number; name: string; studentNumber: string; quizType: string; submittedAt: string };
type AttemptDetail = QuizAttemptSummary & { name: string; studentNumber: string; answers: Answer[] };

const sectionStyle = 'space-y-4 rounded-xl border border-slate-200 bg-white p-5';

function languageName(code: string, language: Language) {
  if (code === 'en-US') return language === 'zh' ? '英文' : 'English';
  if (code === 'zh-CN') return language === 'zh' ? '中文' : 'Chinese';
  return code;
}

function FocusTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => { ref.current?.focus(); }, []);
  return <h2 ref={ref} tabIndex={-1} className="text-lg font-semibold text-[#003366] focus:outline-none">{children}</h2>;
}

function RecordValues({ fields }: { fields: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-slate-600">{label}</dt>
          <dd className="mt-1 break-words font-medium text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EquipmentTranslationsForm({ token, language }: RecordProps) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, setRows, loading, error, setError } = useRecords<Translation>(token, 'translations');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Translation | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const query = search.trim().toLowerCase();
  const visible = rows.filter(row => [row.name, row.languageCode, String(row.equipmentId)]
    .some(value => value.toLowerCase().includes(query)));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const response = await requestRecords(token, `equipment-translations/${editing.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
      });
      const { translation } = await response.json() as { translation: TranslationFields & { id: number } };
      setRows(current => current.map(row => row.id === translation.id ? { ...row, ...translation } : row));
      setEditing(null);
      setNotice(t('Translation saved.', '翻译已保存。'));
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <RecordsPage title={t('Equipment Translations', '器材翻译')} language={language} search={search}
      searchLabel={t('Search by equipment name, ID or language code', '按器材名称、编号或语言代码搜索')}
      setSearch={setSearch} loading={loading} error={editing ? '' : error} notice={notice}>
      {editing ? (
        <form key={editing.id} onSubmit={save} className={sectionStyle}>
          <FocusTitle>{t('Edit translation', '编辑翻译')}</FocusTitle>
          <RecordValues fields={[[t('Translation ID', '翻译编号'), `#${editing.id}`],
            [t('Equipment ID', '器材编号'), `#${editing.equipmentId}`], [t('Language', '语言'), languageName(editing.languageCode, language)]]} />
          <label className="block text-sm font-semibold">{t('Translated name', '译名')}
            <input name="name" required maxLength={100} className={`${fieldStyle} mt-1`} defaultValue={editing.name} />
          </label>
          <div className="grid gap-4 lg:grid-cols-3">
            {([
              ['purpose', t('Purpose', '用途')], ['usageScenario', t('Typical uses', '使用场景')],
              ['precautions', t('Safety precautions', '安全注意事项')],
            ] as const).map(([field, label]) => (
              <div key={field}>
                <label htmlFor={`translation-${field}`} className="block text-sm font-semibold">{label}</label>
                <textarea id={`translation-${field}`} name={field} rows={4} className={`${fieldStyle} mt-1`} defaultValue={editing[field] ?? ''} />
              </div>
            ))}
          </div>
          {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
          <div className="flex gap-2">
            <button className={primaryButtonStyle} disabled={saving}>{t('Save translation', '保存翻译')}</button>
            <button type="button" className={buttonStyle} disabled={saving} onClick={() => { setEditing(null); setError(''); }}>{t('Cancel', '取消')}</button>
          </div>
        </form>
      ) : !error && (
        <RecordsTable columns={[t('Translation ID', '翻译编号'), t('Equipment ID', '器材编号'),
          t('Language', '语言'), t('Translated name', '译名'), t('Action', '操作')]}>
          {visible.map(row => (
            <tr key={row.id}>
              <td>#{row.id}</td><td>#{row.equipmentId}</td><td>{languageName(row.languageCode, language)}</td><td>{row.name}</td>
              <td><button type="button" className={buttonStyle} onClick={() => { setEditing(row); setNotice(''); }}>{t('Edit translation', '编辑翻译')}</button></td>
            </tr>
          ))}
          {!visible.length && <tr><td colSpan={5}>{t('No matching translations.', '没有符合条件的翻译。')}</td></tr>}
        </RecordsTable>
      )}
    </RecordsPage>
  );
}

function QuizAnswerRecords({ rows, language }: { rows: QuizAnswer[]; language: Language }) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = rows.find(row => row.id === selectedId);
  const option = (answer: QuizAnswer) => t(`Option ${answer.selectedAnswer + 1}`, `选项 ${answer.selectedAnswer + 1}`);
  const result = (answer: QuizAnswer) => answer.isCorrect ? t('Correct', '正确') : t('Incorrect', '错误');

  if (selected) {
    return (
      <section className={sectionStyle}>
        <FocusTitle>{t('Answer details', '答案详情')}</FocusTitle>
        <RecordValues fields={[[t('Answer ID', '答案编号'), `#${selected.id}`], [t('Attempt', '测验记录'), `#${selected.attemptId}`],
          [t('Student', '学生'), `${selected.name} (${selected.studentNumber})`], [t('Quiz type', '测验类别'), selected.quizType],
          [t('Question ID', '题目编号'), selected.questionId], [t('Selected option', '所选选项'), option(selected)],
          [t('Result', '作答结果'), result(selected)], [t('Submitted', '提交时间'), dateFormat(selected.submittedAt, language)]]} />
        <button type="button" className={buttonStyle} onClick={() => setSelectedId(null)}>{t('Back to answers', '返回答案列表')}</button>
      </section>
    );
  }

  return (
    <RecordsTable columns={[t('Answer ID', '答案编号'), t('Attempt', '测验记录'), t('Student', '学生'),
      t('Question ID', '题目编号'), t('Selected option', '所选选项'), t('Result', '作答结果'), t('Action', '操作')]}>
      {rows.map(row => (
        <tr key={row.id}>
          <td>#{row.id}</td><td>#{row.attemptId}</td>
          <td className="whitespace-nowrap">{row.name}<span className="block text-xs text-slate-600">{row.studentNumber}</span></td>
          <td>{row.questionId}</td><td>{option(row)}</td>
          <td className={row.isCorrect ? 'text-emerald-800' : 'text-rose-800'}>{result(row)}</td>
          <td><button type="button" className={buttonStyle} onClick={() => setSelectedId(row.id)}>{t('View answer', '查看答案')}</button></td>
        </tr>
      ))}
      {!rows.length && <tr><td colSpan={7}>{t('No answers to display.', '没有可显示的答案。')}</td></tr>}
    </RecordsTable>
  );
}

export function QuizAnswersForm({ token, language }: RecordProps) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, loading, error } = useRecords<QuizAnswer>(token, 'answers');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visible = rows.filter(row => [row.name, row.studentNumber, row.questionId, String(row.attemptId)]
    .some(value => value.toLowerCase().includes(query)));

  return (
    <RecordsPage title={t('Quiz Answers', '测验答案')} language={language} search={search}
      searchLabel={t('Search by student, attempt or question ID', '按学生、测验记录或题目编号搜索')}
      setSearch={setSearch} loading={loading} error={error} notice="">
      {!error && <QuizAnswerRecords rows={visible} language={language} />}
    </RecordsPage>
  );
}

export function QuizAttemptDetailsForm({ id, token, language, onBack }: RecordProps & { id: number; onBack: () => void }) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const [attempt, setAttempt] = useState<AttemptDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    requestRecords(token, `quiz-attempts/${id}`, { signal: controller.signal })
      .then(response => response.json())
      .then(data => { if (!controller.signal.aborted) setAttempt(data.attempt); })
      .catch(failure => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [id, token]);

  return (
    <section className="space-y-5" aria-labelledby="attempt-details-title">
      <button type="button" className={buttonStyle} onClick={onBack}>{t('Back to quiz attempts', '返回测验记录')}</button>
      <h1 id="attempt-details-title" className="text-3xl font-bold text-[#003366]">{t('Quiz attempt details', '测验记录详情')}</h1>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {!error && !attempt && <p role="status">{t('Loading quiz attempt…', '正在加载测验记录…')}</p>}
      {attempt && (
        <>
          <div className={sectionStyle}>
            <RecordValues fields={[[t('Attempt', '测验记录'), `#${attempt.id}`],
              [t('Student', '学生'), `${attempt.name} (${attempt.studentNumber})`], [t('Quiz type', '测验类别'), attempt.quizType],
              [t('Score', '分数'), `${attempt.score} / ${attempt.totalQuestions}`],
              [t('Recorded answers', '已记录答案'), `${attempt.answers.length} / ${attempt.totalQuestions}`],
              [t('Submitted', '提交时间'), dateFormat(attempt.submittedAt, language)]]} />
          </div>
          <h2 className="text-lg font-semibold text-[#003366]">{t('Answers for this attempt', '本次测验的答案')}</h2>
          <QuizAnswerRecords language={language} rows={attempt.answers.map(answer => ({
            ...answer, attemptId: attempt.id, name: attempt.name, studentNumber: attempt.studentNumber,
            quizType: attempt.quizType, submittedAt: attempt.submittedAt,
          }))} />
        </>
      )}
    </section>
  );
}
