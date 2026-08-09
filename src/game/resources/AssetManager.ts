import { GAME_CONFIG } from '../config/gameConfig';

export class AssetManager {
  private images: Map<string, HTMLImageElement> = new Map();
  private loadingCount: number = 0;
  private totalToLoad: number = 0;
  private isReady: boolean = false;

  public async loadAll(): Promise<void> {
    const assetEntries = Object.entries(GAME_CONFIG.assets);
    this.totalToLoad = assetEntries.length;
    this.loadingCount = 0;
    this.isReady = false;

    const promises = assetEntries.map(async ([key, src]) => {
      try {
        const img = await this.loadImage(src);
        const processedImg = await this.processImage(key, img);
        this.images.set(key, processedImg);
        this.loadingCount++;
      } catch (error) {
        console.error(`Failed to load asset: ${key} from ${src}`, error);
      }
    });

    await Promise.all(promises);
    this.isReady = true;
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  private async processImage(key: string, img: HTMLImageElement): Promise<HTMLImageElement> {
    // Only process characters/interactables
    if (!['banana', 'pineapple', 'monkey', 'bat', 'gorilla'].includes(key)) {
      return img;
    }

    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(img);
        return;
      }
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;
      
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Threshold for white removal
        if (r > 240 && g > 240 && b > 240) {
          data[i + 3] = 0;
        }
      }
      
      ctx.putImageData(imageData, 0, 0);
      const newImg = new Image();
      newImg.onload = () => resolve(newImg);
      newImg.src = canvas.toDataURL();
    });
  }

  public getImage(key: string): HTMLImageElement | undefined {
    return this.images.get(key);
  }

  public getProgress(): number {
    return this.totalToLoad === 0 ? 1 : this.loadingCount / this.totalToLoad;
  }

  public ready(): boolean {
    return this.isReady;
  }
}

export const assetManager = new AssetManager();
