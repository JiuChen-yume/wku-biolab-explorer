import { useState, type FormEvent } from 'react';
import { GraduationCap } from 'lucide-react';
import {
  removeEquipment, removeOperationStep, saveEquipment, saveOperationStep,
  type EquipmentDetails, type EquipmentLanguage, type OperationStep,
} from './equipment-api';

const fieldClass = 'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const buttonClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50';
const saveClass = 'rounded-lg bg-[#003366] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
const deleteClass = 'rounded-lg bg-rose-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
const formClass = 'space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4';

function useChange() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (change: () => Promise<void>, done: () => void) => {
    setBusy(true);
    setError('');
    try {
      await change();
      done();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save the change.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

interface ChangeProps {
  token: string;
  language: EquipmentLanguage;
  onSaved: () => void;
}

export function EquipmentEditor({ token, language, details, onSaved, onCancel }: ChangeProps & {
  details?: EquipmentDetails;
  onCancel: () => void;
}) {
  const t = (en: string, zh: string) => language === 'en' ? en : zh;
  const { busy, error, run } = useChange();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void run(() => saveEquipment(token, language, fields, details?.id), onSaved);
  };

  return (
    <form onSubmit={submit} className={formClass}>
      <h3 className="font-semibold">{details ? t('Edit equipment', '编辑器材') : t('Add equipment', '新增器材')}</h3>
      <p className="text-sm text-slate-600">{t('Editing English fields. The image is shared across languages.', '正在编辑中文字段。图片为两种语言共用。')}</p>
      <label className="block text-sm font-medium">{t('Equipment name', '器材名称')}
        <input required maxLength={100} name="name" className={fieldClass} defaultValue={details?.name ?? ''} />
      </label>
      <label className="block text-sm font-medium">{t('Image URL or local path', '图片网址或本地路径')}
        <input required maxLength={500} name="imageUrl" className={fieldClass} defaultValue={details?.imageUrl} placeholder="/images/equipment.jpg" />
      </label>
      <label className="block text-sm font-medium">{t('Purpose', '功能用途')}
        <textarea name="purpose" className={fieldClass} defaultValue={details?.purpose ?? ''} />
      </label>
      <label className="block text-sm font-medium">{t('Typical uses', '使用场景')}
        <textarea name="usageScenario" className={fieldClass} defaultValue={details?.usageScenario ?? ''} />
      </label>
      <label className="block text-sm font-medium">{t('Safety precautions', '安全注意事项')}
        <textarea name="precautions" className={fieldClass} defaultValue={details?.precautions ?? ''} />
      </label>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} className={saveClass}>{t('Save equipment', '保存器材')}</button>
        <button type="button" disabled={busy} className={buttonClass} onClick={onCancel}>{t('Cancel', '取消')}</button>
      </div>
    </form>
  );
}

