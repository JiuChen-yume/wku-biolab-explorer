import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { QuizAttemptSummary, Student } from './types';

type Language = 'en' | 'zh';
type StudentRow = Student & { createdAt: string };
type AttemptRow = QuizAttemptSummary & { studentNumber: string; name: string };
type QuizReportRow = AttemptRow & { recordedAnswerCount: number; recordedCorrectCount: number };
type EquipmentReportRow = {
  id: number;
  englishName: string | null;
  chineseName: string | null;
  englishStepCount: number;
  chineseStepCount: number;
  englishNumberingGapCount: number;
  chineseNumberingGapCount: number;
};
export type RecordProps = { token: string; language: Language };

const recordsPaths = {
  students: 'students', attempts: 'quiz-attempts', report: 'reports/quiz-attempts', equipmentReport: 'reports/equipment',
  translations: 'equipment-translations', answers: 'quiz-answers',
};

export const fieldStyle = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
export const buttonStyle = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';
export const primaryButtonStyle = 'rounded-lg bg-[#003366] px-3 py-2 text-sm font-semibold text-white hover:bg-[#164a7c] disabled:opacity-50';
export const dateFormat = (value: string, language: Language) =>
  new Date(value).toLocaleString(language === 'zh' ? 'zh-CN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

export async function requestRecords(token: string, path: string, init?: RequestInit) {
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const response = await fetch(`/api/management/${path}`, { ...init, headers });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message || 'Unable to access the records.');
  }
  return response;
}

export function useRecords<Row>(token: string, resource: keyof typeof recordsPaths) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setRows([]);
    setError('');

    requestRecords(token, recordsPaths[resource], { signal: controller.signal })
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

export function RecordsTable({ columns, children }: { columns: string[]; children: ReactNode }) {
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

export function RecordsPage({ title, language, search, searchLabel, setSearch, loading, error, notice, children }: {
  title: string;
  language: Language;
  search: string;
  searchLabel?: string;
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
        {searchLabel ?? t('Search by student number or name', '按学号或姓名搜索')}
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

export function QuizAttemptsReport({ token, language }: RecordProps) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, loading, error } = useRecords<QuizReportRow>(token, 'report');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visibleRows = rows.filter(row => [row.name, row.studentNumber].some(value => value.toLowerCase().includes(query)));

  return (
    <RecordsPage title={t('Quiz Attempts Report', '测验成绩报表')} language={language} search={search}
      setSearch={setSearch} loading={loading} error={error} notice="">
      {!error && (visibleRows.length > 0 ? (
        <RecordsTable columns={[t('Attempt', '记录编号'), t('Student', '学生'), t('Quiz type', '测验类别'),
          t('Score', '分数'), t('Recorded answers', '已记录答案'), t('Correct answers', '答对题数'), t('Submitted', '提交时间')]}>
          {visibleRows.map(row => (
            <tr key={row.id}>
              <td className="whitespace-nowrap tabular-nums">#{row.id}</td>
              <td className="whitespace-nowrap font-medium text-slate-900">
                {row.name}<span className="block font-normal text-slate-600">{row.studentNumber}</span>
              </td>
              <td>{row.quizType}</td>
              <td className="whitespace-nowrap tabular-nums">{row.score} / {row.totalQuestions}</td>
              <td className="whitespace-nowrap tabular-nums">{row.recordedAnswerCount} / {row.totalQuestions}</td>
              <td className="tabular-nums">{row.recordedCorrectCount}</td>
              <td className="whitespace-nowrap">{dateFormat(row.submittedAt, language)}</td>
            </tr>
          ))}
        </RecordsTable>
      ) : (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          {rows.length === 0 ? t('No quiz attempts have been recorded.', '暂无测验记录。')
            : t('No attempts match the search.', '没有符合搜索条件的测验记录。')}
        </p>
      ))}
    </RecordsPage>
  );
}

export function EquipmentReport({ token, language }: RecordProps) {
  const t = (en: string, zh: string) => language === 'zh' ? zh : en;
  const { rows, loading, error } = useRecords<EquipmentReportRow>(token, 'equipmentReport');
  const [search, setSearch] = useState('');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const query = search.trim().replace(/^#/, '').toLowerCase();

  const visible = rows.map(row => ({
    row,
    issues: [
      row.englishStepCount === 0 ? t('Missing English steps', '缺少英文步骤')
        : row.englishNumberingGapCount > 0 ? t(`English numbering gaps (${row.englishNumberingGapCount})`, `英文编号缺 ${row.englishNumberingGapCount} 个`) : null,
      row.chineseStepCount === 0 ? t('Missing Chinese steps', '缺少中文步骤')
        : row.chineseNumberingGapCount > 0 ? t(`Chinese numbering gaps (${row.chineseNumberingGapCount})`, `中文编号缺 ${row.chineseNumberingGapCount} 个`) : null,
    ].filter(issue => issue !== null),
  })).filter(({ row, issues }) =>
    (!onlyIssues || issues.length > 0) &&
    [String(row.id), row.englishName, row.chineseName].some(value => value?.toLowerCase().includes(query))
  );

  const emptyMessage = rows.length === 0 ? t('No equipment has been added.', '暂无器材。')
    : onlyIssues && !query ? t('No devices have missing steps or numbering gaps.', '没有器材缺少步骤或存在编号断档。')
      : t('No equipment matches these filters.', '没有符合筛选条件的器材。');

  return (
    <RecordsPage title={t('Equipment Report', '器材报表')} language={language} search={search}
      searchLabel={t('Search by device name or ID', '按器材名称或编号搜索')}
      setSearch={setSearch} loading={loading} error={error} notice="">
      {!error && (
        <>
          <label className="flex w-fit items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-[#003366]" checked={onlyIssues} onChange={event => setOnlyIssues(event.target.checked)} />
            {t('Only show missing steps or gaps', '仅显示步骤缺失或编号断档')}
          </label>
          {visible.length > 0 ? (
            <RecordsTable columns={[t('ID', '编号'), t('Equipment', '器材'), t('English steps', '英文步骤数'),
              t('Chinese steps', '中文步骤数'), t('Step coverage', '步骤覆盖情况')]}>
              {visible.map(({ row, issues }) => {
                const name = t(row.englishName ?? '', row.chineseName ?? '') || row.englishName || row.chineseName
                  || t('Unnamed device', '未命名器材');
                const otherName = t(row.chineseName ?? '', row.englishName ?? '');
                return (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap tabular-nums">#{row.id}</td>
                    <td className="font-medium text-slate-900">
                      {name}
                      {otherName && otherName !== name && <span className="block font-normal text-slate-600">{otherName}</span>}
                    </td>
                    <td className="tabular-nums">{row.englishStepCount}</td>
                    <td className="tabular-nums">{row.chineseStepCount}</td>
                    <td>
                      {issues.length > 0 ? (
                        <ul className="space-y-1 font-medium text-amber-800">{issues.map(issue => <li key={issue}>{issue}</li>)}</ul>
                      ) : <span className="font-medium text-emerald-800">{t('Complete', '完整')}</span>}
                    </td>
                  </tr>
                );
              })}
            </RecordsTable>
          ) : <p role="status" className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">{emptyMessage}</p>}
        </>
      )}
    </RecordsPage>
  );
}

export function QuizAttemptsForm({ token, language, onViewAttempt, onAttemptDeleted }: RecordProps & {
  onViewAttempt: (id: number) => void;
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
            <td className="space-x-2 whitespace-nowrap">
              <button type="button" className={buttonStyle} disabled={deleting} onClick={() => onViewAttempt(row.id)}>
                {t('View details', '查看详情')}
              </button>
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
