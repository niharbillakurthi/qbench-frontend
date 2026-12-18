import { useState } from 'react'
import { fieldClass, labelClass, sectionLabel } from './admin.css'

const SHOW_ANSWER_OPTIONS = [
  { value: 'ALWAYS', label: 'Always' },
  { value: 'AFTER_PASS', label: 'After pass only' },
  { value: 'NEVER', label: 'Never' },
]

const SOURCE_OPTIONS = [
  { value: 'OWN_QUESTIONS', label: 'Final quiz bank only' },
  { value: 'ALL_MODULE_QUESTIONS', label: 'All module questions' },
  { value: 'BOTH', label: 'Final + module questions' },
]

function DefaultHint({ inherited, field }) {
  const value = inherited?.[field]
  if (value === undefined || value === null) return null
  const text =
    typeof value === 'boolean'
      ? value
        ? 'Yes'
        : 'No'
      : value === ''
        ? '—'
        : String(value)
  return <span className="text-xs font-normal text-mute">Default: {text}</span>
}

function InheritedHint({ label, value }) {
  if (value === undefined || value === null) return null
  const text =
    typeof value === 'boolean'
      ? value
        ? 'Yes'
        : 'No'
      : value === ''
        ? '—'
        : String(value)
  return (
    <span className="text-xs font-normal text-mute">
      {label}: {text}
    </span>
  )
}

