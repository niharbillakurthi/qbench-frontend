import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError, getAccessToken } from '../../api/client'
import { isSuperAdmin, useAuth } from '../../shared/auth/AuthContext'
import { useConfirm } from '../../shared/components/Confirm'
import { useToast } from '../../shared/components/Toast'
import { VideoPlayer } from '../../shared/components/VideoPlayer'
import { AdminCardsSkeleton } from '../../shared/components/Skeleton'
import { AdminPageHeader } from './components/AdminUi'
import { btnPrimary, btnGhost, fieldClass, labelClass } from './components/admin.css'
import { MediaPicker } from './MediaLibraryPage'
const LEVELS = [
  { value: '', label: 'Not set' },
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
]

export function CoursesPage() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const navigate = useNavigate()
  const [deletedView, setDeletedView] = useState(false)
  const [editorId, setEditorId] = useState(null)
  const [editorFocus, setEditorFocus] = useState(null)
  const [menuId, setMenuId] = useState(null)
  const [dragId, setDragId] = useState(null)
  const [overId, setOverId] = useState(null)

  const openEditor = (id, focus = null) => {
    setEditorFocus(focus)
    setEditorId(id)
  }

  const list = useQuery({
    queryKey: ['admin-courses', deletedView ? 'deleted' : 'active'],
    queryFn: () => api(`/admin/courses?deletedOnly=${deletedView}`),
  })

  const refresh = () => client.invalidateQueries({ queryKey: ['admin-courses'] })

  const act = async (path, init, ok) => {
    try {
      const result = await api(path, init)
      toast(ok)
      await refresh()
      return result
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'That did not work', 'err')
      return null
    }
  }

  const create = async () => {
    try {
      const created = await api('/admin/courses', {
        method: 'POST',
        body: JSON.stringify({ title: 'New course' }),
      })
      await refresh()
      openEditor(created.id)
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Could not create the course', 'err')
    }
  }

  const courses = list.data ?? []

  const onDrop = async (targetId) => {
    if (deletedView || !dragId || dragId === targetId) return
    const ids = courses.map((course) => course.id)
    const from = ids.indexOf(dragId)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return
    ids.splice(from, 1)
    ids.splice(to, 0, dragId)
    setDragId(null)
    setOverId(null)
    await act('/admin/courses/reorder', { method: 'PATCH', body: JSON.stringify({ ids }) }, 'Order saved')
  }

  return (
    <div>
      <AdminPageHeader
        title="Courses"
        description={deletedView ? 'Restore or permanently remove deleted courses.' : 'Catalogue order, status, and module workspaces.'}
        actions={
          <>
            <button type="button" className={btnGhost} onClick={() => setDeletedView((v) => !v)}>
              {deletedView ? 'Active courses' : 'Recently deleted'}
            </button>
            {!deletedView && (
              <button type="button" className={btnPrimary} onClick={create}>
                New course
              </button>
            )}
          </>
        }
      />
      {list.error && (
        <p role="alert" className="mt-4 text-danger">
          {list.error.message}
        </p>
      )}
      {list.isLoading && (
        <AdminCardsSkeleton count={6} className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" />
      )}
      {!deletedView && courses.length > 0 && (
        <p className="mt-3 text-sm text-mute">Drag cards to change catalogue order on the public site.</p>
      )}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => (
          <li key={course.id} className="relative">
            <article
              draggable={!deletedView}
              onDragStart={() => setDragId(course.id)}
              onDragOver={(event) => {
                if (deletedView) return
                event.preventDefault()
                setOverId(course.id)
              }}
              onDrop={() => onDrop(course.id)}
              onDragEnd={() => {
                setDragId(null)
                setOverId(null)
              }}
              className={`flex h-full flex-col rounded-card border border-line bg-card p-4 shadow-card ${overId === course.id && dragId !== course.id ? 'ring-2 ring-navy/30' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {course.productTag && (
                    <p className="text-xs font-bold tracking-wide text-mute uppercase">{course.productTag}</p>
                  )}
                  <h2 className="mt-1 font-display text-lg font-bold text-navy">{course.title}</h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <StatusPill status={course.status} />
                    <IntroBadge course={course} />
                  </div>
                </div>
                <div className="relative shrink-0">
                  <button
                    type="button"
                    className="rounded-lg px-2 py-1 text-lg leading-none"
                    aria-label="Course actions"
                    aria-expanded={menuId === course.id}
                    onClick={() => setMenuId(menuId === course.id ? null : course.id)}
                  >
                    ⋯
                  </button>
                  {menuId === course.id && (
                    <CourseMenu
                      course={course}
                      onClose={() => setMenuId(null)}
                      onEdit={() => {
                        setMenuId(null)
                        openEditor(course.id)
                      }}
                      onIntro={() => {
                        setMenuId(null)
                        openEditor(course.id, 'intro')
                      }}
                      onModules={() => {
                        setMenuId(null)
                        navigate(`/admin/courses/${course.id}/modules`)
                      }}
                      onImportModules={() => {
                        setMenuId(null)
                        navigate(`/admin/courses/${course.id}/modules?import=1`)
                      }}
                      act={act}
                      confirm={confirm}
                      deletedView={deletedView}
                    />
                  )}
                </div>
              </div>
              <p className="mt-3 text-sm text-mute">
                {course.modules} modules · Updated {formatUpdated(course.updatedAt)}
              </p>
              {!deletedView && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
                    onClick={() => openEditor(course.id)}
                  >
                    Edit
                  </button>
                  <Link
                    to={`/admin/courses/${course.id}/modules`}
                    className="rounded-full bg-navy px-3 py-1.5 text-sm font-semibold text-white no-underline"
                  >
                    Modules
                  </Link>
                </div>
              )}
              {deletedView && (
                <div className="mt-4 flex gap-3 text-sm">
                  <button
                    type="button"
                    className="font-semibold text-navy"
                    onClick={() => act(`/admin/courses/${course.id}/restore`, { method: 'POST' }, 'Restored')}
                  >
                    Restore
                  </button>
                  {isSuperAdmin(user) && (
                    <button
                      type="button"
                      className="text-danger"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Permanently delete “${course.title}”?`,
                          message: 'All modules in this course are removed. This cannot be undone.',
                          action: 'Delete permanently',
                          danger: true,
                        })
                        if (ok) await act(`/admin/courses/${course.id}/permanent`, { method: 'DELETE' }, 'Deleted permanently')
                      }}
                    >
                      Delete permanently
                    </button>
                  )}
                </div>
              )}
            </article>
          </li>
        ))}
      </ul>
      {courses.length === 0 && !list.isLoading && (
        <p className="mt-8 rounded-card border border-dashed border-line p-8 text-center text-mute">
          {deletedView ? 'No deleted courses.' : 'No courses yet.'}
          {!deletedView && (
            <button type="button" className="mt-2 block w-full font-semibold text-navy" onClick={create}>
              Create your first course
            </button>
          )}
        </p>
      )}
      {editorId && (
        <CourseEditor
          id={editorId}
          focusSection={editorFocus}
          onClose={() => {
            setEditorId(null)
            setEditorFocus(null)
          }}
        />
      )}
    </div>
  )
}

