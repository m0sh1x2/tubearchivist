import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import VideoPlayer from './VideoPlayer';
import loadVideoById from '../api/loader/loadVideoById';
import loadPlaylistById from '../api/loader/loadPlaylistById';
import iconClose from '/img/icon-close.svg';
import iconEye from '/img/icon-eye.svg';
import iconThumb from '/img/icon-thumb.svg';
import iconPlay from '/img/icon-play.svg';
import WatchedCheckBox from './WatchedCheckBox';
import GoogleCast from './GoogleCast';
import updateWatchedState from '../api/actions/updateWatchedState';
import updateVideoProgressById from '../api/actions/updateVideoProgressById';
import formatNumbers from '../functions/formatNumbers';
import Routes from '../configuration/routes/RouteList';
import { useAppSettingsStore } from '../stores/AppSettingsStore';
import { usePlayerStore } from '../stores/PlayerStore';
import { queueFromPlaylistEntries } from '../functions/queueFromVideos';
import VideoThumbnail from './VideoThumbail';

type Playlist = {
  id: string;
  name: string;
};

const watchPathMatch = (pathname: string) => {
  const match = pathname.match(/^\/video\/([^/]+)\/?$/);
  return match?.[1] ?? null;
};

const PersistentPlayerHost = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { appSettingsConfig } = useAppSettingsStore();
  const hostRef = useRef<HTMLDivElement>(null);

  const video = usePlayerStore(state => state.video);
  const mode = usePlayerStore(state => state.mode);
  const autoplay = usePlayerStore(state => state.autoplay);
  const seekToTimestamp = usePlayerStore(state => state.seekToTimestamp);
  const refreshToken = usePlayerStore(state => state.refreshToken);
  const onVideoEnd = usePlayerStore(state => state.onVideoEnd);
  const playWatch = usePlayerStore(state => state.playWatch);
  const playInline = usePlayerStore(state => state.playInline);
  const setVideo = usePlayerStore(state => state.setVideo);
  const setMode = usePlayerStore(state => state.setMode);
  const setAutoplay = usePlayerStore(state => state.setAutoplay);
  const clearSeek = usePlayerStore(state => state.clearSeek);
  const minimize = usePlayerStore(state => state.minimize);
  const close = usePlayerStore(state => state.close);
  const bumpRefresh = usePlayerStore(state => state.bumpRefresh);
  const queue = usePlayerStore(state => state.queue);
  const queueIndex = usePlayerStore(state => state.queueIndex);
  const queueTitle = usePlayerStore(state => state.queueTitle);
  const queueSource = usePlayerStore(state => state.queueSource);
  const shuffle = usePlayerStore(state => state.shuffle);
  const attachPlaylistQueue = usePlayerStore(state => state.attachPlaylistQueue);
  const syncQueueToVideo = usePlayerStore(state => state.syncQueueToVideo);
  const setQueueIndex = usePlayerStore(state => state.setQueueIndex);
  const toggleShuffle = usePlayerStore(state => state.toggleShuffle);

  const [playlists, setPlaylists] = useState<Playlist[]>();
  const watchVideoId = watchPathMatch(location.pathname);
  const inlineVideoId = searchParams.get('videoId');
  const timestampParam = searchParams.get('t');

  const clearInlineParams = () => {
    setSearchParams(params => {
      const nextParams = new URLSearchParams(params);
      nextParams.delete('videoId');
      nextParams.delete('t');
      return nextParams;
    });
  };

  const saveProgressAndClose = async () => {
    const videoElement = hostRef.current?.querySelector('video');
    if (video && videoElement && videoElement.currentTime > 5) {
      await updateVideoProgressById({
        youtubeId: video.youtube_id,
        currentProgress: videoElement.currentTime,
      });
    }

    clearInlineParams();
    close();
  };

  const handleMinimize = () => {
    if (!video) {
      return;
    }

    minimize();
    if (watchVideoId) {
      navigate(Routes.Home);
      return;
    }

    if (inlineVideoId) {
      clearInlineParams();
    }
  };

  const handleExpand = () => {
    if (!video) {
      return;
    }

    navigate(Routes.Video(video.youtube_id));
  };

  const playQueueItem = async (youtubeId: string, index: number) => {
    const response = await loadVideoById(youtubeId);
    if (!response.data) {
      return;
    }

    setQueueIndex(index);
    setVideo(response.data);
    setAutoplay(true);

    if (watchVideoId) {
      navigate(Routes.Video(youtubeId));
      return;
    }

    if (inlineVideoId) {
      setSearchParams(params => {
        const nextParams = new URLSearchParams(params);
        nextParams.set('videoId', youtubeId);
        nextParams.delete('t');
        return nextParams;
      });
    }
  };

  const playNextInQueue = async () => {
    const { queue: currentQueue, queueIndex: currentIndex } = usePlayerStore.getState();
    const nextIndex = currentIndex + 1;
    const nextItem = currentQueue[nextIndex];
    if (!nextItem) {
      return false;
    }

    await playQueueItem(nextItem.youtube_id, nextIndex);
    return true;
  };

  useEffect(() => {
    (async () => {
      if (watchVideoId) {
        if (video?.youtube_id !== watchVideoId || refreshToken > 0) {
          const response = await loadVideoById(watchVideoId);
          if (response.data) {
            if (video?.youtube_id !== watchVideoId) {
              playWatch(response.data, autoplay);
            } else {
              setVideo(response.data);
              setMode('watch');
            }
          }
          return;
        }

        if (mode !== 'watch') {
          setMode('watch');
        }
        return;
      }

      if (inlineVideoId) {
        if (video?.youtube_id !== inlineVideoId || refreshToken > 0) {
          const response = await loadVideoById(inlineVideoId);
          if (response.data) {
            if (video?.youtube_id !== inlineVideoId) {
              playInline(response.data);
            } else {
              setVideo(response.data);
              setMode('inline');
            }
          }
          return;
        }

        if (mode !== 'inline') {
          setMode('inline');
        }
        return;
      }

      if (video && mode !== 'closed' && mode !== 'mini') {
        minimize();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchVideoId, inlineVideoId, refreshToken]);

  useEffect(() => {
    (async () => {
      if (!video || mode !== 'inline') {
        return;
      }

      const playlistIds = video.playlist || [];
      const playlistResponses = await Promise.all(
        playlistIds.map(async playlistId => {
          const playlistResponse = await loadPlaylistById(playlistId);
          return playlistResponse.data;
        }),
      );

      setPlaylists(
        playlistResponses
          .filter(playlist => playlist?.playlist_subscribed)
          .map(playlist => ({
            id: playlist?.playlist_id || '',
            name: playlist?.playlist_name || '',
          })),
      );
    })();
  }, [video, mode]);

  useEffect(() => {
    (async () => {
      if (!video) {
        return;
      }

      if (queue.some(item => item.youtube_id === video.youtube_id)) {
        syncQueueToVideo(video.youtube_id);
        return;
      }

      if (queueSource === 'shuffle') {
        return;
      }

      const playlistId = video.playlist?.[0];
      if (!playlistId) {
        return;
      }

      const playlistResponse = await loadPlaylistById(playlistId);
      const playlist = playlistResponse.data;
      if (!playlist) {
        return;
      }

      attachPlaylistQueue(
        playlist.playlist_name,
        queueFromPlaylistEntries(playlist.playlist_entries),
        video.youtube_id,
      );
    })();
  }, [video, queue, queueSource, attachPlaylistQueue, syncQueueToVideo]);

  useEffect(() => {
    if (!timestampParam || !video) {
      return;
    }

    if (watchVideoId && video.youtube_id !== watchVideoId) {
      return;
    }

    if (inlineVideoId && video.youtube_id !== inlineVideoId) {
      return;
    }

    const parts = timestampParam.split(':').map(part => Number(part));
    if (parts.some(part => Number.isNaN(part))) {
      const seconds = Number(timestampParam);
      if (!Number.isNaN(seconds)) {
        usePlayerStore.getState().seek(seconds);
      }
      return;
    }

    const seconds = parts.reduce((total, part) => total * 60 + part, 0);
    usePlayerStore.getState().seek(seconds);
  }, [timestampParam, video, watchVideoId, inlineVideoId]);

  useEffect(() => {
    if (mode === 'inline') {
      hostRef.current?.scrollIntoView();
    }
  }, [mode, video?.youtube_id]);

  if (!video || mode === 'closed') {
    return null;
  }

  const views = formatNumbers(video.stats.view_count);
  const hasLikes = video.stats.like_count;
  const likes = formatNumbers(video.stats.like_count);
  const hasDislikes = video.stats.dislike_count > 0 && appSettingsConfig.downloads.integrate_ryd;
  const dislikes = formatNumbers(video.stats.dislike_count);
  const cast = appSettingsConfig.application.enable_cast;
  const isMini = mode === 'mini';
  const isInline = mode === 'inline';
  const showMiniQueue = isMini && queue.length > 0;

  return (
    <div
      ref={hostRef}
      className={`persistent-player persistent-player-${mode}${showMiniQueue ? ' has-queue' : ''}`}
    >
      <div className={isInline ? 'player-wrapper' : ''}>
        <div className={isInline ? 'video-player' : ''}>
          {(mode === 'watch' || isInline) && (
            <div className="player-session-controls">
              <button type="button" onClick={handleMinimize} title="Minimize player">
                Minimize
              </button>
            </div>
          )}

          <VideoPlayer
            key={video.youtube_id}
            video={video}
            appSettings={appSettingsConfig}
            sponsorBlock={video.sponsorblock}
            embed={isInline || isMini}
            mini={isMini}
            autoplay={autoplay || isInline || isMini}
            seekToTimestamp={seekToTimestamp}
            setSeekToTimestamp={() => {
              clearSeek();
            }}
            onMinimize={handleMinimize}
            onWatchStateChanged={() => {
              bumpRefresh();
            }}
            onVideoEnd={() => {
              void (async () => {
                const advanced = await playNextInQueue();
                if (!advanced) {
                  onVideoEnd?.();
                }
              })();
            }}
          />

          {isInline && (
            <div className="player-title boxed-content">
              <img
                className="close-button"
                src={iconClose}
                alt="close-icon"
                title="Close player"
                onClick={() => {
                  void saveProgressAndClose();
                }}
              />

              <WatchedCheckBox
                watched={video.player.watched}
                onClick={async status => {
                  await updateWatchedState({
                    id: video.youtube_id,
                    is_watched: status,
                  });
                }}
                onDone={() => {
                  bumpRefresh();
                }}
              />

              {cast && (
                <GoogleCast
                  video={video}
                  setRefresh={() => {
                    bumpRefresh();
                  }}
                  onWatchStateChanged={() => {
                    bumpRefresh();
                  }}
                />
              )}

              <div className="thumb-icon player-stats">
                <img src={iconEye} alt="views icon" />
                <span>{views}</span>
                {hasLikes && (
                  <>
                    <span>|</span>
                    <img src={iconThumb} alt="thumbs-up" />
                    <span>{likes}</span>
                  </>
                )}
                {hasDislikes && (
                  <>
                    <span>|</span>
                    <img className="dislike" src={iconThumb} alt="thumbs-down" />
                    <span>{dislikes}</span>
                  </>
                )}
              </div>

              <div className="player-channel-playlist">
                <h3>
                  <Link to={Routes.Channel(video.channel.channel_id)}>
                    {video.channel.channel_name}
                  </Link>
                </h3>
                {playlists?.map(({ id, name }) => {
                  return (
                    <h5 key={id}>
                      <Link to={Routes.Playlist(id)}>{name}</Link>
                    </h5>
                  );
                })}
              </div>

              <Link to={Routes.Video(video.youtube_id)}>
                <h2 id="video-title">{video.title}</h2>
              </Link>
            </div>
          )}
        </div>
      </div>

      {isMini && (
        <div className="mini-player-bar">
          <button
            type="button"
            className="mini-player-play"
            title="Play or pause"
            onClick={() => {
              const videoElement = hostRef.current?.querySelector('video');
              if (!videoElement) {
                return;
              }

              if (videoElement.paused) {
                void videoElement.play();
              } else {
                videoElement.pause();
              }
            }}
          >
            <img src={iconPlay} alt="play-icon" />
          </button>
          <button type="button" className="mini-player-meta" onClick={handleExpand}>
            <strong>{video.title}</strong>
            <span>{video.channel.channel_name}</span>
          </button>
          <button type="button" onClick={handleExpand} title="Expand player">
            Expand
          </button>
          <img
            className="close-button"
            src={iconClose}
            alt="close-icon"
            title="Close player"
            onClick={() => {
              void saveProgressAndClose();
            }}
          />
        </div>
      )}

      {showMiniQueue && (
        <div className="mini-player-queue">
          <div className="mini-player-queue-header">
            <strong>{queueTitle || 'Up next'}</strong>
            <button type="button" onClick={toggleShuffle} title="Toggle shuffle">
              {shuffle ? 'Shuffle on' : 'Shuffle'}
            </button>
          </div>
          <div className="mini-player-queue-list">
            {queue.map((item, index) => {
              return (
                <button
                  type="button"
                  key={`${item.youtube_id}-${index}`}
                  className={`mini-player-queue-item${index === queueIndex ? ' active' : ''}`}
                  onClick={() => {
                    void playQueueItem(item.youtube_id, index);
                  }}
                >
                  <VideoThumbnail videoThumbUrl={item.vid_thumb_url} />
                  <span>
                    <strong>{item.title}</strong>
                    {item.channel_name && <em>{item.channel_name}</em>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default PersistentPlayerHost;
