import { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import Pagination from '../components/Pagination';
import loadVideoListByFilter, {
  VideoListByFilterResponseType,
  VideoTypes,
  WatchTypes,
  WatchTypesEnum,
} from '../api/loader/loadVideoListByPage';
import VideoList from '../components/VideoList';
import { OutletContextType } from './Base';
import Filterbar from '../components/Filterbar';
import {
  ViewStyleNames,
  ViewStyleNamesType,
  ViewStylesEnum,
} from '../configuration/constants/ViewStyle';
import ScrollToTopOnNavigate from '../components/ScrollToTop';
import { useUserConfigStore } from '../stores/UserConfigStore';
import { ApiResponseType } from '../functions/APIClient';
import { useFilterBarTempConf } from '../stores/FilterbarTempConf';
import { HideWatchedName, HideWatchedType } from '../configuration/constants/HideWatched';
import ShuffleButton from '../components/ShuffleButton';
import { usePlayerStore } from '../stores/PlayerStore';
import { queueFromVideos } from '../functions/queueFromVideos';

const Liked = () => {
  const { userConfig } = useUserConfigStore();
  const { currentPage, setCurrentPage } = useOutletContext() as OutletContextType;
  const [searchParams, setSearchParams] = useSearchParams();
  const videoId = searchParams.get('videoId');
  const startQueue = usePlayerStore(state => state.startQueue);

  const [refreshVideoList, setRefreshVideoList] = useState(false);
  const [videoResponse, setVideoReponse] =
    useState<ApiResponseType<VideoListByFilterResponseType>>();

  const { filterHeight } = useFilterBarTempConf();
  const { data: videoResponseData } = videoResponse ?? {};

  const videoList = videoResponseData?.data;
  const pagination = videoResponseData?.paginate;
  const hasVideos = videoResponseData?.data?.length !== 0;

  const isGridView = userConfig.view_style_home === ViewStylesEnum.Grid || ViewStylesEnum.Table;
  const gridView = isGridView ? `boxed-${userConfig.grid_items}` : '';
  const gridViewGrid = isGridView ? `grid-${userConfig.grid_items}` : '';

  useEffect(() => {
    (async () => {
      const videos = await loadVideoListByFilter({
        page: currentPage,
        liked: true,
        watch:
          userConfig.hide_watched === null
            ? null
            : ((userConfig.hide_watched
                ? WatchTypesEnum.Watched
                : WatchTypesEnum.Unwatched) as WatchTypes),
        type: userConfig.vid_type_filter as VideoTypes,
        height: filterHeight,
      });

      setVideoReponse(videos);
      setRefreshVideoList(false);
    })();
  }, [
    refreshVideoList,
    userConfig.hide_watched,
    userConfig.vid_type_filter,
    filterHeight,
    currentPage,
    pagination?.current_page,
    videoId,
  ]);

  return (
    <>
      <title>TubeArchivist | Liked</title>
      <ScrollToTopOnNavigate />

      <div className={`boxed-content ${gridView}`}>
        <div className="title-bar shelf-title-bar">
          <h1>Liked Videos</h1>
          <div className="shelf-actions">
            <ShuffleButton
              disabled={!videoList?.length}
              onClick={() => {
                const firstItem = startQueue({
                  items: queueFromVideos(videoList),
                  title: 'Liked videos',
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
              }}
            />
          </div>
        </div>

        <Filterbar
          viewStyle={ViewStyleNames.Home as ViewStyleNamesType}
          hideWatched={HideWatchedName.Home as HideWatchedType}
          showTypeFilter={true}
          showSort={false}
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
          {!hasVideos && videoList && <p>No liked videos yet.</p>}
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

export default Liked;
