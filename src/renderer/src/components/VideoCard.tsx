import { VideoMeta } from '../types'
import { formatDuration } from '../i18n'

interface VideoCardProps {
  meta: VideoMeta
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
