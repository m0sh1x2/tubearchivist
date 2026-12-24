import APIClient from '../../functions/APIClient';

const unlikeVideoById = async (youtubeId: string) => {
  return APIClient(`/api/video/${youtubeId}/like/`, {
    method: 'DELETE',
  });
};

export default unlikeVideoById;
