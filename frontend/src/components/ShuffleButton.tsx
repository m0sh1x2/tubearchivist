import Button from './Button';

type ShuffleButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

const ShuffleButton = ({ disabled, onClick }: ShuffleButtonProps) => {
  return (
    <Button
      label="Shuffle"
      type="button"
      title="Shuffle videos and keep playing"
      disabled={disabled}
      onClick={onClick}
    />
  );
};

export default ShuffleButton;
