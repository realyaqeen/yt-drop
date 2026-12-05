import { VideoMeta } from '../types'

interface VideoCardProps {
  meta: VideoMeta
}

function formatDuration(seconds: number): string {
  if (!seconds) return ''
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

function VideoCard({ meta }: VideoCardProps): JSX.Element {
  return (
    <div className="video-card">
      {meta.thumbnail && (
        <div className="video-thumb-wrap">
          <img
            className="video-thumb"
            src={meta.thumbnail}
            alt={meta.title}
            draggable={false}
          />
          {meta.duration > 0 && (
            <span className="video-duration">{formatDuration(meta.duration)}</span>
          )}
        </div>
      )}
      <div className="video-info">
        <p className="video-title">{meta.title}</p>
        {meta.uploader && (
          <p className="video-uploader">{meta.uploader}</p>
        )}
      </div>
    </div>
  )
}

export default VideoCard