function hasIntroVideo(course) {
  if (!course?.introVideoType || course.introVideoType === 'NONE') return false
  if (course.introVideoType === 'LINK') return Boolean(course.introVideoUrl)
  if (course.introVideoType === 'UPLOAD') return Boolean(course.introVideoMediaId)
  return false
}

function IntroBadge({ course }) {
  const ok = hasIntroVideo(course)
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? 'bg-success/15 text-success' : 'bg-soft text-mute'}`}
    >
      {ok ? 'Intro video ✓' : 'No intro video'}
    </span>
  )
}

function StatusPill({ status }) {
  const published = status === 'PUBLISHED'
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${published ? 'bg-success/15 text-success' : 'bg-soft text-mute'}`}
    >
      {published ? 'Published' : 'Draft'}
    </span>
  )
}

function CourseMenu({ course, onClose, onEdit, onIntro, onModules, onImportModules, act, confirm, deletedView }) {
  const panel = useRef(null)
  useEffect(() => {
    const onPointer = (event) => {
      if (!panel.current?.contains(event.target)) onClose()
    }
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])
  if (deletedView) return null
  const published = course.status === 'PUBLISHED'
  return (
    <div
      ref={panel}
      role="menu"
      className="absolute right-0 z-50 mt-1 w-52 rounded-xl border border-line bg-card py-1 shadow-panel"
    >
      <MenuItem onClick={onEdit}>Edit</MenuItem>
      <MenuItem onClick={onIntro}>Intro video</MenuItem>
      <MenuItem onClick={onModules}>Open modules</MenuItem>
      <MenuItem onClick={onImportModules}>Import modules</MenuItem>
      <div className="my-1 border-t border-line" />
      <MenuItem
        onClick={() => {
          onClose()
          act(`/admin/courses/${course.id}/duplicate`, { method: 'POST', body: '{}' }, 'Duplicated')
        }}
      >
        Duplicate
      </MenuItem>
      <MenuItem
        onClick={() => {
          onClose()
          act(
            `/admin/courses/${course.id}/duplicate`,
            { method: 'POST', body: JSON.stringify({ includeModules: true }) },
            'Duplicated with modules'
          )
        }}
      >
        Duplicate with modules
      </MenuItem>
      <div className="my-1 border-t border-line" />
      <MenuItem
        onClick={() => {
          onClose()
          act(`/admin/courses/${course.id}/${published ? 'unpublish' : 'publish'}`, { method: 'POST' }, published ? 'Unpublished' : 'Published')
        }}
      >
        {published ? 'Unpublish' : 'Publish'}
      </MenuItem>
      <div className="my-1 border-t border-line" />
      <MenuItem
        danger
        onClick={async () => {
          onClose()
          const ok = await confirm({
            title: `Delete “${course.title}”?`,
            message: published
              ? 'Unpublish the course first, then delete it from Recently deleted if needed.'
              : 'You can restore this course from Recently deleted.',
            action: published ? 'OK' : 'Delete',
            danger: !published,
          })
          if (!ok || published) return
          await act(`/admin/courses/${course.id}`, { method: 'DELETE' }, 'Deleted')
        }}
      >
        Delete
      </MenuItem>
    </div>
  )
}

