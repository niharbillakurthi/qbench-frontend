import { Link } from 'react-router-dom'
import { flatten, humanLockReason, isModuleDone } from '../../../shared/hooks/useModuleProgress'

export const coursePath = (courseSlug) => `/courses/${courseSlug}`

export const modulePath = (courseSlug, path) => {
  const parts = Array.isArray(path) ? path : String(path ?? '').split('/').filter(Boolean)
  return `/courses/${courseSlug}/modules/${parts.join('/')}`
}

export const quizPath = (courseSlug, quizId) => `/courses/${courseSlug}/quizzes/${quizId}`

export function CheckMark({ className = 'h-3.5 w-3.5' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={`fill-none stroke-white ${className}`}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3.5 8.2 3 3 6-6.2" />
    </svg>
  )
}

/** Course navigation: title, overall progress, and every module with its state. `inline` drops the sticky frame. */
export function ModuleSidebar({
  courseSlug,
  courseTitle,
  outline,
  current,
  completed,
  percent,
  inline = false,
  quizzes = null,
  currentQuizId = null,
  lessonProgress = null,
  moduleGates = null,
}) {
  const lessonById = lessonProgress instanceof Map ? lessonProgress : new Map()
  const gateByRoot = new Map()
  for (const gate of moduleGates ?? []) {
    if (gate?.moduleId != null) gateByRoot.set(gate.moduleId, gate)
  }
  const rows = outline.flatMap((node) => withDepth(node, 0))
  const total = flatten(outline).length
  const finished = flatten(outline).filter((node) => isModuleDone(completed, node.id)).length
  const quizByModule = new Map()
  let finalQuiz = null
  for (const item of quizzes ?? []) {
    if (item.kind === 'FINAL') finalQuiz = item
    else if (item.moduleId != null) quizByModule.set(item.moduleId, item)
  }
  const showQuizzes = quizzes && quizzes.length > 0

  return (
    <div
      className={
        inline ? 'bg-surface' : 'sticky top-24 h-[calc(100vh-6rem)] overflow-y-auto overscroll-contain bg-surface'
      }
    >
      <div className="border-b border-line p-5">
        <Link
          to={coursePath(courseSlug)}
          className="text-xs font-bold tracking-[0.14em] text-mute uppercase no-underline"
        >
          Course
        </Link>
        <h2 className="mt-1 font-display text-xl font-bold text-navy">{courseTitle}</h2>
        <div
          role="progressbar"
          aria-label="Course progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-4 h-1 bg-line"
        >
          <div className="h-full bg-navy transition-[width] duration-500" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-mute">
          {percent}% complete · {finished} of {total} modules
        </p>
      </div>
      <nav aria-label="Modules">
        <ol>
          {showQuizzes
            ? outline.map((root) => (
                <OutlineGroup
                  key={root.id}
                  root={root}
                  courseSlug={courseSlug}
                  current={current}
                  completed={completed}
                  quiz={quizByModule.get(root.id)}
                  currentQuizId={currentQuizId}
                  lessonById={lessonById}
                  gate={gateByRoot.get(root.id)}
                />
              ))
            : rows.map(({ node, depth }) => (
                <ModuleRow
                  key={node.id}
                  node={node}
                  depth={depth}
                  courseSlug={courseSlug}
                  current={current}
                  completed={completed}
                  lessonById={lessonById}
                />
              ))}
          {showQuizzes && finalQuiz && (
            <QuizRow quiz={finalQuiz} courseSlug={courseSlug} depth={0} currentQuizId={currentQuizId} finalLabel />
          )}
        </ol>
      </nav>
    </div>
  )
}

function OutlineGroup({ root, courseSlug, current, completed, quiz, currentQuizId, lessonById, gate }) {
  const rows = withDepth(root, 0)
  const rootLocked = gate && gate.unlocked === false
  return (
  <>
      {rows.map(({ node, depth }) => (
        <ModuleRow
          key={node.id}
          node={node}
          depth={depth}
          courseSlug={courseSlug}
          current={current}
          completed={completed}
          lessonById={lessonById}
          forceLocked={rootLocked}
          lockReason={gate?.lockReason}
        />
      ))}
      {quiz && <QuizRow quiz={quiz} courseSlug={courseSlug} depth={1} currentQuizId={currentQuizId} locked={rootLocked} />}
  </>
  )
}

