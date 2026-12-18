import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api, ApiError, getAccessToken } from '../../../api/client'
import { isSuperAdmin, useAuth } from '../../../shared/auth/AuthContext'
import { useConfirm } from '../../../shared/components/Confirm'
import { useToast } from '../../../shared/components/Toast'
import { btnPrimary, btnSecondary, fieldClass, labelClass } from './admin.css'
import { Tabs } from '../../../shared/components/Tabs'
import { ContentEditor } from './ContentEditor'
import { ModuleImportPanel } from './ModuleImportPanel'

export function ModulesWorkspace() {
  const { courseId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('module')
  const importOpen = params.get('import') === '1'
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(() => new Set())
  const [treeOpen, setTreeOpen] = useState(false)
  const [deletedView, setDeletedView] = useState(false)
  const [menu, setMenu] = useState(null)
  const [renameId, setRenameId] = useState(null)
  const [dragId, setDragId] = useState(null)
  const [over, setOver] = useState(null)
  const mod = (suffix) => `/admin/courses/${courseId}/modules${suffix}`
  const courses = useQuery({
    queryKey: ['admin-courses', 'active'],
    queryFn: () => api('/admin/courses'),
  })
  const courseMeta = courses.data?.find((course) => String(course.id) === String(courseId))
  const tree = useQuery({
    queryKey: ['module-tree', courseId],
    queryFn: () => api(mod('/tree')),
    enabled: Boolean(courseId),
  })

  const select = (id) => {
    setParams(id ? { module: String(id) } : {})
    setTreeOpen(false)
  }

  const refresh = () => client.invalidateQueries({ queryKey: ['module-tree', courseId] })

  const setImportOpen = (open) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (open) next.set('import', '1')
      else next.delete('import')
      return next
    })
  }

  const exportModules = async () => {
    const BASE = import.meta.env.VITE_API_URL ?? '/api'
    const headers = {}
    const token = getAccessToken()
    if (token) headers.Authorization = `Bearer ${token}`
    try {
      const response = await fetch(`${BASE}/admin/courses/${courseId}/modules/import/export`, {
        headers,
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error('Export failed')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'modules-export.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    } catch {
      toast('Export failed', 'err')
    }
  }

  const act = async (path, init, ok) => {
    try {
      await api(path, init)
      toast(ok)
      await refresh()
      return true
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'That did not work', 'err')
      return false
    }
  }

  const create = async (parentId, title = 'New module') => {
    try {
      const created = await api(mod(''), {
        method: 'POST',
        body: JSON.stringify({ parentId, title }),
      })
      if (parentId) {
        setExpanded((current) => new Set(current).add(parentId))
      }
      setRenameId(created.id)
      await refresh()
      select(created.id)
      return created
    } catch (exception) {
      toast(exception instanceof ApiError ? exception.message : 'Could not create the module', 'err')
      return null
    }
  }

  const addBelow = async (node) => {
    const created = await create(node.parentId)
    if (!created) return
    const place = locate(nodes, node.id)
    await moveTo(created.id, node.parentId ?? null, (place?.index ?? 0) + 1, created.rowVersion)
    select(created.id)
  }

  const moveTo = async (id, newParentId, newIndex, rowVersion) => {
    await act(
      mod(`/${id}/move`),
      { method: 'PATCH', body: JSON.stringify({ newParentId, newIndex, rowVersion }) },
      'Moved'
    )
  }

  const nodes = tree.data?.nodes ?? []

  const onDrop = async (target) => {
    if (!dragId || dragId === target.id) return
    const from = locate(nodes, dragId)
    const to = locate(nodes, target.id)
    if (!from || !to) return
    const inside = over?.id === target.id && over.where === 'inside'
    const parentId = inside ? target.id : target.parentId
    let index = inside ? (target.children?.length ?? 0) : over?.where === 'before' ? to.index : to.index + 1
    if (!inside && from.parent?.id === to.parent?.id && from.index < to.index) index -= 1
    setDragId(null)
    setOver(null)
    await moveTo(dragId, parentId ?? null, Math.max(0, index), from.node.rowVersion)
  }

  const switchCourse = (event) => {
    const next = event.target.value
    if (next && next !== courseId) navigate(`/admin/courses/${next}/modules`)
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="text-sm text-mute">
          <Link to="/admin/courses" className="font-semibold text-navy no-underline hover:underline">
            Courses
          </Link>
          <span> › </span>
          <span className="text-navy">{courseMeta?.title ?? '…'}</span>
          <span> › Modules</span>
        </nav>
        {courses.data?.length > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <span className="text-mute">Course</span>
            <select
              className="rounded-lg border border-line bg-card px-2 py-1.5 font-semibold text-navy"
              value={courseId ?? ''}
              onChange={switchCourse}
            >
              {courses.data.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <button
        type="button"
        className="rounded-full border border-line px-4 py-2 text-sm font-semibold lg:hidden"
        onClick={() => setTreeOpen(true)}
      >
        Show modules
      </button>
      <aside
        className={`${treeOpen ? 'fixed inset-0 z-40 overflow-auto bg-surface p-4' : 'hidden'} lg:static lg:block lg:p-0`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-bold text-navy">Modules</h1>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnSecondary} onClick={() => setImportOpen(true)}>
              Import modules
            </button>
            <button type="button" className={btnSecondary} onClick={() => exportModules()}>
              Export modules
            </button>
            <button type="button" className={btnPrimary} onClick={() => create(null)}>
              New module
            </button>
          </div>
        </div>
        <label className="mt-3 block text-sm">
          <span className="sr-only">Search modules</span>
          <input
            className={fieldClass}
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <button type="button" className="text-navy" onClick={() => setExpanded(new Set(allIds(nodes)))}>
            Expand all
          </button>
          <button type="button" className="text-navy" onClick={() => setExpanded(new Set())}>
            Collapse all
          </button>
          <button type="button" className="text-navy" onClick={() => setDeletedView((value) => !value)}>
            {deletedView ? 'Show modules' : 'Recently deleted'}
          </button>
          <button type="button" className="lg:hidden" onClick={() => setTreeOpen(false)}>
            Close
          </button>
        </div>
        {tree.error && <p className="mt-4 text-sm text-danger">{tree.error.message}</p>}
        {tree.data?.warnings?.length > 0 && (
          <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-xs text-warning">
            Duplicate numbers: {tree.data.warnings.map((item) => item.number).join(', ')}
          </p>
        )}
        {deletedView ? (
          <ul className="mt-3 grid gap-2">
            {(tree.data?.deleted ?? []).map((item) => (
              <li key={item.id} className="rounded-xl border border-line bg-card p-3 text-sm">
                <p className="font-semibold">{item.title}</p>
                <p className="text-mute">{countLabel(item.childCount)}</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    className="font-semibold text-navy"
                    onClick={() => act(mod(`/${item.id}/restore`), { method: 'POST' }, 'Restored')}
                  >
                    Restore
                  </button>
                  {isSuperAdmin(user) && (
                    <button
                      type="button"
                      className="text-danger"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `Permanently delete “${item.title}”?`,
                          message: `This also deletes ${countLabel(item.childCount)} and cannot be undone.`,
                          action: 'Delete permanently',
                          danger: true,
                        })
                        if (ok)
                          act(mod(`/${item.id}?permanent=true`), { method: 'DELETE' }, 'Deleted permanently')
                      }}
                    >
                      Delete permanently
                    </button>
                  )}
                </div>
              </li>
            ))}
            {(tree.data?.deleted ?? []).length === 0 && (
              <li className="text-sm text-mute">Nothing was deleted recently.</li>
            )}
          </ul>
        ) : tree.isLoading ? (
          <div className="mt-3" role="status" aria-busy="true" aria-label="Loading">
            <div className="grid gap-2">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="h-10 animate-pulse rounded-xl bg-soft" />
              ))}
            </div>
          </div>
        ) : (
          <ModuleTree
            nodes={nodes}
            query={query.trim().toLowerCase()}
            expanded={expanded}
            setExpanded={setExpanded}
            selectedId={selectedId}
            select={select}
            renameId={renameId}
            setRenameId={setRenameId}
            menu={menu}
            setMenu={setMenu}
            dragId={dragId}
            setDragId={setDragId}
            over={over}
            setOver={setOver}
            onDrop={onDrop}
            create={create}
            addBelow={addBelow}
            moveTo={moveTo}
            act={act}
            toast={toast}
            refresh={refresh}
            treeNodes={nodes}
            mod={mod}
          />
        )}
      </aside>
      <section>
        {selectedId ? (
          <Editor key={selectedId} courseId={courseId} mod={mod} id={selectedId} onGone={() => select(null)} />
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-card p-8">
            <h2 className="font-display text-2xl font-bold text-navy">Pick a module</h2>
            <p className="mt-2 max-w-lg text-mute">
              Every level uses the same editor: module details and lesson content blocks. Create one to start the tree.
            </p>
            <button
              type="button"
              className="mt-4 rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white"
              onClick={() => create(null)}
            >
              Create your first module
            </button>
          </div>
        )}
      </section>
      </div>
      <ModuleImportPanel
        courseId={courseId}
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onDone={refresh}
      />
    </div>
  )
}

