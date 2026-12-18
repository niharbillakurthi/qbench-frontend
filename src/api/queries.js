import { useQuery } from '@tanstack/react-query'
import { api } from './client'
import { useAuth } from '../shared/auth/AuthContext'

const quiet = { redirectOnAuthFailure: false }

function viewerKey(user) {
  return user?.id ?? 'anon'
}

export function usePublicCourses() {
  return useQuery({
    queryKey: ['public-courses'],
    queryFn: () => api('/public/courses', {}, quiet),
  })
}

export function usePublicSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: () => api('/public/settings', {}, quiet),
  })
}

export function useSitePage(slug) {
  return useQuery({
    queryKey: ['site-page', slug],
    queryFn: () => api(`/public/site/pages/${slug}`, {}, quiet),
    enabled: Boolean(slug),
  })
}

export function useSiteResources() {
  return useQuery({
    queryKey: ['site-resources'],
    queryFn: () => api('/public/site/resources', {}, quiet),
  })
}

export function useCourseTree(courseSlug) {
  const { user, loading } = useAuth()
  return useQuery({
    queryKey: ['course-tree', courseSlug, viewerKey(user)],
    queryFn: () => api(`/public/courses/${courseSlug}`, {}, quiet),
    enabled: Boolean(courseSlug) && !loading,
  })
}

export function useModulePath(courseSlug, path) {
  const { user, loading } = useAuth()
  return useQuery({
    queryKey: ['module-path', courseSlug, path, viewerKey(user)],
    queryFn: () => api(`/public/courses/${courseSlug}/modules/by-path/${path}`, {}, quiet),
    enabled: Boolean(courseSlug && path) && !loading,
  })
}

export function useCourseProgress(courseId, enabled = true) {
  const { user, loading } = useAuth()
  return useQuery({
    queryKey: ['course-progress', courseId, viewerKey(user)],
    queryFn: () => api(`/student/progress/courses/${courseId}`, {}, quiet),
    enabled: Boolean(courseId) && enabled && !loading,
    retry: false,
  })
}