export function QuizSettingsFields({
  value,
  onChange,
  inherited,
  disabled = false,
  isFinal = false,
  layout = 'full',
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  if (!value) return null
  const set = (patch) => onChange({ ...value, ...patch })
  const inh = inherited ?? {}
  const editor = layout === 'editor'

  const primary = (
    <>
      <label className={labelClass}>
        Questions per attempt
        <input
          className={fieldClass}
          type="number"
          min={1}
          max={50}
          disabled={disabled}
          value={value.questionCount ?? ''}
          onChange={(e) => set({ questionCount: Number(e.target.value) })}
        />
        {editor ? (
          <DefaultHint inherited={inh} field="questionCount" />
        ) : (
          <InheritedHint label="Inherited" value={inh.questionCount} />
        )}
      </label>
      <label className={labelClass}>
        Pass %
        <input
          className={fieldClass}
          type="number"
          min={0}
          max={100}
          disabled={disabled}
          value={value.passPercent ?? ''}
          onChange={(e) => set({ passPercent: Number(e.target.value) })}
        />
        {editor ? (
          <DefaultHint inherited={inh} field="passPercent" />
        ) : (
          <InheritedHint label="Inherited" value={inh.passPercent} />
        )}
      </label>
      <label className={labelClass}>
        Cooldown (minutes)
        <input
          className={fieldClass}
          type="number"
          min={0}
          disabled={disabled}
          value={value.cooldownMinutes ?? ''}
          onChange={(e) => set({ cooldownMinutes: Number(e.target.value) })}
        />
        {editor ? (
          <DefaultHint inherited={inh} field="cooldownMinutes" />
        ) : (
          <InheritedHint label="Inherited" value={inh.cooldownMinutes} />
        )}
      </label>
    </>
  )

  const advanced = (
    <>
      <label className={labelClass}>
        Easy count
        <input
          className={fieldClass}
          type="number"
          min={0}
          disabled={disabled}
          value={value.easyCount ?? ''}
          onChange={(e) => set({ easyCount: Number(e.target.value) })}
        />
        {editor ? <DefaultHint inherited={inh} field="easyCount" /> : <InheritedHint label="Inherited" value={inh.easyCount} />}
      </label>
      <label className={labelClass}>
        Medium count
        <input
          className={fieldClass}
          type="number"
          min={0}
          disabled={disabled}
          value={value.mediumCount ?? ''}
          onChange={(e) => set({ mediumCount: Number(e.target.value) })}
        />
        {editor ? (
          <DefaultHint inherited={inh} field="mediumCount" />
        ) : (
          <InheritedHint label="Inherited" value={inh.mediumCount} />
        )}
      </label>
      <label className={labelClass}>
        Hard count
        <input
          className={fieldClass}
          type="number"
          min={0}
          disabled={disabled}
          value={value.hardCount ?? ''}
          onChange={(e) => set({ hardCount: Number(e.target.value) })}
        />
        {editor ? <DefaultHint inherited={inh} field="hardCount" /> : <InheritedHint label="Inherited" value={inh.hardCount} />}
      </label>
      <label className={labelClass}>
        Time limit (minutes, blank = none)
        <input
          className={fieldClass}
          type="number"
          min={1}
          disabled={disabled}
          value={value.timeLimitMinutes ?? ''}
          onChange={(e) =>
            set({ timeLimitMinutes: e.target.value === '' ? null : Number(e.target.value) })
          }
        />
        {editor ? (
          <DefaultHint inherited={inh} field="timeLimitMinutes" />
        ) : (
          <InheritedHint label="Inherited" value={inh.timeLimitMinutes} />
        )}
      </label>
      <label className={labelClass}>
        Max attempts (blank = unlimited)
        <input
          className={fieldClass}
          type="number"
          min={1}
          disabled={disabled}
          value={value.maxAttempts ?? ''}
          onChange={(e) => set({ maxAttempts: e.target.value === '' ? null : Number(e.target.value) })}
        />
        {editor ? <DefaultHint inherited={inh} field="maxAttempts" /> : <InheritedHint label="Inherited" value={inh.maxAttempts} />}
      </label>
      <label className={labelClass}>
        Show answers after submit
        <select
          className={fieldClass}
          disabled={disabled}
          value={value.showAnswersAfterSubmit ?? 'ALWAYS'}
          onChange={(e) => set({ showAnswersAfterSubmit: e.target.value })}
        >
          {SHOW_ANSWER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {editor ? (
          <DefaultHint inherited={inh} field="showAnswersAfterSubmit" />
        ) : (
          <InheritedHint label="Inherited" value={inh.showAnswersAfterSubmit} />
        )}
      </label>
      <label className={`${labelClass} flex items-center gap-2 sm:col-span-2`}>
        <input
          type="checkbox"
          className="h-4 w-4"
          disabled={disabled}
          checked={Boolean(value.shuffleOptions)}
          onChange={(e) => set({ shuffleOptions: e.target.checked })}
        />
        Shuffle answer options
        {editor ? (
          <DefaultHint inherited={inh} field="shuffleOptions" />
        ) : (
          <InheritedHint label="Inherited" value={inh.shuffleOptions} />
        )}
      </label>
      {!isFinal && (
        <label className={`${labelClass} flex items-center gap-2 sm:col-span-2`}>
          <input
            type="checkbox"
            className="h-4 w-4"
            disabled={disabled}
            checked={Boolean(value.requireModuleCompletion)}
            onChange={(e) => set({ requireModuleCompletion: e.target.checked })}
          />
          Require reading the module before the quiz
          {editor ? (
            <DefaultHint inherited={inh} field="requireModuleCompletion" />
          ) : (
            <InheritedHint label="Inherited" value={inh.requireModuleCompletion} />
          )}
        </label>
      )}
      <label className={`${labelClass} flex items-center gap-2 sm:col-span-2`}>
        <input
          type="checkbox"
          className="h-4 w-4"
          disabled={disabled}
          checked={value.advanceToNextOnPass !== false}
          onChange={(e) => set({ advanceToNextOnPass: e.target.checked })}
        />
        After a pass, offer the next module
        {editor ? (
          <DefaultHint inherited={inh} field="advanceToNextOnPass" />
        ) : (
          <InheritedHint label="Inherited" value={inh.advanceToNextOnPass} />
        )}
      </label>
      {isFinal && (
        <>
          <label className={labelClass}>
            Question source
            <select
              className={fieldClass}
              disabled={disabled}
              value={value.source ?? 'OWN_QUESTIONS'}
              onChange={(e) => set({ source: e.target.value })}
            >
              {SOURCE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {editor ? <DefaultHint inherited={inh} field="source" /> : <InheritedHint label="Inherited" value={inh.source} />}
          </label>
          <label className={`${labelClass} flex items-center gap-2 sm:col-span-2`}>
            <input
              type="checkbox"
              className="h-4 w-4"
              disabled={disabled}
              checked={value.requireAllModuleQuizzesPassed !== false}
              onChange={(e) => set({ requireAllModuleQuizzesPassed: e.target.checked })}
            />
            Require all module quizzes passed
            {editor ? (
              <DefaultHint inherited={inh} field="requireAllModuleQuizzesPassed" />
            ) : (
              <InheritedHint label="Inherited" value={inh.requireAllModuleQuizzesPassed} />
            )}
          </label>
        </>
      )}
    </>
  )

  if (!editor) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <p className={`${sectionLabel} sm:col-span-2`}>Quiz rules</p>
        {primary}
        {advanced}
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <p className={sectionLabel}>Quiz rules</p>
      <div className="grid gap-4 sm:grid-cols-2">{primary}</div>
      <button
        type="button"
        className="text-left text-sm font-semibold text-navy"
        onClick={() => setAdvancedOpen((v) => !v)}
      >
        Advanced {advancedOpen ? '▾' : '▸'}
      </button>
      {advancedOpen && <div className="grid gap-4 sm:grid-cols-2">{advanced}</div>}
    </div>
  )
}

export function quizSettingsPayload(form, isFinal = false) {
  const body = {
    questionCount: Number(form.questionCount),
    easyCount: Number(form.easyCount),
    mediumCount: Number(form.mediumCount),
    hardCount: Number(form.hardCount),
    passPercent: Number(form.passPercent),
    timeLimitMinutes: form.timeLimitMinutes === '' || form.timeLimitMinutes == null ? null : Number(form.timeLimitMinutes),
    maxAttempts: form.maxAttempts === '' || form.maxAttempts == null ? null : Number(form.maxAttempts),
    cooldownMinutes: Number(form.cooldownMinutes),
    shuffleOptions: Boolean(form.shuffleOptions),
    showAnswersAfterSubmit: form.showAnswersAfterSubmit,
    requireModuleCompletion: Boolean(form.requireModuleCompletion),
    advanceToNextOnPass: form.advanceToNextOnPass !== false,
  }
  if (isFinal) {
    body.source = form.source ?? 'OWN_QUESTIONS'
    body.requireAllModuleQuizzesPassed = form.requireAllModuleQuizzesPassed !== false
  }
  return body
}