function countLabel(count) {
  if (!count) return '0 sub-modules'
  return count === 1 ? '1 sub-module' : `${count} sub-modules`
}

function ModuleTree(props) {
  const shown = props.nodes.filter((node) => matches(node, props.query))
  if (props.query && shown.length === 0) return <p className="mt-3 text-sm text-mute">No matches.</p>
  if (shown.length === 0) {
    return (
      <p className="mt-3 rounded-xl border border-dashed border-line p-4 text-sm text-mute">
        No modules yet.
        <button type="button" className="mt-2 block font-semibold text-navy" onClick={() => props.create(null)}>
          Create your first module
        </button>
      </p>
    )
  }
  return <Branch {...props} nodes={shown} depth={0} />
}

function matches(node, query) {
  if (!query) return true
  const self = `${node.title} ${node.number}`.toLowerCase().includes(query)
  return self || (node.children ?? []).some((child) => matches(child, query))
}

function Branch({ nodes, depth, query, ...rest }) {
  return (
    <ul className={depth === 0 ? 'mt-2' : 'ml-5 border-l border-line'}>
      {nodes
        .filter((node) => matches(node, query))
        .map((node) => (
          <TreeRow key={node.id} node={node} depth={depth} query={query} {...rest} />
        ))}
    </ul>
  )
}

