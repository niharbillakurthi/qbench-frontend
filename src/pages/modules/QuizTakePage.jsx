import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ModuleQuiz } from './components/ModuleQuiz'
import { useCourseTree } from '../../api/queries'
import { coursePath, modulePath } from './components/ModuleSidebar'
import { findModuleById, useCompleted } from '../../shared/hooks/useModuleProgress'

export default function QuizTakePage() {
  const { slug, quizId } = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [, setCompleted] = useCompleted(slug)
  const [nextModulePath, setNextModulePath] = useState(null)
  const [advanceOnPass, setAdvanceOnPass] = useState(true)
  const [moduleId, setModuleId] = useState(null)
  const tree = useCourseTree(slug)
  const moduleNumber = findModuleById(tree.data?.nodes ?? [], moduleId)?.number

  const onSummary = useCallback(
    (data) => {
      if (data?.moduleId != null) setModuleId(data.moduleId)
      const allow =
        data?.settings?.advanceToNextOnPass !== false && data?.advanceToNextOnPass !== false
      setAdvanceOnPass(allow)
      const next = data?.nextModule
      setNextModulePath(next?.path ? modulePath(slug, next.path) : null)
    },
    [slug]
  )

  const onPassed = useCallback(
    (info) => {
      client.invalidateQueries({ queryKey: ['student-course-quizzes'] })
      const moduleId = info?.moduleId
      if (moduleId == null) return
      setCompleted(moduleId, true)
      api(`/student/modules/${moduleId}/complete`, { method: 'POST' }, { redirectOnAuthFailure: false }).catch(
        () => {}
      )
    },
    [client, setCompleted]
  )

  const onAutoAdvance = useCallback(() => {
    if (nextModulePath) navigate(nextModulePath)
  }, [navigate, nextModulePath])

  return (
    <div className="page-under-header bg-card">
      <div className="mx-auto max-w-3xl px-5 py-8 sm:px-8">
        <nav className="text-sm text-mute">
          <Link to={coursePath(slug)} className="font-semibold text-navy no-underline hover:underline">
            Back to course
          </Link>
        </nav>
        <ModuleQuiz
          quizId={quizId}
          courseSlug={slug}
          nextModulePath={advanceOnPass ? nextModulePath : null}
          autoAdvanceSeconds={advanceOnPass && nextModulePath ? 8 : 0}
          onAutoAdvance={onAutoAdvance}
          onPassed={onPassed}
          onSummary={onSummary}
          moduleNumber={moduleNumber}
        />
      </div>
    </div>
  )
}