function MenuItem({ children, onClick, danger = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`block w-full px-3 py-1.5 text-left text-sm hover:bg-soft ${danger ? 'text-danger' : 'text-ink'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function CourseEditor({ id, onClose, focusSection = null }) {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const fileRef = useRef(null)
  const videoFileRef = useRef(null)
  const posterFileRef = useRef(null)
  const introCardRef = useRef(null)
  const scrollBodyRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [videoBusy, setVideoBusy] = useState(false)
  const [videoProgress, setVideoProgress] = useState(null)
  const [picker, setPicker] = useState(null)
  const [form, setForm] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [coverPreview, setCoverPreview] = useState('')
  const [introPreview, setIntroPreview] = useState({ mediaUrl: '', posterUrl: '' })
  const [introEditing, setIntroEditing] = useState(false)
  const [slugState, setSlugState] = useState(null)
  const [seriesTab, setSeriesTab] = useState('basics')
  const dirtyRef = useRef(false)

  const query = useQuery({
    queryKey: ['admin-course', id],
    queryFn: () => api(`/admin/courses/${id}`),
  })
  const tree = useQuery({
    queryKey: ['admin-course-tree', id],
    queryFn: () => api(`/admin/courses/${id}/modules/tree`),
  })
  const previewOptions = flattenModules(tree.data?.nodes ?? [])

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  useEffect(() => {
    if (query.data && !dirty) {
      setForm(fromServer(query.data))
      setCoverPreview(query.data.coverImageUrl || '')
      setIntroPreview({
        mediaUrl: query.data.introVideoMediaUrl || '',
        posterUrl: query.data.introVideoPosterUrl || '',
      })
      setIntroEditing(false)
      setSlugState(null)
    }
  }, [query.data, dirty])

  useEffect(() => {
    if (!form || focusSection !== 'intro') return
    const handle = requestAnimationFrame(() => {
      introCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setIntroEditing(true)
    })
    return () => cancelAnimationFrame(handle)
  }, [form, focusSection])

  useEffect(() => {
    const warn = (event) => {
      if (!dirtyRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  useEffect(() => {
    if (!form) return
    const slug = form.slug.trim()
    if (!slug || slug === query.data?.slug) {
      setSlugState(null)
      return
    }
    const handle = setTimeout(async () => {
      try {
        const result = await api(`/admin/courses/slug-available?slug=${encodeURIComponent(slug)}&excludeId=${id}`)
        setSlugState(result.available ? 'available' : 'taken')
      } catch {
        setSlugState(null)
      }
    }, 300)
    return () => clearTimeout(handle)
  }, [form?.slug, id, query.data?.slug])

  const requestClose = async () => {
    if (dirty) {
      const leave = await confirm({
        title: 'Discard unsaved changes?',
        message: 'Your edits will be lost if you close without saving.',
        action: 'Discard',
        danger: true,
      })
      if (!leave) return
    }
    onClose()
  }

  const change = (patch) => {
    setForm((current) => ({ ...current, ...patch }))
    setDirty(true)
  }

  const fail = async (exception) => {
    if (exception instanceof ApiError && exception.reason === 'CONFLICT') {
      const reload = await confirm({
        title: 'Someone else changed this course',
        message: `${exception.message} Reload their version? Your unsaved edits will be lost.`,
        action: 'Reload',
        danger: true,
      })
      if (reload) {
        setDirty(false)
        await query.refetch()
      }
      return
    }
    toast(exception instanceof ApiError ? exception.message : 'Save failed', 'err')
  }

  const save = async () => {
    if (!form) return
    try {
      const saved = await api(`/admin/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: form.title,
          slug: form.slug,
          subtitle: form.subtitle,
          description: form.description,
          coverMediaId: form.coverMediaId,
          level: form.level || null,
          estimatedHours: form.estimatedHours === '' ? null : Number(form.estimatedHours),
          productTag: form.productTag,
          freePreviewModuleId: form.freePreviewModuleId,
          introVideoType: form.introVideoType,
          introVideoUrl: form.introVideoUrl || null,
          introVideoMediaId: form.introVideoMediaId,
          introVideoPosterMediaId: form.introVideoPosterMediaId,
          introVideoTitle: form.introVideoTitle || null,
          introVideoDurationSeconds:
            form.introVideoDurationSeconds === '' || form.introVideoDurationSeconds == null
              ? null
              : Number(form.introVideoDurationSeconds),
          ...learningRulesBody(form),
          version: form.version,
          seriesPage: seriesPageBody(form),
        }),
      })
      client.setQueryData(['admin-course', id], saved)
      setForm(fromServer(saved))
      setIntroPreview({
        mediaUrl: saved.introVideoMediaUrl || '',
        posterUrl: saved.introVideoPosterUrl || '',
      })
      setDirty(false)
      toast('Saved')
      client.invalidateQueries({ queryKey: ['admin-courses'] })
    } catch (exception) {
      await fail(exception)
    }
  }

  const uploadCover = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const asset = await api('/admin/media', { method: 'POST', body })
      change({ coverMediaId: asset.id })
      setCoverPreview(asset.url)
      toast('Cover uploaded — save to keep')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Upload failed', 'err')
    } finally {
      setUploading(false)
    }
  }

  const removeCover = () => {
    change({ coverMediaId: null })
    setCoverPreview('')
  }

  const uploadMedia = async (file, kind) => {
    if (!file) return null
    const init = await api('/admin/media/uploads/init', {
      method: 'POST',
      body: JSON.stringify({
        kind,
        fileName: file.name,
        size: file.size,
        contentType: file.type || (kind === 'VIDEO' ? 'video/mp4' : 'image/jpeg'),
      }),
    })
    const target = init.upload
    const headers = {
      ...(target.headers ?? {}),
      ...(target.mode === 'local' ? { Authorization: `Bearer ${getAccessToken() || ''}` } : {}),
    }
    const response = await fetch(target.url, { method: 'PUT', headers, body: file })
    if (!response.ok) throw new Error('Upload failed')
    setVideoProgress(100)
    return api(`/admin/media/uploads/${init.id}/complete`, { method: 'POST', body: '{}' })
  }

  const uploadIntroVideo = async (file) => {
    if (!file) return
    setVideoBusy(true)
    setVideoProgress(0)
    try {
      const done = await uploadMedia(file, 'VIDEO')
      change({
        introVideoType: 'UPLOAD',
        introVideoMediaId: done.id,
        introVideoUrl: '',
        introVideoTitle: form.introVideoTitle || done.displayName || file.name,
        introVideoDurationSeconds:
          form.introVideoDurationSeconds || done.durationSeconds || '',
      })
      setIntroPreview((current) => ({
        ...current,
        mediaUrl: `/api/media/${done.key}/stream`,
      }))
      toast('Intro video ready — save to keep')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : exception.message || 'Upload failed', 'err')
    } finally {
      setVideoBusy(false)
      setVideoProgress(null)
    }
  }

  const uploadIntroPoster = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const done = await uploadMedia(file, 'IMAGE')
      change({ introVideoPosterMediaId: done.id })
      setIntroPreview((current) => ({
        ...current,
        posterUrl: `/api/media/${done.key}`,
      }))
      toast('Poster ready — save to keep')
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : exception.message || 'Upload failed', 'err')
    } finally {
      setUploading(false)
    }
  }

  const clearIntroFields = () => {
    change({
      introVideoType: 'NONE',
      introVideoUrl: '',
      introVideoMediaId: null,
      introVideoPosterMediaId: null,
      introVideoTitle: '',
      introVideoDurationSeconds: '',
    })
    setIntroPreview({ mediaUrl: '', posterUrl: '' })
    setIntroEditing(false)
  }

  const removeIntro = async () => {
    const ok = await confirm({
      title: 'Remove intro video?',
      message: 'Visitors will no longer see an intro on the course page. This is saved immediately.',
      action: 'Remove',
      danger: true,
    })
    if (!ok || !form) return
    const next = {
      ...form,
      introVideoType: 'NONE',
      introVideoUrl: '',
      introVideoMediaId: null,
      introVideoPosterMediaId: null,
      introVideoTitle: '',
      introVideoDurationSeconds: '',
    }
    setForm(next)
    setIntroPreview({ mediaUrl: '', posterUrl: '' })
    setIntroEditing(false)
    setDirty(true)
    try {
      const saved = await api(`/admin/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: next.title,
          slug: next.slug,
          subtitle: next.subtitle,
          description: next.description,
          coverMediaId: next.coverMediaId,
          level: next.level || null,
          estimatedHours: next.estimatedHours === '' ? null : Number(next.estimatedHours),
          productTag: next.productTag,
          freePreviewModuleId: next.freePreviewModuleId,
          introVideoType: 'NONE',
          introVideoUrl: null,
          introVideoMediaId: null,
          introVideoPosterMediaId: null,
          introVideoTitle: null,
          introVideoDurationSeconds: null,
          ...learningRulesBody(next),
          version: next.version,
        }),
      })
      client.setQueryData(['admin-course', id], saved)
      setForm(fromServer(saved))
      setDirty(false)
      toast('Intro video removed')
      client.invalidateQueries({ queryKey: ['admin-courses'] })
    } catch (exception) {
      await fail(exception)
    }
  }

  if (query.error) return <p className="text-danger">{query.error.message}</p>

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30" role="presentation" onClick={requestClose}>
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-line bg-card shadow-panel"
        role="dialog"
        aria-label="Edit course"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-card px-4 py-3">
          <EditorTitle form={form} data={query.data} dirty={dirty} />
          <div className="flex gap-2">
            <button type="button" className="rounded-full border border-line px-3 py-1.5 text-sm" onClick={requestClose}>
              Close
            </button>
            <button
              type="button"
              className="rounded-full bg-navy px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              disabled={!form || !dirty || slugState === 'taken'}
              onClick={save}
            >
              Save
            </button>
          </div>
        </header>
        {form && (
          <div className="flex flex-wrap gap-1 border-b border-line px-4 py-2" role="tablist" aria-label="Course sections">
            {SERIES_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={seriesTab === tab.id}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  seriesTab === tab.id ? 'bg-navy text-white' : 'text-navy hover:bg-soft'
                }`}
                onClick={() => setSeriesTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
        {form && <SeriesPreview tab={seriesTab} form={form} />}
        {query.isLoading || !form ? (
          <div className="flex-1 p-4">
            <div className="h-8 w-48 animate-pulse rounded-lg bg-soft" />
            <div className="mt-4 h-64 animate-pulse rounded-xl bg-soft" />
          </div>
        ) : (
          <div ref={scrollBodyRef} className="flex-1 overflow-y-auto p-4">
            {seriesTab !== 'basics' ? (
              <SeriesTabFields tab={seriesTab} form={form} change={change} />
            ) : (
            <div className="grid gap-4">
              <label className={labelClass}>
                Title
                <input className={fieldClass} value={form.title} maxLength={200} onChange={(e) => change({ title: e.target.value })} />
              </label>
              <label className={labelClass}>
                Subtitle
                <input className={fieldClass} value={form.subtitle} maxLength={160} onChange={(e) => change({ subtitle: e.target.value })} />
              </label>
              <IntroVideoCard
                form={form}
                introPreview={introPreview}
                introEditing={introEditing}
                setIntroEditing={setIntroEditing}
                introCardRef={introCardRef}
                videoFileRef={videoFileRef}
                posterFileRef={posterFileRef}
                videoBusy={videoBusy}
                videoProgress={videoProgress}
                uploading={uploading}
                change={change}
                setIntroPreview={setIntroPreview}
                setPicker={setPicker}
                uploadIntroVideo={uploadIntroVideo}
                uploadIntroPoster={uploadIntroPoster}
                removeIntro={removeIntro}
                clearIntroFields={clearIntroFields}
              />
              <label className={labelClass}>
                Slug
                <input className={fieldClass} value={form.slug} maxLength={120} onChange={(e) => change({ slug: e.target.value })} />
                {slugState === 'taken' && <span className="mt-1 text-xs text-danger">That slug is already in use</span>}
                {slugState === 'available' && <span className="mt-1 text-xs text-mute">Slug is available</span>}
              </label>
              <label className={labelClass}>
                Description
                <textarea
                  className={`${fieldClass} min-h-28 py-2`}
                  maxLength={8000}
                  value={form.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </label>
              <div>
                <p className={labelClass.split(' ')[0]}>Cover image</p>
                {(coverPreview || form.coverMediaId) && (
                  <div className="mt-2 overflow-hidden rounded-xl border border-line">
                    {coverPreview ? (
                      <img src={coverPreview} alt="" className="max-h-40 w-full object-cover" />
                    ) : (
                      <p className="px-3 py-2 text-sm text-mute">Media #{form.coverMediaId}</p>
                    )}
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={(e) => uploadCover(e.target.files?.[0])} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                  >
                    {uploading ? 'Uploading…' : 'Upload cover'}
                  </button>
                  {form.coverMediaId && (
                    <button type="button" className="text-sm text-danger" onClick={removeCover}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <label className={labelClass}>
                Level
                <select className={fieldClass} value={form.level} onChange={(e) => change({ level: e.target.value })}>
                  {LEVELS.map((opt) => (
                    <option key={opt.value || 'none'} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Estimated hours
                <input
                  className={fieldClass}
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={form.estimatedHours}
                  onChange={(e) => change({ estimatedHours: e.target.value })}
                />
              </label>
              {isSuperAdmin(user) && (
                <div className="grid gap-3 rounded-xl border border-line p-4">
                  <p className="text-sm font-semibold text-navy">Learning rules</p>
                  <label className={labelClass}>
                    Video complete threshold (%)
                    <input
                      className={fieldClass}
                      type="number"
                      min="1"
                      max="100"
                      value={form.videoCompletePercent}
                      onChange={(e) => change({ videoCompletePercent: e.target.value })}
                    />
                  </label>
                  <label className={labelClass}>
                    Minimum reading ratio (0.01–1)
                    <input
                      className={fieldClass}
                      type="number"
                      min="0.01"
                      max="1"
                      step="0.01"
                      value={form.readingMinRatio}
                      onChange={(e) => change({ readingMinRatio: e.target.value })}
                    />
                  </label>
                  <label className={labelClass}>
                    Reading speed (words per minute)
                    <input
                      className={fieldClass}
                      type="number"
                      min="80"
                      max="400"
                      value={form.readingWpm}
                      onChange={(e) => change({ readingWpm: e.target.value })}
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.requireLessonsForQuiz}
                      onChange={(e) => change({ requireLessonsForQuiz: e.target.checked })}
                    />
                    Require all lessons before module quiz
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.sequentialModules}
                      onChange={(e) => change({ sequentialModules: e.target.checked })}
                    />
                    Sequential modules (unlock after quiz)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.requireAllQuizzesForFinal}
                      onChange={(e) => change({ requireAllQuizzesForFinal: e.target.checked })}
                    />
                    Require all module quizzes before final
                  </label>
                </div>
              )}
              <label className={labelClass}>
                Product tag
                <input className={fieldClass} value={form.productTag} maxLength={80} onChange={(e) => change({ productTag: e.target.value })} />
              </label>
              {isSuperAdmin(user) && (
                <label className={labelClass}>
                  Free preview module
                  <select
                    className={fieldClass}
                    value={form.freePreviewModuleId ?? ''}
                    onChange={(e) =>
                      change({ freePreviewModuleId: e.target.value ? Number(e.target.value) : null })
                    }
                  >
                    <option value="">None</option>
                    {previewOptions.map((mod) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.number ? `${mod.number} · ${mod.title}` : mod.title}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 text-xs text-mute">
                    {form.freePreviewModuleId
                      ? 'That module (and its sub-modules) stay readable without a grant.'
                      : 'Free preview: None. Only the intro video is public.'}
                  </span>
                </label>
              )}
              <p className="text-sm text-mute">
                <Link to={`/admin/quizzes?course=${id}`} className="font-semibold text-navy no-underline hover:underline">
                  Quiz defaults & imports →
                </Link>
              </p>
              <div className="border-t border-line pt-4">
                <button
                  type="button"
                  className="text-sm font-semibold text-danger"
                  onClick={async () => {
                    const published = query.data?.status === 'PUBLISHED'
                    const ok = await confirm({
                      title: `Delete “${form.title}”?`,
                      message: published
                        ? 'Unpublish the course before deleting it.'
                        : 'You can restore it from Recently deleted on the courses list.',
                      action: published ? 'OK' : 'Delete',
                      danger: !published,
                    })
                    if (!ok || published) return
                    try {
                      await api(`/admin/courses/${id}`, { method: 'DELETE' })
                      toast('Deleted')
                      client.invalidateQueries({ queryKey: ['admin-courses'] })
                      onClose()
                    } catch (exception) {
                      toast(exception instanceof ApiError ? exception.message : 'Delete failed', 'err')
                    }
                  }}
                >
                  Delete course
                </button>
              </div>
            </div>
            )}
          </div>
        )}
        {picker === 'video' && (
          <MediaPicker
            kind="VIDEO"
            onClose={() => setPicker(null)}
            onPick={(asset) => {
              change({
                introVideoType: 'UPLOAD',
                introVideoMediaId: asset.id,
                introVideoUrl: '',
                introVideoTitle: form.introVideoTitle || asset.displayName || asset.originalName,
                introVideoDurationSeconds: form.introVideoDurationSeconds || asset.durationSeconds || '',
              })
              setIntroPreview((current) => ({
                ...current,
                mediaUrl: `/api/media/${asset.key}/stream`,
              }))
              setPicker(null)
            }}
          />
        )}
        {picker === 'poster' && (
          <MediaPicker
            kind="IMAGE"
            onClose={() => setPicker(null)}
            onPick={(asset) => {
              change({ introVideoPosterMediaId: asset.id })
              setIntroPreview((current) => ({
                ...current,
                posterUrl: `/api/media/${asset.key}`,
              }))
              setPicker(null)
            }}
          />
        )}
      </aside>
    </div>
  )
}

function formatIntroDuration(seconds) {
  if (seconds == null || seconds === '') return null
  const total = Number(seconds)
  if (!Number.isFinite(total) || total < 0) return null
  const m = Math.floor(total / 60)
  const s = Math.round(total % 60)
  if (m === 0) return `${s}s`
  if (s === 0) return `${m} min`
  return `${m}:${String(s).padStart(2, '0')}`
}

function youtubeThumbFromUrl(raw) {
  try {
    const url = new URL(String(raw).trim())
    const host = url.hostname.replace(/^www\./, '')
    let id = null
    if (host.includes('youtu')) {
      id = url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop()
    }
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''
  } catch {
    return ''
  }
}

function IntroVideoCard({
  form,
  introPreview,
  introEditing,
  setIntroEditing,
  introCardRef,
  videoFileRef,
  posterFileRef,
  videoBusy,
  videoProgress,
  uploading,
  change,
  setIntroPreview,
  setPicker,
  uploadIntroVideo,
  uploadIntroPoster,
  removeIntro,
  clearIntroFields,
}) {
  const hasIntro = hasIntroVideo(form)
  const duration = formatIntroDuration(form.introVideoDurationSeconds)
  const thumb =
    introPreview.posterUrl ||
    (form.introVideoType === 'LINK' ? youtubeThumbFromUrl(form.introVideoUrl) : '') ||
    ''

  return (
    <section
      ref={introCardRef}
      className="scroll-mt-4 rounded-xl border border-line bg-soft/40 p-4"
      aria-labelledby="intro-video-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 id="intro-video-heading" className="font-display text-lg font-bold text-navy">
            Intro video
          </h3>
          <p className="mt-1 text-xs text-mute">
            Free for everyone. Shown on the course page before the modules.
          </p>
        </div>
        {hasIntro && (
          <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
            Intro video ✓
          </span>
        )}
      </div>

      {!hasIntro && !introEditing && (
        <div className="mt-4 rounded-lg border border-dashed border-line bg-card px-3 py-4">
          <p className="text-sm font-medium text-ink">No intro video</p>
          <button
            type="button"
            className="mt-3 rounded-full bg-navy px-3 py-1.5 text-sm font-semibold text-white"
            onClick={() => {
              setIntroEditing(true)
              change({ introVideoType: 'LINK' })
            }}
          >
            Add intro video
          </button>
        </div>
      )}

      {hasIntro && !introEditing && (
        <div className="mt-4 flex gap-3 rounded-lg border border-line bg-card p-3">
          <div className="h-16 w-28 shrink-0 overflow-hidden rounded-md bg-ink/10">
            {thumb ? (
              <img src={thumb} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="grid h-full place-items-center text-xs text-mute">Video</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-navy">
              {form.introVideoTitle || (form.introVideoType === 'LINK' ? 'Video link' : 'Uploaded video')}
            </p>
            <p className="mt-0.5 text-xs text-mute">
              {form.introVideoType === 'LINK' ? 'YouTube / Vimeo' : 'Upload'}
              {duration ? ` · ${duration}` : ''}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-navy"
                onClick={() => setIntroEditing(true)}
              >
                Replace
              </button>
              <button type="button" className="text-xs font-semibold text-danger" onClick={removeIntro}>
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      {introEditing && (
        <div className="mt-4 grid gap-3">
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium text-ink">Source</legend>
            {[
              { value: 'LINK', label: 'Video link (YouTube, Vimeo)' },
              { value: 'UPLOAD', label: 'Upload or library' },
            ].map((opt) => (
              <label key={opt.value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="introVideoType"
                  checked={form.introVideoType === opt.value}
                  onChange={() =>
                    change({
                      introVideoType: opt.value,
                      ...(opt.value === 'LINK'
                        ? { introVideoMediaId: null }
                        : { introVideoUrl: '' }),
                    })
                  }
                />
                {opt.label}
              </label>
            ))}
          </fieldset>
          {form.introVideoType === 'LINK' && (
            <label className={labelClass}>
              YouTube or Vimeo URL
              <input
                className={fieldClass}
                value={form.introVideoUrl}
                maxLength={2000}
                placeholder="https://www.youtube.com/watch?v=…"
                onChange={(e) => change({ introVideoUrl: e.target.value })}
              />
            </label>
          )}
          {form.introVideoType === 'UPLOAD' && (
            <div className="grid gap-2">
              <input
                ref={videoFileRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                className="sr-only"
                onChange={(e) => uploadIntroVideo(e.target.files?.[0])}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
                  disabled={videoBusy}
                  onClick={() => videoFileRef.current?.click()}
                >
                  {videoBusy ? 'Uploading…' : 'Upload video'}
                </button>
                <button
                  type="button"
                  className="text-sm font-semibold text-navy"
                  onClick={() => setPicker('video')}
                >
                  Library…
                </button>
              </div>
              {videoProgress != null && (
                <p className="text-sm text-mute">
                  {videoBusy ? `Uploading… ${videoProgress}%` : 'Processing…'}
                </p>
              )}
              {form.introVideoMediaId && (
                <p className="text-xs text-mute">Media #{form.introVideoMediaId}</p>
              )}
            </div>
          )}
          <label className={labelClass}>
            Title
            <input
              className={fieldClass}
              value={form.introVideoTitle}
              maxLength={120}
              onChange={(e) => change({ introVideoTitle: e.target.value })}
            />
          </label>
          <label className={labelClass}>
            Duration (seconds)
            <input
              className={fieldClass}
              type="number"
              min="0"
              max="86400"
              value={form.introVideoDurationSeconds}
              onChange={(e) => change({ introVideoDurationSeconds: e.target.value })}
            />
          </label>
          <div>
            <p className="text-sm font-medium text-ink">Poster image (optional)</p>
            <input
              ref={posterFileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => uploadIntroPoster(e.target.files?.[0])}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
                disabled={uploading}
                onClick={() => posterFileRef.current?.click()}
              >
                Upload poster
              </button>
              <button
                type="button"
                className="text-sm font-semibold text-navy"
                onClick={() => setPicker('poster')}
              >
                Library…
              </button>
              {form.introVideoPosterMediaId && (
                <button
                  type="button"
                  className="text-sm text-danger"
                  onClick={() => {
                    change({ introVideoPosterMediaId: null })
                    setIntroPreview((current) => ({ ...current, posterUrl: '' }))
                  }}
                >
                  Remove poster
                </button>
              )}
            </div>
            {introPreview.posterUrl && (
              <img
                src={introPreview.posterUrl}
                alt=""
                className="mt-2 max-h-32 rounded-lg border border-line object-cover"
              />
            )}
          </div>
          <IntroPreview form={form} introPreview={introPreview} />
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-navy"
              onClick={() => {
                if (!hasIntro) clearIntroFields()
                else setIntroEditing(false)
              }}
            >
              Done
            </button>
            {hasIntro && (
              <button type="button" className="text-sm font-semibold text-danger" onClick={removeIntro}>
                Remove
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function IntroPreview({ form, introPreview }) {
  if (form.introVideoType === 'LINK' && form.introVideoUrl) {
    let provider = null
    let videoId = null
    try {
      const url = new URL(form.introVideoUrl.trim())
      const host = url.hostname.replace(/^www\./, '')
      if (host.includes('youtu')) {
        provider = 'YOUTUBE'
        videoId = url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop()
      } else if (host.includes('vimeo')) {
        provider = 'VIMEO'
        videoId = url.pathname.split('/').filter(Boolean).pop()
      }
    } catch {
      /* ignore until save validates */
    }
    if (provider && videoId) {
      return (
        <div>
          <p className="mb-2 text-xs font-bold tracking-wide text-mute uppercase">Preview</p>
          <VideoPlayer
            provider={provider}
            videoId={videoId}
            title={form.introVideoTitle || 'Intro video'}
            thumbnailUrl={introPreview.posterUrl || undefined}
            lazy
          />
        </div>
      )
    }
  }
  if (form.introVideoType === 'UPLOAD' && introPreview.mediaUrl) {
    return (
      <div>
        <p className="mb-2 text-xs font-bold tracking-wide text-mute uppercase">Preview</p>
        <VideoPlayer
          provider="MP4"
          sourceUrl={introPreview.mediaUrl}
          title={form.introVideoTitle || 'Intro video'}
          thumbnailUrl={introPreview.posterUrl || undefined}
          lazy
        />
      </div>
    )
  }
  return null
}

function EditorTitle({ form, data, dirty }) {
  return (
    <div>
      <h2 className="font-display text-xl font-bold text-navy">{form?.title ?? data?.title ?? 'Course'}</h2>
      <p className="text-xs text-mute">{dirty ? 'Unsaved changes' : 'All changes saved'}</p>
    </div>
  )
}

const SERIES_TABS = [
  { id: 'basics', label: 'Basics' },
  { id: 'hero', label: 'Hero' },
  { id: 'overview', label: 'Overview' },
  { id: 'journey', label: 'Journey' },
  { id: 'bench', label: 'Bench & kit' },
  { id: 'product', label: 'Lab product' },
  { id: 'faq', label: 'FAQ' },
]

function jsonPretty(value) {
  if (value == null) return '[]'
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return '[]'
  }
}

function parseJsonField(raw) {
  const text = (raw ?? '').trim()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

function seriesPageBody(form) {
  try {
    return {
      seriesNumber: form.seriesNumber === '' || form.seriesNumber == null ? null : Number(form.seriesNumber),
      track: form.track || null,
      tagline: form.tagline || null,
      shortLine: form.shortLine || null,
      accentColor: form.accentColor || null,
      seriesStatus: form.seriesStatus || null,
      durationWeeks:
        form.durationWeeks === '' || form.durationWeeks == null ? null : Number(form.durationWeeks),
      audience: form.audience || null,
      keyFacts: parseJsonField(form.keyFactsJson),
      workflowSteps: parseJsonField(form.workflowStepsJson),
      outcomes: parseJsonField(form.outcomesJson),
      journeyType: form.journeyType || null,
      journey: parseJsonField(form.journeyJson),
      tiers: parseJsonField(form.tiersJson),
      kitItems: parseJsonField(form.kitItemsJson),
      tools: parseJsonField(form.toolsJson),
      benchType: form.benchType || null,
      benchTourUrl: form.benchTourUrl || null,
      diagramLabels: parseJsonField(form.diagramLabelsJson),
      faq: parseJsonField(form.faqJson),
      nextCourseId:
        form.nextCourseId === '' || form.nextCourseId == null ? null : Number(form.nextCourseId),
      heroMediaId: form.heroMediaId === '' || form.heroMediaId == null ? null : Number(form.heroMediaId),
      heroVideoMediaId:
        form.heroVideoMediaId === '' || form.heroVideoMediaId == null ? null : Number(form.heroVideoMediaId),
      gallery: parseJsonField(form.galleryJson),
      includedItems: parseJsonField(form.includedItemsJson),
      experiments: parseJsonField(form.experimentsJson),
      productSpecs: parseJsonField(form.productSpecsJson),
      productDownloads: parseJsonField(form.productDownloadsJson),
      relatedLabIds: parseJsonField(form.relatedLabIdsJson),
      overviewText: form.overviewText || null,
      overviewMediaId:
        form.overviewMediaId === '' || form.overviewMediaId == null ? null : Number(form.overviewMediaId),
    }
  } catch {
    return {}
  }
}

function SeriesPreview({ tab, form }) {
  const snippets = {
    hero: form.tagline || form.shortLine || '—',
    overview: (parseJsonField(form.workflowStepsJson) ?? []).slice?.(0, 3)?.join(' → ') || '—',
    journey: form.journeyType || '—',
    bench: form.benchTourUrl || form.benchType || '—',
    faq: (parseJsonField(form.faqJson) ?? [])[0]?.question || '—',
  }
  if (tab === 'basics') return null
  return (
    <p className="border-b border-line bg-soft/60 px-4 py-2 text-xs text-mute">
      Preview · {snippets[tab] ?? '—'}
    </p>
  )
}

function SeriesTabFields({ tab, form, change }) {
  const jsonField = (key, label, rows = 6) => (
    <label key={key} className={labelClass}>
      {label}
      <textarea
        className={`${fieldClass} min-h-[${rows * 24}px] py-2 font-mono text-xs`}
        style={{ minHeight: rows * 24 }}
        value={form[key] ?? ''}
        onChange={(e) => change({ [key]: e.target.value })}
      />
    </label>
  )

  if (tab === 'hero') {
    return (
      <div className="grid gap-4">
        <label className={labelClass}>
          Series number
          <input
            className={fieldClass}
            type="number"
            min="1"
            value={form.seriesNumber ?? ''}
            onChange={(e) => change({ seriesNumber: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Track
          <input className={fieldClass} value={form.track ?? ''} onChange={(e) => change({ track: e.target.value })} />
        </label>
        <label className={labelClass}>
          Tagline
          <input className={fieldClass} value={form.tagline ?? ''} onChange={(e) => change({ tagline: e.target.value })} />
        </label>
        <label className={labelClass}>
          Short line
          <input
            className={fieldClass}
            value={form.shortLine ?? ''}
            onChange={(e) => change({ shortLine: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Accent color
          <input
            className={fieldClass}
            value={form.accentColor ?? ''}
            placeholder="signal | sense | comm | other"
            onChange={(e) => change({ accentColor: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Series status
          <select
            className={fieldClass}
            value={form.seriesStatus ?? 'AVAILABLE'}
            onChange={(e) => change({ seriesStatus: e.target.value })}
          >
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="COMING_SOON">COMING_SOON</option>
          </select>
        </label>
        <label className={labelClass}>
          Duration (weeks)
          <input
            className={fieldClass}
            type="number"
            value={form.durationWeeks ?? ''}
            onChange={(e) => change({ durationWeeks: e.target.value })}
          />
        </label>
        <label className={labelClass}>
          Audience
          <select
            className={fieldClass}
            value={form.audience ?? ''}
            onChange={(e) => change({ audience: e.target.value })}
          >
            <option value="">Not set</option>
            <option value="UG">UG</option>
            <option value="PG">PG</option>
            <option value="UG_PG">UG_PG</option>
          </select>
        </label>
        {jsonField('keyFactsJson', 'Key facts (JSON array of {value, label})', 8)}
      </div>
    )
  }

  if (tab === 'overview') {
    return (
      <div className="grid gap-4">
        {jsonField('workflowStepsJson', 'Workflow steps (JSON array of strings)', 4)}
        {jsonField('outcomesJson', 'Outcomes (JSON array)', 6)}
      </div>
    )
  }

  if (tab === 'journey') {
    return (
      <div className="grid gap-4">
        <label className={labelClass}>
          Journey type
          <select
            className={fieldClass}
            value={form.journeyType ?? ''}
            onChange={(e) => change({ journeyType: e.target.value })}
          >
            <option value="">Not set</option>
            <option value="WEEKS">WEEKS</option>
            <option value="MODES">MODES</option>
          </select>
        </label>
        {jsonField('journeyJson', 'Journey (JSON array)', 12)}
        {jsonField('tiersJson', 'Tiers (JSON array)', 8)}
      </div>
    )
  }

  if (tab === 'bench') {
    return (
      <div className="grid gap-4">
        <label className={labelClass}>
          Bench type
          <select
            className={fieldClass}
            value={form.benchType ?? ''}
            onChange={(e) => change({ benchType: e.target.value })}
          >
            <option value="">Not set</option>
            <option value="MODEL_3D">MODEL_3D</option>
            <option value="DIAGRAM">DIAGRAM</option>
            <option value="IMAGE">IMAGE</option>
          </select>
        </label>
        <label className={labelClass}>
          Hardware tour link
          <div className="mt-1 flex gap-2">
            <input
              className={fieldClass}
              value={form.benchTourUrl ?? ''}
              placeholder="/bench-tour"
              onChange={(e) => change({ benchTourUrl: e.target.value })}
            />
            <button
              type="button"
              className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-semibold"
              disabled={!form.benchTourUrl}
              onClick={() => form.benchTourUrl && window.open(form.benchTourUrl, '_blank', 'noopener,noreferrer')}
            >
              Test link
            </button>
          </div>
        </label>
        {jsonField('diagramLabelsJson', 'Diagram labels (JSON)', 8)}
        {jsonField('kitItemsJson', 'Kit items (JSON strings or {item,use})', 8)}
        {jsonField('toolsJson', 'Tools (JSON {name,use})', 6)}
      </div>
    )
  }

  if (tab === 'product') {
    return (
      <div className="grid gap-4">
        <p className="text-xs text-mute">Fields for the public /labs/:slug product page. Media ids come from the Media library.</p>
        <label className={labelClass}>
          Hero media id
          <input className={fieldClass} value={form.heroMediaId ?? ''} onChange={(e) => change({ heroMediaId: e.target.value })} />
        </label>
        <label className={labelClass}>
          Hero video media id
          <input className={fieldClass} value={form.heroVideoMediaId ?? ''} onChange={(e) => change({ heroVideoMediaId: e.target.value })} />
        </label>
        <label className={labelClass}>
          Overview text
          <textarea className={`${fieldClass} py-2`} rows={5} value={form.overviewText ?? ''} onChange={(e) => change({ overviewText: e.target.value })} />
        </label>
        <label className={labelClass}>
          Overview media id
          <input className={fieldClass} value={form.overviewMediaId ?? ''} onChange={(e) => change({ overviewMediaId: e.target.value })} />
        </label>
        {jsonField('galleryJson', 'Gallery (JSON media ids or {mediaId, caption})', 6)}
        {jsonField('includedItemsJson', "What's included (JSON [{title, text, icon?}])", 8)}
        {jsonField('experimentsJson', 'Experiments (JSON [{title, text, tags?}])', 8)}
        {jsonField('productSpecsJson', 'Specs (JSON [{label, value}])', 6)}
        {jsonField('productDownloadsJson', 'Downloads (JSON [{title, mediaId}])', 6)}
        {jsonField('relatedLabIdsJson', 'Related lab course ids (JSON number array)', 4)}
      </div>
    )
  }

  if (tab === 'faq') {
    return <div className="grid gap-4">{jsonField('faqJson', 'FAQ (JSON array of {question, answer})', 12)}</div>
  }

  return null
}

function fromServer(course) {
  return {
    title: course.title ?? '',
    slug: course.slug ?? '',
    subtitle: course.subtitle ?? '',
    description: course.description ?? '',
    coverMediaId: course.coverMediaId ?? null,
    level: course.level ?? '',
    estimatedHours: course.estimatedHours ?? '',
    productTag: course.productTag ?? '',
    freePreviewModuleId: course.freePreviewModuleId ?? null,
    introVideoType: course.introVideoType ?? 'NONE',
    introVideoUrl: course.introVideoUrl ?? '',
    introVideoMediaId: course.introVideoMediaId ?? null,
    introVideoPosterMediaId: course.introVideoPosterMediaId ?? null,
    introVideoTitle: course.introVideoTitle ?? '',
    introVideoDurationSeconds: course.introVideoDurationSeconds ?? '',
    videoCompletePercent: course.videoCompletePercent ?? 90,
    readingMinRatio: course.readingMinRatio ?? 0.5,
    readingWpm: course.readingWpm ?? 200,
    requireLessonsForQuiz: course.requireLessonsForQuiz ?? true,
    sequentialModules: course.sequentialModules ?? true,
    requireAllQuizzesForFinal: course.requireAllQuizzesForFinal ?? true,
    version: course.version,
    seriesNumber: course.seriesNumber ?? '',
    track: course.track ?? '',
    tagline: course.tagline ?? '',
    shortLine: course.shortLine ?? '',
    accentColor: course.accentColor ?? '',
    seriesStatus: course.seriesStatus ?? 'AVAILABLE',
    durationWeeks: course.durationWeeks ?? '',
    audience: course.audience ?? '',
    journeyType: course.journeyType ?? '',
    benchType: course.benchType ?? '',
    benchTourUrl: course.benchTourUrl ?? '',
    nextCourseId: course.nextCourseId ?? '',
    keyFactsJson: jsonPretty(course.keyFacts),
    workflowStepsJson: jsonPretty(course.workflowSteps),
    outcomesJson: jsonPretty(course.outcomes),
    journeyJson: jsonPretty(course.journey),
    tiersJson: jsonPretty(course.tiers),
    kitItemsJson: jsonPretty(course.kitItems),
    toolsJson: jsonPretty(course.tools),
    diagramLabelsJson: jsonPretty(course.diagramLabels),
    faqJson: jsonPretty(course.faq),
    heroMediaId: course.heroMediaId ?? '',
    heroVideoMediaId: course.heroVideoMediaId ?? '',
    overviewMediaId: course.overviewMediaId ?? '',
    overviewText: course.overviewText ?? '',
    galleryJson: jsonPretty(course.gallery),
    includedItemsJson: jsonPretty(course.includedItems),
    experimentsJson: jsonPretty(course.experiments),
    productSpecsJson: jsonPretty(course.productSpecs),
    productDownloadsJson: jsonPretty(course.productDownloads),
    relatedLabIdsJson: jsonPretty(course.relatedLabIds),
  }
}

function learningRulesBody(form) {
  return {
    videoCompletePercent:
      form.videoCompletePercent === '' ? null : Number(form.videoCompletePercent),
    readingMinRatio: form.readingMinRatio === '' ? null : Number(form.readingMinRatio),
    readingWpm: form.readingWpm === '' ? null : Number(form.readingWpm),
    requireLessonsForQuiz: Boolean(form.requireLessonsForQuiz),
    sequentialModules: Boolean(form.sequentialModules),
    requireAllQuizzesForFinal: Boolean(form.requireAllQuizzesForFinal),
  }
}

function flattenModules(nodes, out = []) {
  for (const node of nodes) {
    out.push({ id: node.id, title: node.title, number: node.number })
    if (node.children?.length) flattenModules(node.children, out)
  }
  return out
}

function formatUpdated(value) {
  if (!value) return '—'
  const text = String(value)
  const date = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`)
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}