function TreeRow({
  node,
  depth,
  query,
  expanded,
  setExpanded,
  selectedId,
  select,
  renameId,
  setRenameId,
  menu,
  setMenu,
  setDragId,
  over,
  setOver,
  onDrop,
  create,
  addBelow,
  moveTo,
  act,
  toast,
  refresh,
  treeNodes,
  mod,
}) {
  const confirm = useConfirm()
  const open = query || expanded.has(node.id)
  const menuButton = useRef(null)
  const selected = selectedId === String(node.id)
  return (
    <li>
      <div
        className={`group flex h-9 items-center gap-1 rounded-lg pr-1 ${selected ? 'bg-navy/10' : 'hover:bg-soft'} ${over?.id === node.id && over.where === 'inside' ? 'ring-2 ring-navy/40' : ''} ${over?.id === node.id && over.where === 'before' ? 'border-t-2 border-t-navy' : ''} ${over?.id === node.id && over.where === 'after' ? 'border-b-2 border-b-navy' : ''} ${query && node.title.toLowerCase().includes(query) ? 'bg-[#fde68a]' : ''}`}
        draggable
        onDragStart={() => setDragId(node.id)}
        onDragOver={(event) => {
          event.preventDefault()
          const box = event.currentTarget.getBoundingClientRect()
          const y = event.clientY - box.top
          const where = y < box.height * 0.28 ? 'before' : y > box.height * 0.72 ? 'after' : 'inside'
          setOver({ id: node.id, where })
        }}
        onDrop={() => onDrop(node)}
      >
        <span className="cursor-grab px-1 text-mute" aria-hidden="true">
          ⋮⋮
        </span>
        <button
          type="button"
          className="grid h-6 w-6 place-items-center text-mute"
          aria-label={open ? 'Collapse' : 'Expand'}
          onClick={() =>
            setExpanded((current) => {
              const next = new Set(current)
              if (next.has(node.id)) next.delete(node.id)
              else next.add(node.id)
              return next
            })
          }
        >
          {node.childCount ? (open ? '▾' : '▸') : ''}
        </button>
        <span className="w-12 shrink-0 text-xs font-semibold text-navy">{node.number}</span>
        {renameId === node.id ? (
          <RenameField node={node} onDone={() => setRenameId(null)} toast={toast} refresh={refresh} mod={mod} />
        ) : (
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left text-sm text-ink"
            title={node.title}
            data-module-row
            onClick={() => select(node.id)}
            onDoubleClick={() => setRenameId(node.id)}
            onKeyDown={(event) => onTreeKey(event, node, treeNodes, moveTo)}
          >
            {node.title}
          </button>
        )}
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${node.status === 'PUBLISHED' ? 'bg-success/15 text-success' : 'bg-soft text-mute'}`}
        >
          {node.status === 'PUBLISHED' ? 'Published' : 'Draft'}
        </span>
        {node.mediaType !== 'NONE' && <Mark label="Has media">▣</Mark>}
        {node.hasNotes && <Mark label="Has notes">☰</Mark>}
        {node.childCount > 0 && (
          <span className="shrink-0 text-[11px] text-mute" title={countLabel(node.childCount)}>
            {countLabel(node.childCount)}
          </span>
        )}
        <span
          className={`ml-auto flex shrink-0 ${menu === node.id || selected ? '' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'}`}
        >
          <button
            type="button"
            className="px-1 font-semibold text-navy"
            aria-label="Add sub-module"
            onClick={() => create(node.id)}
          >
            +
          </button>
          <button
            type="button"
            ref={menuButton}
            className="px-1"
            aria-label="More actions"
            aria-expanded={menu === node.id}
            onClick={() => setMenu(menu === node.id ? null : node.id)}
          >
            ⋯
          </button>
        </span>
      </div>
      {menu === node.id && menuButton.current && (
        <RowMenu anchor={menuButton.current} onClose={() => setMenu(null)}>
          <MenuButton
            onClick={() => {
              select(node.id)
              setMenu(null)
            }}
          >
            Edit
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              create(node.id)
            }}
          >
            Add sub-module
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              addBelow(node)
            }}
          >
            Add module below
          </MenuButton>
          <div className="my-1 border-t border-line" />
          <MenuButton
            onClick={() => {
              setMenu(null)
              act(
                mod(`/${node.id}/duplicate`),
                { method: 'POST', body: JSON.stringify({ includeChildren: false }) },
                'Duplicated'
              )
            }}
          >
            Duplicate
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              act(
                mod(`/${node.id}/duplicate`),
                { method: 'POST', body: JSON.stringify({ includeChildren: true }) },
                'Duplicated with sub-modules'
              )
            }}
          >
            Duplicate with sub-modules
          </MenuButton>
          <div className="my-1 border-t border-line" />
          <MenuButton
            onClick={() => {
              setMenu(null)
              shift(node, treeNodes, -1, moveTo)
            }}
          >
            Move up
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              shift(node, treeNodes, 1, moveTo)
            }}
          >
            Move down
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              indent(node, treeNodes, moveTo)
            }}
          >
            Indent
          </MenuButton>
          <MenuButton
            onClick={() => {
              setMenu(null)
              outdent(node, treeNodes, moveTo)
            }}
          >
            Outdent
          </MenuButton>
          <div className="my-1 border-t border-line" />
          <PublishItem node={node} act={act} toast={toast} refresh={refresh} onClose={() => setMenu(null)} mod={mod} />
          <div className="my-1 border-t border-line" />
          <MenuButton
            danger
            onClick={async () => {
              setMenu(null)
              const affected = descendantCount(node)
              const ok = await confirm({
                title: `Delete “${node.title}”?`,
                message: `This also hides ${countLabel(affected)}. You can restore it from Recently deleted.`,
                action: 'Delete',
                danger: true,
              })
              if (!ok) return
              const deleted = await act(mod(`/${node.id}`), { method: 'DELETE' }, 'Deleted')
              if (deleted && allIds([node]).includes(Number(selectedId))) select(null)
            }}
          >
            Delete
          </MenuButton>
        </RowMenu>
      )}
      {open && node.children?.length > 0 && (
        <Branch
          nodes={node.children}
          depth={depth + 1}
          query={query}
          expanded={expanded}
          setExpanded={setExpanded}
          selectedId={selectedId}
          select={select}
          renameId={renameId}
          setRenameId={setRenameId}
          menu={menu}
          setMenu={setMenu}
          setDragId={setDragId}
          over={over}
          setOver={setOver}
          onDrop={onDrop}
          create={create}
          addBelow={addBelow}
          moveTo={moveTo}
          act={act}
          toast={toast}
          refresh={refresh}
          treeNodes={treeNodes}
          mod={mod}
        />
      )}
    </li>
  )
}

