import iconThumb from '/img/icon-thumb.svg';

type LikeButtonProps = {
  liked: boolean;
  onClick?: (status: boolean) => void | Promise<void>;
  onDone?: (status: boolean) => void;
};

const LikeButton = ({ liked, onClick, onDone }: LikeButtonProps) => {
  return (
    <img
      src={iconThumb}
      alt={liked ? 'liked-icon' : 'unliked-icon'}
      className={`like-button ${liked ? 'liked' : 'unliked'}`}
      title={liked ? 'Unlike' : 'Like'}
      onClick={async event => {
        event.preventDefault();
        event.stopPropagation();
        const nextLiked = !liked;
        await onClick?.(nextLiked);
        onDone?.(nextLiked);
      }}
    />
  );
};

export default LikeButton;
