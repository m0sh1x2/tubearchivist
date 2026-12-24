import { create } from 'zustand';
import { VideoResponseType } from '../api/loader/loadVideoById';
import { shuffleArray } from '../functions/shuffle';

export type PlayerMode = 'closed' | 'watch' | 'inline' | 'mini';
export type QueueSource = 'shuffle' | 'playlist' | null;

export type QueueItem = {
  youtube_id: string;
  title: string;
  channel_name?: string;
  vid_thumb_url?: string;
};

type StartQueueArgs = {
  items: QueueItem[];
  title: string;
  shuffle?: boolean;
  startId?: string;
  source?: QueueSource;
};

type PlayerState = {
  video: VideoResponseType | null;
  mode: PlayerMode;
  autoplay: boolean;
  seekToTimestamp?: number;
  refreshToken: number;
  onVideoEnd?: () => void;
  queue: QueueItem[];
  queueIndex: number;
  queueTitle: string;
  queueSource: QueueSource;
  shuffle: boolean;
  playWatch: (video: VideoResponseType, autoplay?: boolean) => void;
  playInline: (video: VideoResponseType) => void;
  setVideo: (video: VideoResponseType) => void;
  setMode: (mode: PlayerMode) => void;
  setAutoplay: (autoplay: boolean) => void;
  setOnVideoEnd: (handler?: () => void) => void;
  seek: (timestamp: number) => void;
  clearSeek: () => void;
  minimize: () => void;
  expandWatch: () => void;
  close: () => void;
  bumpRefresh: () => void;
  startQueue: (args: StartQueueArgs) => QueueItem | null;
  setQueueIndex: (index: number) => void;
  syncQueueToVideo: (youtubeId: string) => void;
  attachPlaylistQueue: (title: string, items: QueueItem[], currentId: string) => void;
  toggleShuffle: () => void;
  getNextQueueItem: () => QueueItem | null;
};

const orderQueue = (items: QueueItem[], shuffle: boolean, startId?: string) => {
  const uniqueItems = items.filter(
    (item, index, list) => list.findIndex(entry => entry.youtube_id === item.youtube_id) === index,
  );

  if (!shuffle) {
    if (!startId) {
      return uniqueItems;
    }

    const startIndex = uniqueItems.findIndex(item => item.youtube_id === startId);
    if (startIndex <= 0) {
      return uniqueItems;
    }

    return [...uniqueItems.slice(startIndex), ...uniqueItems.slice(0, startIndex)];
  }

  if (!startId) {
    return shuffleArray(uniqueItems);
  }

  const current = uniqueItems.find(item => item.youtube_id === startId);
  const rest = shuffleArray(uniqueItems.filter(item => item.youtube_id !== startId));
  return current ? [current, ...rest] : shuffleArray(uniqueItems);
};

export const usePlayerStore = create<PlayerState>((set, get) => ({
  video: null,
  mode: 'closed',
  autoplay: false,
  seekToTimestamp: undefined,
  refreshToken: 0,
  onVideoEnd: undefined,
  queue: [],
  queueIndex: 0,
  queueTitle: '',
  queueSource: null,
  shuffle: false,
  playWatch: (video, autoplay = false) =>
    set({
      video,
      mode: 'watch',
      autoplay,
    }),
  playInline: video =>
    set({
      video,
      mode: 'inline',
      autoplay: true,
    }),
  setVideo: video => set({ video }),
  setMode: mode => set({ mode }),
  setAutoplay: autoplay => set({ autoplay }),
  setOnVideoEnd: handler => set({ onVideoEnd: handler }),
  seek: timestamp => set({ seekToTimestamp: timestamp }),
  clearSeek: () => set({ seekToTimestamp: undefined }),
  minimize: () =>
    set(state => {
      if (!state.video) {
        return state;
      }

      return { mode: 'mini' };
    }),
  expandWatch: () =>
    set(state => {
      if (!state.video) {
        return state;
      }

      return { mode: 'watch' };
    }),
  close: () =>
    set({
      video: null,
      mode: 'closed',
      autoplay: false,
      seekToTimestamp: undefined,
      onVideoEnd: undefined,
      queue: [],
      queueIndex: 0,
      queueTitle: '',
      queueSource: null,
      shuffle: false,
    }),
  bumpRefresh: () => set(state => ({ refreshToken: state.refreshToken + 1 })),
  startQueue: ({ items, title, shuffle = false, startId, source = 'shuffle' }) => {
    const queue = orderQueue(items, shuffle, startId);
    set({
      queue,
      queueIndex: 0,
      queueTitle: title,
      queueSource: source,
      shuffle,
      autoplay: true,
    });

    return queue[0] ?? null;
  },
  setQueueIndex: index => set({ queueIndex: index }),
  syncQueueToVideo: youtubeId =>
    set(state => {
      const queueIndex = state.queue.findIndex(item => item.youtube_id === youtubeId);
      if (queueIndex < 0) {
        return state;
      }

      return { queueIndex };
    }),
  attachPlaylistQueue: (title, items, currentId) =>
    set(state => {
      if (state.queueSource === 'shuffle' && state.queue.length > 0) {
        return state;
      }

      const queue = orderQueue(items, false, currentId);
      return {
        queue,
        queueIndex: 0,
        queueTitle: title,
        queueSource: 'playlist',
        shuffle: false,
        autoplay: true,
      };
    }),
  toggleShuffle: () =>
    set(state => {
      if (state.queue.length === 0) {
        return { shuffle: !state.shuffle };
      }

      const current = state.queue[state.queueIndex];
      const shuffle = !state.shuffle;
      const queue = orderQueue(state.queue, shuffle, current?.youtube_id);

      return {
        shuffle,
        queue,
        queueIndex: 0,
        queueSource: shuffle ? 'shuffle' : state.queueSource,
        autoplay: true,
      };
    }),
  getNextQueueItem: () => {
    const { queue, queueIndex } = get();
    return queue[queueIndex + 1] ?? null;
  },
}));
