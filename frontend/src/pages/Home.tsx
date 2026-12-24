import { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import Routes from '../configuration/routes/RouteList';
import Pagination from '../components/Pagination';
import loadVideoListByFilter, {
  VideoListByFilterResponseType,
  VideoTypes,
  WatchTypes,
  WatchTypesEnum,
} from '../api/loader/loadVideoListByPage';
import VideoList from '../components/VideoList';
import { ChannelType } from './Channels';
import { OutletContextType } from './Base';
import Filterbar from '../components/Filterbar';
import {
  ViewStyleNames,
  ViewStyleNamesType,
  ViewStylesEnum,
} from '../configuration/constants/ViewStyle';
import ScrollToTopOnNavigate from '../components/ScrollToTop';
import { SponsorBlockType } from './Video';
import { useUserConfigStore } from '../stores/UserConfigStore';
import { ApiResponseType } from '../functions/APIClient';
import { useFilterBarTempConf } from '../stores/FilterbarTempConf';
import { HideWatchedName, HideWatchedType } from '../configuration/constants/HideWatched';
import ShuffleButton from '../components/ShuffleButton';
import { usePlayerStore } from '../stores/PlayerStore';
import { queueFromVideos } from '../functions/queueFromVideos';

export type PlayerType = {
  watched: boolean;
  duration: number;
  duration_str: string;
  progress: number;
  position: number;
};

export type StatsType = {
  view_count: number;
  like_count: number;
  dislike_count: number;
  average_rating: number;
};

export type StreamType = {
  type: string;
  index: number;
  codec: string;
  width?: number;
  height?: number;
  bitrate: number;
};

export type Subtitles = {
  ext: string;
  url: string;
  name: string;
  lang: string;
  source: string;
  media_url: string;
};

export type VideoChapter = {
  startTime: number;
  endTime: number;
  text: string;
};

export type VideoType = {
  active: boolean;
  category: string[];
  channel: ChannelType;
  chapters?: VideoChapter[];
  date_downloaded: number;
  description: string;
  comment_count?: number;
  media_size: number;
  media_url: string;
  player: PlayerType;
  published: string;
  sponsorblock?: SponsorBlockType;
  playlist: string[];
  stats: StatsType;
  streams: StreamType[] | undefined;
  subtitles: Subtitles[];
  tags: string[];
  title: string;
  vid_last_refresh: string;
  vid_thumb_url: string;
  vid_type: string;
  youtube_id: string;
  liked?: boolean;
};

export type DownloadsType = {
  limit_speed: boolean;
  sleep_interval: number;
  autodelete_days: boolean;
  format: boolean;
  format_sort: boolean;
  add_metadata: boolean;
  subtitle: boolean;
  subtitle_source: boolean;
  subtitle_index: boolean;
  comment_max: boolean;
  comment_sort: string;
  cookie_import: boolean;
  throttledratelimit: boolean;
  extractor_lang: boolean;
  integrate_ryd: boolean;
  integrate_sponsorblock: boolean;
};

export type ConfigType = {
  enable_cast: boolean;
  downloads: DownloadsType;
};

const CONTINUE_LIMIT_OPTIONS = [6, 12, 18, 24];
const CONTINUE_LIMIT_STORAGE_KEY = 'continueWatchingLimit';
const DEFAULT_CONTINUE_LIMIT = 12;

const readContinueLimit = () => {
  const storedLimit = Number(localStorage.getItem(CONTINUE_LIMIT_STORAGE_KEY));
  if (CONTINUE_LIMIT_OPTIONS.includes(storedLimit)) {
    return storedLimit;
  }

  return DEFAULT_CONTINUE_LIMIT;
};

const Home = () => {
  const { userConfig } = useUserConfigStore();
  const { currentPage, setCurrentPage } = useOutletContext() as OutletContextType;
  const [searchParams, setSearchParams] = useSearchParams();
  const videoId = searchParams.get('videoId');
  const continuePageFromUrl = Number(searchParams.get('continuePage'));
  const continuePage = Number.isNaN(continuePageFromUrl) ? 0 : continuePageFromUrl;

  const [refreshVideoList, setRefreshVideoList] = useState(false);
  const [continueLimit, setContinueLimit] = useState(readContinueLimit);

  const [videoResponse, setVideoReponse] =
    useState<ApiResponseType<VideoListByFilterResponseType>>();
  const [continueVideoResponse, setContinueVideoResponse] =
    useState<ApiResponseType<VideoListByFilterResponseType>>();
  const [lastAddedVideoResponse, setLastAddedVideoResponse] =
    useState<ApiResponseType<VideoListByFilterResponseType>>();

  const { filterHeight, likedOnly } = useFilterBarTempConf();
  const startQueue = usePlayerStore(state => state.startQueue);

  const handleShuffleVideos = async () => {
    const videos = await loadVideoListByFilter({
      pageSize: 100,
      watch:
        userConfig.hide_watched === null
          ? null
          : ((userConfig.hide_watched
              ? WatchTypesEnum.Watched
              : WatchTypesEnum.Unwatched) as WatchTypes),
      type: userConfig.vid_type_filter as VideoTypes,
      sort: userConfig.sort_by,
      order: userConfig.sort_order,
      height: filterHeight,
      liked: likedOnly || undefined,
    });
    const firstItem = startQueue({
      items: queueFromVideos(videos.data?.data),
      title: 'Shuffled videos',
      shuffle: true,
      source: 'shuffle',
    });

    if (!firstItem) {
      return;
    }

    setSearchParams(params => {
      params.set('videoId', firstItem.youtube_id);
      params.delete('t');
      return params;
    });
  };

  const { data: videoResponseData } = videoResponse ?? {};
  const { data: continueVideoResponseData } = continueVideoResponse ?? {};
  const { data: lastAddedVideoResponseData } = lastAddedVideoResponse ?? {};

  const videoList = videoResponseData?.data;
  const pagination = videoResponseData?.paginate;
  const continueVideos = continueVideoResponseData?.data;
  const continuePagination = continueVideoResponseData?.paginate;
  const lastAddedVideos = lastAddedVideoResponseData?.data;

  const hasVideos = videoResponseData?.data?.length !== 0;

  const isGridView = userConfig.view_style_home === ViewStylesEnum.Grid || ViewStylesEnum.Table;
  const gridView = isGridView ? `boxed-${userConfig.grid_items}` : '';
  const gridViewGrid = isGridView ? `grid-${userConfig.grid_items}` : '';
  const isTableView = userConfig.view_style_home === ViewStylesEnum.Table;

  const setContinuePage = (page: number) => {
    setSearchParams(params => {
      if (page === 0) {
        params.delete('continuePage');
      } else {
        params.set('continuePage', page.toString());
      }

      return params;
    });
  };

  const handleContinueLimitChange = (limit: number) => {
    localStorage.setItem(CONTINUE_LIMIT_STORAGE_KEY, limit.toString());
    setContinueLimit(limit);
    setContinuePage(0);
  };

  useEffect(() => {
    (async () => {
      const videos = await loadVideoListByFilter({
        page: currentPage,
        watch:
          userConfig.hide_watched === null
            ? null
            : ((userConfig.hide_watched
                ? WatchTypesEnum.Watched
                : WatchTypesEnum.Unwatched) as WatchTypes),
        type: userConfig.vid_type_filter as VideoTypes,
        sort: userConfig.sort_by,
        order: userConfig.sort_order,
        height: filterHeight,
        liked: likedOnly || undefined,
      });

      try {
        const lastAddedResponse = await loadVideoListByFilter({
          sort: 'downloaded',
          order: 'desc',
        });
        setLastAddedVideoResponse(lastAddedResponse);
      } catch (error) {
        console.log('Server error on last added vids?');
        console.error(error);
      }

      setVideoReponse(videos);

      setRefreshVideoList(false);
    })();
  }, [
    refreshVideoList,
    userConfig.sort_by,
    userConfig.sort_order,
    userConfig.hide_watched,
    userConfig.vid_type_filter,
    filterHeight,
    likedOnly,
    currentPage,
    pagination?.current_page,
    videoId,
  ]);

  useEffect(() => {
    (async () => {
      try {
        const continueResponse = await loadVideoListByFilter({
          watch: 'continue',
          page: continuePage,
          pageSize: continueLimit,
        });
        setContinueVideoResponse(continueResponse);
      } catch (error) {
        console.log('Server error on continue vids?');
        console.error(error);
      }
    })();
  }, [continuePage, continueLimit, refreshVideoList, videoId]);

  return (
    <>
      <title>TubeArchivist</title>
      <ScrollToTopOnNavigate />

      <div className={`boxed-content ${gridView}`}>
        {continueVideos && continueVideos.length > 0 && !isTableView && (
          <section className="home-shelf">
            <div className="title-bar shelf-title-bar">
              <h1>Continue Watching</h1>
              <label className="shelf-limit">
                Show
                <select
                  value={continueLimit}
                  onChange={event => {
                    handleContinueLimitChange(Number(event.target.value));
                  }}
                >
                  {CONTINUE_LIMIT_OPTIONS.map(limit => {
                    return (
                      <option key={limit} value={limit}>
                        {limit}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>
            <div className={`video-list ${userConfig.view_style_home} ${gridViewGrid}`}>
              <VideoList
                videoList={continueVideos}
                viewStyle={userConfig.view_style_home}
                refreshVideoList={setRefreshVideoList}
              />
            </div>
            {continuePagination && (
              <Pagination
                pagination={continuePagination}
                setPage={setContinuePage}
                pageParam="continuePage"
                enableKeyboard={false}
              />
            )}
          </section>
        )}

        {lastAddedVideos && lastAddedVideos.length > 0 && !isTableView && (
          <section className="home-shelf">
            <div className="title-bar">
              <h1>Last added</h1>
            </div>
            <div className={`video-list ${userConfig.view_style_home} ${gridViewGrid}`}>
              <VideoList
                videoList={lastAddedVideos}
                viewStyle={userConfig.view_style_home}
                refreshVideoList={setRefreshVideoList}
                showAddedDate={true}
              />
            </div>
          </section>
        )}

        <div className="title-bar shelf-title-bar">
          <h1>Recent Videos</h1>
          <div className="shelf-actions">
            <ShuffleButton disabled={!videoList?.length} onClick={() => void handleShuffleVideos()} />
          </div>
        </div>

        <Filterbar
          viewStyle={ViewStyleNames.Home as ViewStyleNamesType}
          hideWatched={HideWatchedName.Home as HideWatchedType}
          showTypeFilter={true}
          showLikedFilter={true}
          refreshVideoList={setRefreshVideoList}
        />
      </div>

      <div className={`boxed-content ${gridView}`}>
        <div className={`video-list ${userConfig.view_style_home} ${gridViewGrid}`}>
          <VideoList
            videoList={videoList}
            viewStyle={userConfig.view_style_home}
            refreshVideoList={setRefreshVideoList}
          />
          {!hasVideos && (
            <p>
              If you've already added a channel or playlist, try going to the{' '}
              <Link to={Routes.Downloads}>downloads page</Link> to start the scan and download
              tasks.
            </p>
          )}
        </div>
      </div>

      {pagination && (
        <div className="boxed-content">
          <Pagination pagination={pagination} setPage={setCurrentPage} />
        </div>
      )}
    </>
  );
};

export default Home;
