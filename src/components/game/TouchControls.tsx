import { InputAction } from '../../game/types';
import { gameEngine } from '../../game/core/GameEngine';

export const TouchControls = () => {
  const handleAction = (action: InputAction, state: boolean) => {
    gameEngine.setAction(action, state);
  };

  return (
    <div className="absolute inset-x-0 bottom-0 z-50 p-6 md:hidden flex justify-between items-end pointer-events-none select-none">
      {/* Left side: Movement */}
      <div className="flex gap-4 pointer-events-auto">
        <ControlButton 
          onState={(s) => handleAction(InputAction.MOVE_LEFT, s)}
          label="◀"
        />
        <ControlButton 
          onState={(s) => handleAction(InputAction.MOVE_RIGHT, s)}
          label="▶"
        />
      </div>

      {/* Right side: Actions */}
      <div className="flex gap-4 items-end pointer-events-auto">
        <ControlButton 
          onState={(s) => handleAction(InputAction.FIRE, s)}
          label="FIRE"
          color="bg-red-500"
          size="w-20 h-20"
        />
        <ControlButton 
          onState={(s) => handleAction(InputAction.JUMP, s)}
          label="JUMP"
          color="bg-emerald-400"
          textColor="text-emerald-950"
          size="w-24 h-24"
        />
      </div>
    </div>
  );
};

interface ControlButtonProps {
  onState: (state: boolean) => void;
  label: string;
  color?: string;
  textColor?: string;
  size?: string;
}

const ControlButton = ({ onState, label, color = 'bg-black/20', textColor = 'text-white', size = 'w-16 h-16' }: ControlButtonProps) => (
  <button
    onPointerDown={() => onState(true)}
    onPointerUp={() => onState(false)}
    onPointerCancel={() => onState(false)}
    onPointerLeave={() => onState(false)}
    className={`${size} ${color} ${textColor} backdrop-blur-md border-2 border-white/10 rounded-2xl flex items-center justify-center font-black text-lg active:scale-90 transition-transform shadow-xl touch-none`}
  >
    {label}
  </button>
);
