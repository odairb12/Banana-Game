import { GAME_CONFIG } from '../config/gameConfig';
import { SVG_ASSETS } from './SvgAssets';

export class AssetManager {
  private images: Map<string, HTMLImageElement[]> = new Map();
  private loadingCount: number = 0;
  private totalToLoad: number = 0;
  private isReady: boolean = false;

  public async loadAll(): Promise<void> {
    const assetEntries = Object.entries(GAME_CONFIG.assets);
    const svgEntries = Object.entries(SVG_ASSETS);
    // Adjust total to load: static assets + total number of SVG frames
    this.totalToLoad = assetEntries.length + svgEntries.reduce((acc, [, frames]) => acc + frames.length, 0);
    this.loadingCount = 0;
    this.isReady = false;

    // Load static background/other images
    const staticPromises = assetEntries.map(async ([key, src]) => {
      try {
        const img = await this.loadImage(src);
        const processedImg = await this.processImage(key, img);
        this.images.set(key, [processedImg]);
        this.loadingCount++;
      } catch (error) {
        console.error(`Failed to load asset: ${key} from ${src}`, error);
        this.loadingCount++;
      }
    });

    // Load SVG assets
    const svgPromises = svgEntries.map(async ([key, svgStrings]) => {
      const framePromises = svgStrings.map(async (svgString) => {
        try {
          const blob = new Blob([svgString], { type: 'image/svg+xml' });
          const url = URL.createObjectURL(blob);
          const img = await this.loadImage(url);
          this.loadingCount++;
          return img;
        } catch (error) {
          console.error(`Failed to load SVG frame for: ${key}`, error);
          this.loadingCount++;
          return null;
        }
      });
      const frames = (await Promise.all(framePromises)).filter(img => img !== null) as HTMLImageElement[];
      this.images.set(key, frames);
    });

    await Promise.all([...staticPromises, ...svgPromises]);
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
    // Only process character images with potential white backgrounds
    const characters = ['banana', 'pineapple', 'monkey', 'bat', 'gorilla'];
    if (!characters.includes(key)) return img;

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
        // Remove white/near-white pixels
        if (r > 245 && g > 245 && b > 245) {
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
    return this.images.get(key)?.[0];
  }

  public getImages(key: string): HTMLImageElement[] | undefined {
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