export function EquipmentControls({ token, language, details, onSaved, onDeleted }: ChangeProps & {
  details: EquipmentDetails;
  onDeleted: () => void;
}) {
  const t = (en: string, zh: string) => language === 'en' ? en : zh;
  const [action, setAction] = useState<'edit' | 'delete' | null>(null);
  const { busy, error, setError, run } = useChange();

  return (
    <div className="mb-6 space-y-3">
      {!action && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} onClick={() => setAction('edit')}>{t('Edit equipment', '编辑器材')}</button>
          <button type="button" className={buttonClass} onClick={() => { setError(''); setAction('delete'); }}>{t('Delete equipment', '删除器材')}</button>
        </div>
      )}
      {action === 'edit' && <EquipmentEditor token={token} language={language} details={details} onSaved={onSaved} onCancel={() => setAction(null)} />}
      {action === 'delete' && (
        <div className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4">
          <p className="text-sm text-rose-900">{t('Delete this equipment, its translations, and all of its operation steps?', '确定删除这台器材及其全部翻译和操作步骤吗？')}</p>
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={deleteClass} onClick={() => void run(() => removeEquipment(token, details.id), onDeleted)}>
              {t('Confirm equipment deletion', '确认删除器材')}
            </button>
            <button type="button" disabled={busy} className={buttonClass} onClick={() => setAction(null)}>{t('Cancel', '取消')}</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function OperationGuide({ token, language, details, onSaved }: Omit<ChangeProps, 'token'> & {
  token?: string;
  details: EquipmentDetails;
}) {
  const t = (en: string, zh: string) => language === 'en' ? en : zh;
  const [action, setAction] = useState<{ kind: 'create' } | { kind: 'edit' | 'delete'; step: OperationStep } | null>(null);
  const { busy, error, setError, run } = useChange();
  const start = (next: NonNullable<typeof action>) => { setError(''); setAction(next); };
  const submit = (event: FormEvent<HTMLFormElement>, id?: number) => {
    event.preventDefault();
    if (!token) return;
    const fields = new FormData(event.currentTarget);
    void run(() => saveOperationStep(token, language, details.id, fields, id), onSaved);
  };
  const step = action?.kind === 'edit' ? action.step : undefined;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <h4 className="flex items-center gap-2 font-bold text-slate-900"><GraduationCap size={18} className="text-[#003366]" />{t('Operation Guide', '操作指南')}</h4>
        {token && <button type="button" className={buttonClass} disabled={busy} onClick={() => start({ kind: 'create' })}>{t('Add operation step', '新增操作步骤')}</button>}
      </div>
      {token && (action?.kind === 'edit' || action?.kind === 'create') && (
        <form key={step?.id ?? 'create'} onSubmit={event => submit(event, step?.id)} className={formClass}>
          <label className="block text-sm font-medium">{t('Step number', '步骤编号')}
            <input required type="number" min={1} max={2147483647} name="stepOrder" className={fieldClass}
              defaultValue={step?.stepOrder ?? Math.min(2147483647, Math.max(0, ...details.steps.map(item => item.stepOrder)) + 1)} />
          </label>
          <label className="block text-sm font-medium">{t('Step description', '步骤说明')}
            <textarea required name="description" className={fieldClass} defaultValue={step?.description} />
          </label>
          <label className="block text-sm font-medium">{t('Step tip', '步骤提示')}
            <textarea name="tip" className={fieldClass} defaultValue={step?.tip ?? ''} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className={saveClass}>{t('Save step', '保存步骤')}</button>
            <button type="button" disabled={busy} className={buttonClass} onClick={() => { setError(''); setAction(null); }}>{t('Cancel', '取消')}</button>
          </div>
        </form>
      )}
      {token && action?.kind === 'delete' && (
        <div className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4">
          <p className="text-sm">{t(`Delete step ${action.step.stepOrder} in this language?`, `确定删除当前语言的第 ${action.step.stepOrder} 步吗？`)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className={deleteClass} onClick={() => void run(() => removeOperationStep(token, details.id, action.step.id), onSaved)}>
              {t('Confirm step deletion', '确认删除步骤')}
            </button>
            <button type="button" disabled={busy} className={buttonClass} onClick={() => { setError(''); setAction(null); }}>{t('Cancel', '取消')}</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {details.steps.length === 0 ? <p className="text-sm text-slate-600">{t('No operation steps are available in this language.', '暂无此语言的操作步骤。')}</p> : (
        <ol className="space-y-4">
          {details.steps.map(item => (
            <li key={item.id} className="flex gap-4 text-sm text-slate-600">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-xs font-bold text-[#003366]">{item.stepOrder}</span>
              <div className="space-y-1 pt-0.5">
                <p className="whitespace-pre-line">{item.description}</p>
                {item.tip && <p className="whitespace-pre-line text-xs text-slate-500">{item.tip}</p>}
                {token && <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" disabled={busy} className={buttonClass} onClick={() => start({ kind: 'edit', step: item })}>{t(`Edit step ${item.stepOrder}`, `编辑第 ${item.stepOrder} 步`)}</button>
                  <button type="button" disabled={busy} className={buttonClass} onClick={() => start({ kind: 'delete', step: item })}>{t(`Delete step ${item.stepOrder}`, `删除第 ${item.stepOrder} 步`)}</button>
                </div>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