function Mark({ label, children }) {
  return (
    <span className="text-xs text-mute" title={label} aria-label={label}>
      {children}
    </span>
  )
}

function RenameField({ node, onDone, toast, refresh, mod }) {
  const [title, setTitle] = useState(node.title)
  const field = useRef(null)
  const finished = useRef(false)
  useEffect(() => {
    field.current?.focus()
    field.current?.select()
  }, [])
  const commit = async () => {
    if (finished.current) return
    finished.current = true
    const next = title.trim()
    onDone()
    if (!next || next === node.title) return
    await saveTitle(node, next, toast, refresh, mod)
  }
  return (
    <input
      ref={field}
      className="min-w-0 flex-1 rounded border border-navy bg-card px-1 text-sm"
      value={title}
      aria-label="Module title"
      onChange={(event) => setTitle(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
        if (event.key === 'Escape') onDone()
      }}
    />
  )
}

function MenuButton({ children, onClick, danger = false }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`block w-full px-3 py-1.5 text-left hover:bg-soft focus:bg-soft focus:outline-none ${danger ? 'text-danger' : 'text-ink'}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function PublishItem({ node, act, toast, refresh, onClose, mod }) {
  const [includeChildren, setIncludeChildren] = useState(false)
  const published = node.status === 'PUBLISHED'
  return (
    <>
      <label className="flex items-center gap-2 px-3 py-1.5 text-ink">
        <input
          type="checkbox"
          checked={includeChildren}
          onChange={(event) => setIncludeChildren(event.target.checked)}
        />
        include sub-modules
      </label>
      <MenuButton
        onClick={() => {
          onClose()
          if (published && includeChildren) {
            unpublishBranch(node, mod)
              .then(() => {
                toast('Unpublished')
                refresh()
              })
              .catch((exception) =>
                toast(exception instanceof ApiError ? exception.message : 'Unpublish failed', 'err')
              )
            return
          }
          act(
            mod(`/${node.id}/${published ? 'unpublish' : 'publish'}`),
            { method: 'POST', body: published ? '{}' : JSON.stringify({ includeChildren }) },
            published ? 'Unpublished' : 'Published'
          )
        }}
      >
        {published ? 'Unpublish' : 'Publish'}
      </MenuButton>
    </>
  )
}

function RowMenu({ anchor, onClose, children }) {
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [pos, setPos] = useState({ top: 0, left: 0 })
  useEffect(() => {
    const rect = anchor.getBoundingClientRect()
    const width = 240
    setPos({ top: rect.bottom + 4, left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)) })
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current()
    }
    const onPointer = (event) => {
      if (panel.current?.contains(event.target) || anchor.contains(event.target)) return
      closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    panel.current?.querySelector('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
    }
  }, [anchor])
  const onKeyDown = (event) => {
    const items = [...panel.current.querySelectorAll('[role="menuitem"], input')]
    const index = items.indexOf(document.activeElement)
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = event.key === 'ArrowDown' ? index + 1 : index - 1
      items[(next + items.length) % items.length]?.focus()
    }
  }
  return (
    <div
      ref={panel}
      role="menu"
      style={{ top: pos.top, left: pos.left, maxHeight: `calc(100vh - ${pos.top}px - 8px)` }}
      className="fixed z-50 w-60 overflow-y-auto overscroll-contain rounded-xl border border-line bg-card py-1 shadow-panel"
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  )
}

function Editor({ id, courseId, mod, onGone }) {
  const toast = useToast()
  const confirm = useConfirm()
  const client = useQueryClient()
  const [tab, setTab] = useState('details')
  const query = useQuery({
    queryKey: ['admin-module', courseId, id],
    queryFn: () => api(mod(`/${id}`)),
    retry: (count, error) => error.status !== 404 && count < 2,
  })
  const gone = query.error?.status === 404
  // A deleted or missing module cannot be edited, so close it instead of showing a form that cannot save.
  useEffect(() => {
    if (!gone) return
    toast('That module no longer exists', 'err')
    onGone()
  }, [gone])
  const [form, setForm] = useState(null)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (query.data && !dirty) setForm(fromServer(query.data))
  }, [query.data, dirty])

  const fail = async (exception) => {
    if (exception instanceof ApiError && exception.reason === 'CONFLICT') {
      const reload = await confirm({
        title: 'Someone else changed this module',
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

  const saveDetails = async (publish = false) => {
    try {
      let current = await api(mod(`/${id}`), {
        method: 'PUT',
        body: JSON.stringify({
          title: form.title,
          slug: form.title === query.data.title ? form.slug : '',
          summary: form.summary,
          numberMode: form.numberMode,
          customNumber: form.customNumber || null,
          estimatedMinutes: form.estimatedMinutes === '' ? null : Number(form.estimatedMinutes),
          coverImageUrl: form.coverImageUrl || null,
          coverAlt: form.coverAlt || null,
          status: form.status,
          rowVersion: form.rowVersion,
        }),
      })
      if (publish && current.status !== 'PUBLISHED') {
        current = await api(mod(`/${id}/publish`), { method: 'POST', body: '{}' })
      }
      client.setQueryData(['admin-module', courseId, id], current)
      setForm(fromServer(current))
      setDirty(false)
      toast(publish ? 'Published' : 'Saved')
      client.invalidateQueries({ queryKey: ['module-tree', courseId] })
    } catch (exception) {
      await fail(exception)
    }
  }

  const saveRef = useRef(() => saveDetails())
  saveRef.current = () => {
    if (tab === 'details') saveDetails()
  }
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && tab === 'details') {
        event.preventDefault()
        saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab])
  // Re-render so "Saved 5 min ago" stays current.
  const [, setClock] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setClock((value) => value + 1), 30000)
    return () => clearInterval(timer)
  }, [])

  if (query.error) return <p className="text-danger">{query.error.message}</p>
  if (query.isLoading || !form) {
    return (
      <div className="grid gap-3" role="status" aria-busy="true" aria-label="Loading">
        <div className="h-8 w-64 max-w-full animate-pulse rounded-xl bg-soft" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-soft" />
        <div className="h-40 animate-pulse rounded-2xl bg-soft" />
        <div className="h-24 animate-pulse rounded-2xl bg-soft" />
      </div>
    )
  }
  const change = (patch) => {
    setForm((current) => ({ ...current, ...patch }))
    setDirty(true)
  }
  const published = form.status === 'PUBLISHED'
  const previewHref = `/admin/preview/${courseId}/${id}`

  return (
    <div className={tab === 'content' ? 'max-w-4xl' : 'max-w-2xl'}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-3xl font-bold text-navy">{query.data.title}</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${published ? 'bg-success/15 text-success' : 'bg-soft text-mute'}`}
            >
              {published ? 'Published' : 'Draft'}
            </span>
          </div>
          {tab === 'details' && (
            <p className="mt-1 text-xs text-mute" title={exactTime(query.data.updatedAt)}>
              {dirty ? 'Unsaved changes' : savedWhen(query.data.updatedAt)}
            </p>
          )}
        </div>
        {tab === 'details' && (
          <div className="flex flex-wrap gap-2">
            <a
              className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-navy no-underline"
              href={previewHref}
              target="_blank"
              rel="noreferrer"
            >
              Preview
            </a>
            <button type="button" className="rounded-full border border-line px-4 py-2 text-sm" onClick={() => saveDetails()}>
              Save draft
            </button>
            <button
              type="button"
              className="rounded-full bg-navy px-4 py-2 text-sm font-semibold text-white"
              onClick={() => saveDetails(true)}
            >
              {published ? 'Update' : 'Publish'}
            </button>
          </div>
        )}
      </header>
      <Tabs
        label="Module editor"
        tabs={[
          { id: 'details', label: 'Details' },
          { id: 'content', label: 'Content' },
        ]}
        value={tab}
        onChange={setTab}
      >
        {tab === 'details' ? (
          <section className="grid gap-4 rounded-xl border border-line bg-card p-4 shadow-card">
            <label className={labelClass}>
              Title
              <input
                className={fieldClass}
                value={form.title}
                maxLength={200}
                onChange={(event) => change({ title: event.target.value })}
              />
            </label>
            <label className={labelClass}>
              Description
              <textarea
                className={`${fieldClass} min-h-28 py-2`}
                maxLength={2000}
                value={form.summary}
                onChange={(event) => change({ summary: event.target.value })}
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Number mode
                <select
                  className={fieldClass}
                  value={form.numberMode}
                  onChange={(event) => change({ numberMode: event.target.value })}
                >
                  <option value="AUTO">Automatic</option>
                  <option value="CUSTOM">Custom</option>
                </select>
              </label>
              {form.numberMode === 'CUSTOM' && (
                <label className={labelClass}>
                  Custom number
                  <input
                    className={fieldClass}
                    value={form.customNumber}
                    maxLength={20}
                    onChange={(event) => change({ customNumber: event.target.value })}
                  />
                </label>
              )}
              <label className={labelClass}>
                Estimated minutes
                <input
                  className={fieldClass}
                  type="number"
                  min={1}
                  max={600}
                  value={form.estimatedMinutes}
                  onChange={(event) => change({ estimatedMinutes: event.target.value })}
                />
              </label>
              <label className={labelClass}>
                Module status
                <select
                  className={fieldClass}
                  value={form.status}
                  onChange={(event) => change({ status: event.target.value })}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                </select>
              </label>
            </div>
            {!query.data.parentId && (
              <ModuleQuizLink courseId={courseId} moduleId={id} />
            )}
          </section>
        ) : (
          <ContentEditor
            courseId={courseId}
            moduleId={id}
            contentPath={(suffix) => mod(`/${id}${suffix}`)}
            previewHref={previewHref}
          />
        )}
      </Tabs>
    </div>
  )
}

