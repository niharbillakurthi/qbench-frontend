import { useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery, useQueries, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { api, ApiError } from '../../api/client'
import { useToast } from '../../shared/components/Toast'
import { AdminPageHeader, AdminStatusPill } from './components/AdminUi'
import { btnSecondary, fieldClass, panelClass } from './components/admin.css'
import { CourseQuizSection } from './components/CourseQuizSection'

function chipFromStatus(line, activeCount) {
  const text = line ?? ''
  if (/no questions/i.test(text) || activeCount === 0) {
    return { tone: 'bad', label: 'No questions' }
  }
  if (/^Ready/i.test(text)) {
    return { tone: 'ok', label: 'Ready' }
  }
  const add = text.match(/Add (\d+) more/i)
  if (add) {
    return { tone: 'warn', label: `Add ${add[1]} more` }
  }
  return { tone: 'warn', label: text || '—' }
}

function moduleLabel(quiz) {
  if (quiz.moduleTitle) return quiz.moduleTitle
  if (quiz.kind === 'FINAL') return '—'
  return quiz.title?.replace(/ quiz$/i, '') ?? '—'
}

export function QuizzesPage() {
  const toast = useToast()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [defaultsOpen, setDefaultsOpen] = useState(false)
  const firstCourse = useRef(true)

  const courses = useQuery({
    queryKey: ['admin-courses', 'active'],
    queryFn: () => api('/admin/courses'),
  })

  const courseList = courses.data ?? []
  const courseId = params.get('course') || (courseList[0] ? String(courseList[0].id) : '')

  useEffect(() => {
    if (!courseList.length || !firstCourse.current) return
    firstCourse.current = false
    if (!params.get('course')) {
      setParams({ course: String(courseList[0].id) }, { replace: true })
    }
  }, [courseList, params, setParams])

  const quizzes = useQuery({
    queryKey: ['admin-quizzes', courseId],
    queryFn: () => api(`/admin/quizzes?courseId=${courseId}`),
    enabled: Boolean(courseId),
  })

  const metaQueries = useQueries({
    queries: (quizzes.data ?? []).map((quiz) => ({
      queryKey: ['admin-quiz-meta', quiz.id],
      queryFn: () => api(`/admin/quizzes/${quiz.id}`),
      enabled: Boolean(quiz.id),
      staleTime: 60_000,
    })),
  })

  const metaById = useMemo(() => {
    const map = new Map()
    ;(quizzes.data ?? []).forEach((quiz, index) => {
      const meta = metaQueries[index]?.data
      if (meta) map.set(quiz.id, meta)
    })
    return map
  }, [quizzes.data, metaQueries])

  const rows = quizzes.data ?? []
  const moduleQuizzes = rows.filter((q) => q.kind !== 'FINAL')
  const finalQuiz = rows.find((q) => q.kind === 'FINAL')

  const switchCourse = (event) => {
    setParams({ course: event.target.value })
  }

  const courseTitle = courseList.find((c) => String(c.id) === String(courseId))?.title

  const publishAct = useMutation({
    mutationFn: ({ quizId, publish }) =>
      api(`/admin/quizzes/${quizId}/${publish ? 'publish' : 'unpublish'}`, { method: 'POST', body: '{}' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['admin-quizzes', courseId] })
      toast('Quiz visibility updated')
    },
    onError: (error) => toast(error instanceof ApiError ? error.message : 'Update failed', 'err'),
  })

  return (
    <div>
      <AdminPageHeader
        title="Quizzes"
        description="One quiz per top-level module plus a final exam — created automatically when you add a module. Open Edit to add questions or import from Excel."
      />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-sm sm:max-w-md">
          <span className="shrink-0 text-mute">Course</span>
          <select className={fieldClass} value={courseId} onChange={switchCourse} disabled={!courseList.length}>
            {courseList.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </label>
        {courseId && (
          <button type="button" className={btnSecondary} onClick={() => setDefaultsOpen((v) => !v)}>
            {defaultsOpen ? 'Hide course defaults' : 'Course quiz defaults'}
          </button>
        )}
      </div>
      {defaultsOpen && courseId && (
        <div className="mt-4">
          <CourseQuizSection courseId={Number(courseId)} />
        </div>
      )}
      {quizzes.isLoading && <p className="mt-6 text-sm text-mute">Loading quizzes…</p>}
      {quizzes.error && (
        <p role="alert" className="mt-4 text-danger">
          {quizzes.error.message}
        </p>
      )}
      {!quizzes.isLoading && courseId && (
        <div className={`mt-6 grid gap-3 ${panelClass} p-4`}>
          {moduleQuizzes.length === 0 && !finalQuiz && (
            <p className="text-sm text-mute">No quizzes for this course yet.</p>
          )}
          <ul className="divide-y divide-line rounded-xl border border-line">
            {moduleQuizzes.map((quiz) => (
              <QuizRow
                key={quiz.id}
                quiz={quiz}
                meta={metaById.get(quiz.id)}
                courseTitle={courseTitle}
                onPublish={(publish) => publishAct.mutate({ quizId: quiz.id, publish })}
                publishing={publishAct.isPending}
              />
            ))}
          </ul>
          {finalQuiz && moduleQuizzes.length > 0 && <hr className="border-line" />}
          {finalQuiz && (
            <ul className="divide-y divide-line rounded-xl border border-line">
              <QuizRow
                quiz={finalQuiz}
                meta={metaById.get(finalQuiz.id)}
                courseTitle={courseTitle}
                finalQuiz
                onPublish={(publish) => publishAct.mutate({ quizId: finalQuiz.id, publish })}
                publishing={publishAct.isPending}
              />
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

function QuizRow({ quiz, meta, finalQuiz, onPublish, publishing }) {
  const statusLine = quiz.statusLine ?? meta?.readyStatus ?? meta?.statusLine ?? ''
  const active = meta?.activeQuestions ?? quiz.activeQuestions
  const chip = chipFromStatus(statusLine, active)
  const slash = statusLine.match(/(\d+)\/(\d+)/)
  const qCount = quiz.questionCount ?? meta?.questionCount ?? (slash ? Number(slash[2]) : null)
  const published = String(quiz.status ?? meta?.status) === 'PUBLISHED'
  const visibility = published ? { tone: 'ok', label: 'Published' } : { tone: 'warn', label: 'Draft' }

  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-navy">{quiz.title}</p>
        <p className="mt-1 text-sm text-mute">
          {finalQuiz ? 'Final exam' : `Module · ${moduleLabel(quiz)}`}
          {qCount != null ? ` · ${qCount} questions per attempt` : ''}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <AdminStatusPill tone={visibility.tone}>{visibility.label}</AdminStatusPill>
        <AdminStatusPill tone={chip.tone}>{chip.label}</AdminStatusPill>
        <button
          type="button"
          className={btnSecondary}
          disabled={publishing}
          onClick={() => onPublish?.(!published)}
        >
          {published ? 'Unpublish' : 'Publish'}
        </button>
        <Link
          to={`/admin/quizzes/${quiz.id}`}
          className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-semibold text-white no-underline"
        >
          Edit
        </Link>
      </div>
    </li>
  )
}