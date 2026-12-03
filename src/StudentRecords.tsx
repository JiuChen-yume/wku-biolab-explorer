import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { QuizAttemptSummary, Student } from './types';

type Language = 'en' | 'zh';
type StudentRow = Student & { createdAt: string };
type AttemptRow = QuizAttemptSummary & { studentNumber: string; name: string };
type RecordProps = { token: string; language: Language };

const fieldStyle = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const buttonStyle = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';
const primaryButtonStyle = 'rounded-lg bg-[#003366] px-3 py-2 text-sm font-semibold text-white hover:bg-[#164a7c] disabled:opacity-50';
const dateFormat = (value: string, language: Language) =>
  new Date(value).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

async function requestRecords(token: string, path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api/management/${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || 'Unable to access the records.');
  }
  return response;
}

function useRecords<Row>(token: string, resource: 'students' | 'attempts') {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setRows([]);
    setError('');

    requestRecords(token, resource === 'students' ? 'students' : 'quiz-attempts', { signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (!controller.signal.aborted) setRows(data[resource]);
      })
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [token, resource]);

  return { rows, setRows, loading, error, setError };
}

function RecordsTable({ columns, children }: { columns: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-100 text-slate-700">
          <tr>{columns.map(column => <th key={column} scope="col" className="whitespace-nowrap px-4 py-3">{column}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-200 [&_td]:px-4 [&_td]:py-3">
          {children}
        </tbody>
      </table>
    </div>
  );
}

function RecordsPage({ title, language, search, setSearch, loading, error, notice, children }: {
  title: string;
  language: Language;
  search: string;
  setSearch: (value: string) => void;
  loading: boolean;
  error: string;
  notice: string;
  children: ReactNode;
}) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  return (
    <section className="space-y-5" aria-labelledby="records-title">
      <h1 id="records-title" className="text-3xl font-bold text-[#003366]">{title}</h1>
      <label className="block max-w-sm text-sm font-semibold text-slate-700">
        {t('Search by student number or name', '按学号或姓名搜索')}
        <input type="search" className={`${fieldStyle} mt-1`} value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {loading ? <p role="status">{t('Loading records…', '正在加载记录…')}</p> : children}
    </section>
  );
}

export function StudentsForm({ token, language, onStudentUpdated }: RecordProps & {
  onStudentUpdated: (id: number, name: string) => void;
}) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, setRows, loading, error, setError } = useRecords<StudentRow>(token, 'students');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const query = search.trim().toLowerCase();
  const filteredRows = rows.filter(row => [row.name, row.studentNumber].some(value => value.toLowerCase().includes(query)));

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await requestRecords(token, `students/${editing.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const student: Pick<Student, 'id' | 'name'> = await response.json();
      setRows(current => current.map(row => row.id === student.id ? { ...row, name: student.name } : row));
      onStudentUpdated(student.id, student.name);
      setEditing(null);
      setNotice(t('Student name updated.', '学生姓名已更新。'));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <RecordsPage title={t('Students', '学生管理')} language={language} search={search}
      setSearch={setSearch} loading={loading} error={error} notice={notice}>
      {editing && (
        <form onSubmit={save} className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="min-w-52 text-sm font-semibold">
            {t('Student name', '学生姓名')} ({editing.studentNumber})
            <input required maxLength={100} className={`${fieldStyle} mt-1`} value={name} onChange={e => setName(e.target.value)} />
          </label>
          <button className={primaryButtonStyle} disabled={saving || !name.trim()}>{t('Save name', '保存姓名')}</button>
          <button type="button" className={buttonStyle} disabled={saving} onClick={() => setEditing(null)}>{t('Cancel', '取消')}</button>
        </form>
      )}
      <RecordsTable columns={[t('Student number', '学号'), t('Name', '姓名'), t('Created', '创建时间'), t('Action', '操作')]}>
        {filteredRows.map(row => (
          <tr key={row.id}>
            <td className="whitespace-nowrap">{row.studentNumber}</td>
            <td>{row.name}</td>
            <td className="whitespace-nowrap">{dateFormat(row.createdAt, language)}</td>
            <td>
              <button type="button" className={buttonStyle} disabled={saving}
                onClick={() => { setEditing(row); setName(row.name); setNotice(''); }}>
                {t('Edit name', '编辑姓名')}
              </button>
            </td>
          </tr>
        ))}
        {!filteredRows.length && !error && <tr><td colSpan={4}>{t('No matching student records.', '没有符合条件的学生记录。')}</td></tr>}
      </RecordsTable>
    </RecordsPage>
  );
}

export function QuizAttemptsForm({ token, language, onAttemptDeleted }: RecordProps & {
  onAttemptDeleted: (id: number) => void;
}) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, setRows, loading, error, setError } = useRecords<AttemptRow>(token, 'attempts');
  const [search, setSearch] = useState('');
  const [quizType, setQuizType] = useState('');
  const [confirming, setConfirming] = useState<AttemptRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const query = search.trim().toLowerCase();
  const types = [...new Set(rows.map(row => row.quizType))].sort();
  const filteredRows = rows.filter(row =>
    (!quizType || row.quizType === quizType) &&
    [row.name, row.studentNumber].some(value => value.toLowerCase().includes(query))
  );

  async function remove() {
    if (!confirming || deleting) return;
    const { id } = confirming;
    setDeleting(true);
    setError('');
    setNotice('');
    try {
      await requestRecords(token, `quiz-attempts/${id}`, { method: 'DELETE' });
      const remaining = rows.filter(row => row.id !== id);
      setRows(remaining);
      if (!remaining.some(row => row.quizType === quizType)) setQuizType('');
      onAttemptDeleted(id);
      setConfirming(null);
      setNotice(t('Quiz attempt deleted.', '测验记录已删除。'));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <RecordsPage title={t('Quiz Attempts', '测验记录')} language={language} search={search}
      setSearch={setSearch} loading={loading} error={error} notice={notice}>
      <div className="max-w-sm">
        <label htmlFor="quiz-attempt-type" className="block text-sm font-semibold text-slate-700">
          {t('Quiz type', '测验类别')}
        </label>
        <select id="quiz-attempt-type" className={`${fieldStyle} mt-1`} value={quizType} onChange={e => setQuizType(e.target.value)}>
          <option value="">{t('All types', '所有类别')}</option>
          {types.map(type => <option key={type} value={type}>{type}</option>)}
        </select>
      </div>
      {confirming && (
        <div role="group" aria-label={t('Confirm removal', '确认删除')} className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4">
          <p className="text-sm text-rose-900">
            {t(`Delete attempt #${confirming.id} for ${confirming.name} and its answer records?`,
              `删除 ${confirming.name} 的第 ${confirming.id} 号测验记录及其答案？`)}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={deleting} className="rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50" onClick={remove}>{t('Delete attempt', '删除测验记录')}</button>
            <button type="button" disabled={deleting} className={buttonStyle} onClick={() => setConfirming(null)}>{t('Cancel', '取消')}</button>
          </div>
        </div>
      )}
      <RecordsTable columns={[t('Attempt', '记录编号'), t('Student', '学生'), t('Quiz type', '测验类别'),
        t('Score', '分数'), t('Submitted', '提交时间'), t('Action', '操作')]}>
        {filteredRows.map(row => (
          <tr key={row.id}>
            <td>#{row.id}</td>
            <td className="whitespace-nowrap">{row.name}<span className="block text-xs text-slate-600">{row.studentNumber}</span></td>
            <td>{row.quizType}</td>
            <td className="whitespace-nowrap">{row.score} / {row.totalQuestions}</td>
            <td className="whitespace-nowrap">{dateFormat(row.submittedAt, language)}</td>
            <td>
              <button type="button" className={buttonStyle} disabled={deleting}
                onClick={() => { setConfirming(row); setNotice(''); }}>
                {t('Remove', '移除')}
              </button>
            </td>
          </tr>
        ))}
        {!filteredRows.length && !error && <tr><td colSpan={6}>{t('No matching quiz attempts.', '没有符合条件的测验记录。')}</td></tr>}
      </RecordsTable>
    </RecordsPage>
  );
}