// The server sends UTC without a zone; adding Z lets the browser show its own timezone.
function asDate(value) {
  if (!value) return null
  const text = String(value)
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(text) ? text : `${text}Z`)
}

function ModuleQuizLink({ courseId, moduleId }) {
  const link = useQuery({
    queryKey: ['module-quiz-link', courseId, moduleId],
    queryFn: () => api(`/admin/courses/${courseId}/modules/${moduleId}/quiz-link`),
    enabled: Boolean(courseId && moduleId),
  })
  if (link.isLoading) {
    return <p className="text-sm text-mute">Loading quiz…</p>
  }
  if (link.error) return null
  const data = link.data
  if (!data?.quizId) return null
  return (
    <p className="rounded-xl border border-line bg-soft/50 px-3 py-3 text-sm text-mute">
      Quiz: {data.questionCount ?? '—'} questions per attempt · {data.statusLine ?? '—'}
      {data.status && ` · ${data.status}`}
      {data.hideReason ? (
        <span className="mt-1 block text-warning">Hidden from students: {data.hideReason}</span>
      ) : null}{' '}
      ·{' '}
      <Link to={`/admin/quizzes/${data.quizId}`} className="font-semibold text-navy no-underline hover:underline">
        Manage in Quizzes →
      </Link>
    </p>
  )
}

