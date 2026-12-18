import { useEffect, useId, useRef, useState } from 'react'

const noop = () => {}
const frame = 'relative aspect-video overflow-hidden rounded-xl bg-[#0b1020]'

/**
 * One player for YouTube, Vimeo and MP4. With `lazy` it shows the thumbnail and a play
 * button first and loads the player on click. The callbacks are the hooks for progress
 * tracking: onReady({ duration }), onProgress({ seconds, duration }), onEnded(), onPause().
 */
export function VideoPlayer({
  provider,
  videoId,
  sourceUrl,
  start = 0,
  title = 'Video',
  thumbnailUrl,
  lazy = false,
  fit = 'cover',
  onReady = noop,
  onProgress = noop,
  onEnded = noop,
  onPause = noop,
}) {
  const [started, setStarted] = useState(!lazy)
  const poster = thumbnailUrl || (provider === 'YOUTUBE' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '')
  const begin = Number(start) || 0
  const objectFit = fit === 'contain' ? 'object-contain' : 'object-cover'

  if (provider === 'MP4') {
    if (!started) {
      return (
        <button
          type="button"
          className={`${frame} block w-full cursor-pointer`}
          aria-label={`Play ${title}`}
          onClick={() => setStarted(true)}
        >
          {poster && <img src={poster} alt="" className={`h-full w-full ${objectFit}`} loading="lazy" />}
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-navy text-2xl text-white shadow-panel">
              ▶
            </span>
          </span>
        </button>
      )
    }
    const hash = begin ? `#t=${begin}` : ''
    return (
      <video
        controls
        autoPlay={lazy}
        preload="metadata"
        className={`aspect-video w-full rounded-xl bg-black ${objectFit}`}
        src={`${sourceUrl}${hash}`}
        poster={poster || undefined}
        aria-label={title}
        onLoadedMetadata={(event) =>
          Number.isFinite(event.currentTarget.duration) &&
          onReady({ duration: Math.round(event.currentTarget.duration) })
        }
        onTimeUpdate={(event) =>
          onProgress({ seconds: event.currentTarget.currentTime, duration: event.currentTarget.duration })
        }
        onPause={(event) => {
          onProgress({ seconds: event.currentTarget.currentTime, duration: event.currentTarget.duration })
          onPause()
        }}
        onEnded={() => {
          onEnded()
          onPause()
        }}
      />
    )
  }
  if (!started) {
    return (
      <button
        type="button"
        className={`${frame} block w-full cursor-pointer`}
        aria-label={`Play ${title}`}
        onClick={() => setStarted(true)}
      >
        {poster && <img src={poster} alt="" className={`h-full w-full ${objectFit}`} loading="lazy" />}
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-navy text-2xl text-white shadow-panel">
            ▶
          </span>
        </span>
      </button>
    )
  }
  if (provider === 'YOUTUBE') {
    return (
      <YouTubeProgressPlayer
        videoId={videoId}
        title={title}
        begin={begin}
        lazy={lazy}
        onReady={onReady}
        onProgress={onProgress}
        onEnded={onEnded}
        onPause={onPause}
      />
    )
  }
  const vimeoHash = begin ? `#t=${begin}s` : ''
  return (
    <div className={frame}>
      <iframe
        title={title}
        className="h-full w-full"
        src={`https://player.vimeo.com/video/${videoId}?autoplay=${lazy ? 1 : 0}${vimeoHash}`}
        allow="autoplay; fullscreen; picture-in-picture"
        allowFullScreen
      />
    </div>
  )
}

function YouTubeProgressPlayer({ videoId, title, begin, lazy, onReady, onProgress, onEnded, onPause }) {
  const mountId = useId().replace(/:/g, '')
  const playerRef = useRef(null)
  const readyFired = useRef(false)

  useEffect(() => {
    let player
    let destroyed = false
    const mount = () => {
      if (destroyed || !window.YT?.Player) return
      player = new window.YT.Player(mountId, {
        videoId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          autoplay: lazy ? 1 : 0,
          start: begin > 0 ? begin : undefined,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            const duration = event.target.getDuration?.()
            if (!readyFired.current && Number.isFinite(duration) && duration > 0) {
              readyFired.current = true
              onReady({ duration: Math.round(duration) })
            }
          },
          onStateChange: (event) => {
            const target = event.target
            if (event.data === window.YT.PlayerState.PLAYING) {
              const duration = target.getDuration?.()
              const seconds = target.getCurrentTime?.()
              if (Number.isFinite(duration) && !readyFired.current) {
                readyFired.current = true
                onReady({ duration: Math.round(duration) })
              }
              if (Number.isFinite(seconds)) onProgress({ seconds, duration })
            }
            if (event.data === window.YT.PlayerState.PAUSED) {
              const duration = target.getDuration?.()
              const seconds = target.getCurrentTime?.()
              if (Number.isFinite(seconds)) onProgress({ seconds, duration })
              onPause()
            }
            if (event.data === window.YT.PlayerState.ENDED) {
              onEnded()
              onPause()
            }
          },
        },
      })
      playerRef.current = player
    }

    loadYouTubeApi().then(mount)
    const tick = setInterval(() => {
      const target = playerRef.current
      if (!target?.getCurrentTime) return
      const state = target.getPlayerState?.()
      if (state !== window.YT.PlayerState.PLAYING) return
      const seconds = target.getCurrentTime()
      const duration = target.getDuration()
      if (Number.isFinite(seconds)) onProgress({ seconds, duration })
    }, 1000)

    return () => {
      destroyed = true
      clearInterval(tick)
      try {
        player?.destroy?.()
      } catch {
        // player may not have mounted
      }
    }
  }, [videoId, begin, lazy, mountId, onReady, onProgress, onEnded, onPause])

  return (
    <div className={frame}>
      <div id={mountId} title={title} className="h-full w-full" />
    </div>
  )
}

let ytLoading
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve()
  if (ytLoading) return ytLoading
  ytLoading = new Promise((resolve) => {
    const prior = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prior?.()
      resolve()
    }
    if (document.querySelector('script[data-yt-iframe-api]')) return
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.dataset.ytIframeApi = '1'
    document.head.appendChild(script)
  })
  return ytLoading
}