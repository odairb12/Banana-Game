import { GAME_CONFIG } from '../config/gameConfig';
import { SVG_ASSETS } from './SvgAssets';
import { PLATFORM_ASSETS } from './PlatformAssets';
import { BANANA_ANIMATIONS } from '../animation/bananaAnimations';

export class AssetManager {
  private images: Map<string, HTMLImageElement[]> = new Map();
  private objectUrlsToRevoke: string[] = [];
  private loadingCount: number = 0;
  private totalToLoad: number = 0;
  private isReady: boolean = false;

  public async loadAll(): Promise<void> {
    this.cleanupOldUrls();
    this.images.clear();

    const bananaAnimationEntries = Object.entries(BANANA_ANIMATIONS).map(([key, anim]) => [`banana_${key}`, anim.frames] as [string, string[]]);
    const bananaSvgMap: Record<string, string[]> = Object.fromEntries(bananaAnimationEntries);

    const allSvgAssets: Record<string, string[]> = {
      ...bananaSvgMap,
      ...SVG_ASSETS,
      ...PLATFORM_ASSETS
    };
    const svgEntries = Object.entries(allSvgAssets);
    const assetEntries = Object.entries(GAME_CONFIG.assets);

    this.totalToLoad = svgEntries.reduce((acc, [, frames]) => acc + frames.length, 0) + assetEntries.length;
    this.loadingCount = 0;
    this.isReady = false;

    // 1. Load SVG vector assets first (Blob -> ObjectURL -> HTMLImageElement)
    const svgPromises = svgEntries.map(async ([key, svgStrings]) => {
      const framePromises = svgStrings.map(async (svgString) => {
        const img = await this.loadSvgFrame(svgString, key);
        this.loadingCount++;
        return img;
      });
      const frames = (await Promise.all(framePromises)).filter(img => img !== null) as HTMLImageElement[];
      if (frames.length > 0) {
        this.images.set(key, frames);
      }
    });

    // 2. Load static background & image assets
    const staticPromises = assetEntries.map(async ([key, src]) => {
      try {
        const img = await this.loadImage(src);
        this.loadingCount++;
        if (!this.images.has(key) || key === 'background') {
          this.images.set(key, [img]);
        }
      } catch (error) {
        console.warn(`Failed to load static raster asset: ${key} from ${src}, using fallback`, error);
        this.loadingCount++;
      }
    });

    await Promise.all([...svgPromises, ...staticPromises]);

    // Set fallback key 'banana' to banana_idle frames for backwards compatibility
    if (this.images.has('banana_idle')) {
      this.images.set('banana', this.images.get('banana_idle')!);
    }

    this.isReady = true;
  }

  private async loadSvgFrame(svgString: string, key: string): Promise<HTMLImageElement | null> {
    try {
      let processedSvg = svgString.trim();
      const rootSvgMatch = processedSvg.match(/<svg[^>]*>/i);
      const rootSvgTag = rootSvgMatch ? rootSvgMatch[0] : '';
      
      if (!rootSvgTag.includes('width=')) {
        const viewBoxMatch = processedSvg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/i);
        if (viewBoxMatch) {
          const width = viewBoxMatch[1];
          const height = viewBoxMatch[2];
          processedSvg = processedSvg.replace(/<svg\b/i, `<svg width="${width}" height="${height}"`);
        }
      }

      // Method 1: Blob Object URL
      try {
        const blob = new Blob([processedSvg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        this.objectUrlsToRevoke.push(url);
        return await this.loadImage(url);
      } catch (blobErr) {
        // Method 2: Encoded Data URI
        const encoded = encodeURIComponent(processedSvg);
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encoded}`;
        return await this.loadImage(dataUrl);
      }
    } catch (error) {
      console.error(`Failed to load SVG frame for: ${key}`, error);
      return null;
    }
  }

  private cleanupOldUrls() {
    for (const url of this.objectUrlsToRevoke) {
      URL.revokeObjectURL(url);
    }
    this.objectUrlsToRevoke = [];
  }

  private loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  public getImage(key: string): HTMLImageElement | undefined {
    return this.images.get(key)?.[0];
  }

  public getImages(key: string): HTMLImageElement[] | undefined {
    return this.images.get(key);
  }

  public getProgress(): number {
    return this.totalToLoad === 0 ? 1 : Math.min(1, this.loadingCount / this.totalToLoad);
  }

  public ready(): boolean {
    return this.isReady;
  }
}

export const assetManager = new AssetManager();