function exactTime(value) {
  return asDate(value)?.toLocaleString() ?? ''
}

function savedWhen(value) {
  const date = asDate(value)
  if (!date) return 'Not saved yet'
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return 'Saved just now'
  if (minutes < 60) return `Saved ${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Saved ${hours} h ago`
  return `Saved ${date.toLocaleDateString()}`
}

function fromServer(module) {
  return {
    title: module.title ?? '',
    slug: module.slug ?? '',
    summary: module.summary ?? '',
    numberMode: module.numberMode ?? 'AUTO',
    customNumber: module.customNumber ?? '',
    estimatedMinutes: module.estimatedMinutes ?? '',
    coverImageUrl: module.coverImageUrl ?? '',
    coverAlt: module.coverAlt ?? '',
    status: module.status,
    rowVersion: module.rowVersion,
  }
}

function allIds(nodes) {
  const ids = []
  for (const node of nodes) {
    ids.push(node.id)
    ids.push(...allIds(node.children ?? []))
  }
  return ids
}

function locate(nodes, id, parent = null) {
  for (let index = 0; index < nodes.length; index += 1) {
    if (nodes[index].id === id) return { node: nodes[index], parent, index }
    const found = locate(nodes[index].children ?? [], id, nodes[index])
    if (found) return found
  }
  return null
}

