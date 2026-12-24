import { VideoType } from '../pages/Home';
import { PlaylistEntryType } from '../api/loader/loadPlaylistById';
import { QueueItem } from '../stores/PlayerStore';

export const queueFromVideos = (videos: VideoType[] | undefined): QueueItem[] => {
  return (videos ?? []).map(video => ({
    youtube_id: video.youtube_id,
    title: video.title,
    channel_name: video.channel.channel_name,
    vid_thumb_url: video.vid_thumb_url,
  }));
};

export const queueFromPlaylistEntries = (entries: PlaylistEntryType[] | undefined): QueueItem[] => {
  return (entries ?? [])
    .filter(entry => entry.downloaded)
    .map(entry => ({
      youtube_id: entry.youtube_id,
      title: entry.title,
      channel_name: entry.uploader,
    }));
};