function ModuleRow({ node, depth, courseSlug, current, completed, lessonById, forceLocked, lockReason }) {
  const isCurrent = node.id === current
  const isDone = isModuleDone(completed, node.id)
  const lesson = lessonById?.get(Number(node.id))
  const inProgress = !isDone && lesson && (lesson.readingActiveSeconds > 0 || Number(lesson.videoPercent) > 0)
  const locked = Boolean(forceLocked || node.locked)
  const reason = humanLockReason(node.lockReason ?? lockReason)
  const inner = (
    <>
      {locked ? (
        <span className="grid h-[18px] w-[18px] flex-none place-items-center text-mute" title={reason || 'Locked'}>
          <LockGlyph className="h-3.5 w-3.5" />
        </span>
      ) : isDone ? (
        <span className="grid h-[18px] w-[18px] flex-none place-items-center rounded-full bg-navy">
          <CheckMark className="h-3 w-3" />
        </span>
      ) : (
        <span
          aria-hidden="true"
          className={`h-[18px] w-[18px] flex-none rounded-full border-2 ${
            isCurrent || inProgress ? 'border-navy' : 'border-mute/50'
          } ${inProgress && !isCurrent ? 'ring-2 ring-navy/30 ring-offset-1' : ''}`}
        />
      )}
      <span className="min-w-0">
        <span className="mr-1.5 text-mute">{node.number}</span>
        {node.title}
        {locked && reason && <span className="mt-0.5 block text-xs font-normal text-mute">{reason}</span>}
      </span>
    </>
  )
  return (
    <li>
      {locked ? (
        <div
          style={{ paddingLeft: 16 + depth * 16 }}
          className="flex min-h-11 items-center gap-3 border-l-4 border-transparent py-2 pr-4 text-sm text-ink/80"
          title={reason || 'Locked'}
        >
          {inner}
        </div>
      ) : (
        <Link
          to={modulePath(courseSlug, node.path)}
          aria-current={isCurrent ? 'page' : undefined}
          style={{ paddingLeft: 16 + depth * 16 }}
          className={`flex min-h-11 items-center gap-3 border-l-4 py-2 pr-4 text-sm no-underline hover:bg-soft ${
            isCurrent ? 'border-navy bg-soft font-semibold text-navy' : 'border-transparent text-ink'
          }`}
        >
          {inner}
        </Link>
      )}
    </li>
  )
}

function LockGlyph({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function QuizRow({ quiz, courseSlug, depth, currentQuizId, finalLabel, locked }) {
  const active = String(quiz.id) === String(currentQuizId) || String(quiz.quizId) === String(currentQuizId)
  const quizId = quiz.id ?? quiz.quizId
  const label = finalLabel ? 'Final quiz' : quiz.title ?? 'Module quiz'
  const passed = quizPassed(quiz)
  const blocked = locked || quiz.canStart === false
  const content = (
    <>
        {passed ? (
          <span className="grid h-[18px] w-[18px] flex-none place-items-center rounded-full bg-navy" title="Passed">
            <CheckMark className="h-3 w-3" />
          </span>
        ) : (
          <span
            aria-hidden="true"
            className={`h-[18px] w-[18px] flex-none rounded-full border-2 ${active ? 'border-navy bg-navy/10' : 'border-mute/50'}`}
          />
        )}
      <span className="min-w-0">
        <span className="block text-navy">{label}</span>
        <span className="text-xs text-mute">{quizStatusLabel(quiz, passed, locked)}</span>
      </span>
    </>
  )
  return (
    <li>
      {blocked && !passed ? (
        <div
          style={{ paddingLeft: 16 + depth * 16 }}
          className="flex min-h-11 items-center gap-3 border-l-4 border-transparent py-2 pr-4 text-sm text-ink/80"
        >
          {content}
        </div>
      ) : (
        <Link
          to={quizPath(courseSlug, quizId)}
          aria-current={active ? 'page' : undefined}
          style={{ paddingLeft: 16 + depth * 16 }}
          className={`flex min-h-11 items-center gap-3 border-l-4 py-2 pr-4 text-sm no-underline hover:bg-soft ${
            active ? 'border-navy bg-soft font-semibold text-navy' : 'border-transparent text-ink'
          }`}
        >
          {content}
        </Link>
      )}
    </li>
  )
}

function quizPassed(quiz) {
  const rules = quiz.settings
  const best = quiz.bestPercent != null ? Number(quiz.bestPercent) : null
  return Boolean(rules && best != null && best >= Number(rules.passPercent))
}

function quizStatusLabel(quiz, passed = quizPassed(quiz), locked) {
  if (passed) {
    const best = quiz.bestPercent != null ? Number(quiz.bestPercent) : null
    return best != null ? `Passed · ${Math.round(best)}%` : 'Passed'
  }
  if (locked || quiz.canStart === false) {
    if (quiz.canStartReason) return `Locked · ${quiz.canStartReason}`
    return 'Locked'
  }
  if (quiz.inProgressAttemptId) return 'In progress'
  const cooldown = Number(quiz.cooldownRemainingSeconds)
  if (cooldown > 0) return `Cooldown · ${formatCooldown(cooldown)}`
  const best = quiz.bestPercent != null ? Number(quiz.bestPercent) : null
  if (best != null) return `Ready · Best ${Math.round(best)}%`
  return 'Ready'
}

function formatCooldown(seconds) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  if (m <= 0) return `${s}s`
  return s ? `${m}m ${s}s` : `${m} min`
}

function withDepth(node, depth) {
  return [{ node, depth }, ...(node.children ?? []).flatMap((child) => withDepth(child, depth + 1))]
}