async function shift(node, nodes, delta, moveTo) {
  const place = locate(nodes, node.id)
  if (!place) return
  const siblings = place.parent ? place.parent.children : nodes
  const next = place.index + delta
  if (next < 0 || next >= siblings.length) return
  await moveTo(node.id, node.parentId, next, node.rowVersion)
}

async function indent(node, nodes, moveTo) {
  const place = locate(nodes, node.id)
  if (!place || place.index === 0) return
  const siblings = place.parent ? place.parent.children : nodes
  const previous = siblings[place.index - 1]
  await moveTo(node.id, previous.id, previous.children?.length ?? 0, node.rowVersion)
}

async function outdent(node, nodes, moveTo) {
  const place = locate(nodes, node.id)
  if (!place?.parent) return
  const parentPlace = locate(nodes, place.parent.id)
  await moveTo(node.id, place.parent.parentId ?? null, (parentPlace?.index ?? 0) + 1, node.rowVersion)
}

function onTreeKey(event, node, nodes, moveTo) {
  if (!event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
    const buttons = [...document.querySelectorAll('[data-module-row]')]
    const index = buttons.indexOf(event.currentTarget)
    const next = buttons[index + (event.key === 'ArrowDown' ? 1 : -1)]
    next?.focus()
    event.preventDefault()
  }
  if (event.altKey && event.key === 'ArrowUp') shift(node, nodes, -1, moveTo)
  if (event.altKey && event.key === 'ArrowDown') shift(node, nodes, 1, moveTo)
  if ((event.altKey && event.key === 'ArrowRight') || (!event.shiftKey && event.key === 'Tab')) {
    event.preventDefault()
    indent(node, nodes, moveTo)
  }
  if ((event.altKey && event.key === 'ArrowLeft') || (event.shiftKey && event.key === 'Tab')) {
    event.preventDefault()
    outdent(node, nodes, moveTo)
  }
}

function descendantCount(node) {
  return (node.children ?? []).reduce((sum, child) => sum + 1 + descendantCount(child), 0)
}

async function unpublishBranch(node, mod) {
  await api(mod(`/${node.id}/unpublish`), { method: 'POST' })
  for (const child of node.children ?? []) await unpublishBranch(child, mod)
}

async function saveTitle(node, title, toast, refresh, mod) {
  try {
    const current = await api(mod(`/${node.id}`))
    await api(mod(`/${node.id}`), {
      method: 'PUT',
      body: JSON.stringify({
        title,
        slug: current.slug,
        summary: current.summary,
        numberMode: current.numberMode,
        customNumber: current.customNumber,
        estimatedMinutes: current.estimatedMinutes,
        coverImageUrl: current.coverImageUrl,
        coverAlt: current.coverAlt,
        status: current.status,
        rowVersion: current.rowVersion,
      }),
    })
    toast('Renamed')
    refresh()
  } catch (exception) {
    toast(exception instanceof ApiError ? exception.message : 'Rename failed', 'err')
  }
}
