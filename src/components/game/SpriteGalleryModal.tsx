import React from 'react';
import { SpriteGallery } from '../SpriteGallery';

interface SpriteGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SpriteGalleryModal: React.FC<SpriteGalleryModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md">
      <div className="relative w-full max-w-6xl h-[92vh] max-h-[900px] overflow-hidden flex flex-col">
        <SpriteGallery onClose={onClose} className="h-full" />
      </div>
    </div>
  );
};
