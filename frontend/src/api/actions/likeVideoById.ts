import APIClient from '../../functions/APIClient';

const likeVideoById = async (youtubeId: string) => {
  return APIClient(`/api/video/${youtubeId}/like/`, {
    method: 'POST',
  });
};

export default likeVideoById;
