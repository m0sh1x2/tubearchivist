import { MouseEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { VideoType } from '../pages/Home';
import { ViewStylesType } from '../configuration/constants/ViewStyle';
import getApiUrl from '../configuration/getApiUrl';
import { useHoverPreviewStore } from '../stores/HoverPreviewStore';
import { usePlayerStore } from '../stores/PlayerStore';

const HOVER_PREVIEW_DELAY_MS = 400;

type HoverVideoPreviewProps = {
  video: VideoType;
  viewStyle: ViewStylesType;
  children: ReactNode;
};

const canHoverPreview = () => {
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
};

const HoverVideoPreview = ({ video, viewStyle, children }: HoverVideoPreviewProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hoverTimeoutRef = useRef<number | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const activeId = useHoverPreviewStore(state => state.activeId);
  const setActiveId = useHoverPreviewStore(state => state.setActiveId);
  const playingVideoId = usePlayerStore(state => state.video?.youtube_id);
  const playerMode = usePlayerStore(state => state.mode);

  const previewStart = Number(video.player?.position) > 0 ? Number(video.player.position) : 0;
  const previewSrc = `${getApiUrl()}${video.media_url}${previewStart ? `#t=${previewStart}` : ''}`;
  const isCurrentPlayerVideo = playerMode !== 'closed' && playingVideoId === video.youtube_id;
  const isPreviewing =
    isHovered && activeId === video.youtube_id && !isCurrentPlayerVideo && Boolean(video.media_url);

  const clearHoverTimeout = () => {
    if (hoverTimeoutRef.current !== null) {
      window.clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    const youtubeId = video.youtube_id;

    return () => {
      if (hoverTimeoutRef.current !== null) {
        window.clearTimeout(hoverTimeoutRef.current);
      }
      if (useHoverPreviewStore.getState().activeId === youtubeId) {
        useHoverPreviewStore.getState().setActiveId(null);
      }
    };
  }, [video.youtube_id]);

  useEffect(() => {
    const preview = videoRef.current;
    if (!preview || !isPreviewing) {
      return;
    }

    preview.muted = isMuted;
    void preview.play().catch(() => {
      preview.pause();
    });
  }, [isMuted, isPreviewing, previewSrc]);

  const handleMouseEnter = () => {
    if (!canHoverPreview() || !video.media_url || isCurrentPlayerVideo) {
      return;
    }

    setIsHovered(true);
    setIsMuted(true);
    clearHoverTimeout();
    hoverTimeoutRef.current = window.setTimeout(() => {
      setActiveId(video.youtube_id);
    }, HOVER_PREVIEW_DELAY_MS);
  };

  const handleMouseLeave = () => {
    clearHoverTimeout();
    setIsHovered(false);
    setIsMuted(true);
    if (useHoverPreviewStore.getState().activeId === video.youtube_id) {
      setActiveId(null);
    }
  };

  const toggleMuted = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsMuted(current => !current);
  };

  return (
    <div
      className={`video-thumb-wrap ${viewStyle}${isPreviewing ? ' is-previewing' : ''}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
      {isPreviewing && (
        <video
          ref={videoRef}
          className="video-hover-preview"
          src={previewSrc}
          muted={isMuted}
          playsInline
          loop
          preload="auto"
          crossOrigin="use-credentials"
        />
      )}
      {isHovered && isPreviewing && (
        <button
          type="button"
          className="video-hover-unmute"
          title={isMuted ? 'Unmute preview' : 'Mute preview'}
          onClick={toggleMuted}
        >
          {isMuted ? 'Unmute' : 'Mute'}
        </button>
      )}
    </div>
  );
};

export default HoverVideoPreview;
