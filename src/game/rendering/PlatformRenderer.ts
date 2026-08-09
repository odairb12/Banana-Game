import { assetManager } from '../resources/AssetManager';
import { Platform } from '../types';
import { levelManager } from '../levels/LevelManager';

export class PlatformRenderer {
  public drawPlatforms(ctx: CanvasRenderingContext2D, platforms: Platform[], level: number = 1) {
    const info = levelManager.getLevelInfo(level);
    
    // 3-slice caps
    const leftImg = assetManager.getImage('platform_left');
    const midImg = assetManager.getImage('platform_mid');
    const rightImg = assetManager.getImage('platform_right');

    // 9-slice grid
    const tl = assetManager.getImage('platform_top_left');
    const tm = assetManager.getImage('platform_top_mid');
    const tr = assetManager.getImage('platform_top_right');
    const ml = assetManager.getImage('platform_mid_left');
    const mm = assetManager.getImage('platform_mid_center');
    const mr = assetManager.getImage('platform_mid_right');
    const bl = assetManager.getImage('platform_bot_left');
    const bm = assetManager.getImage('platform_bot_mid');
    const br = assetManager.getImage('platform_bot_right');

    const has9Slice = tl && tm && tr && ml && mm && mr && bl && bm && br;

    platforms.forEach((plat) => {
      ctx.save();

      if (has9Slice && plat.height >= 30) {
        this.draw9SlicePlatform(ctx, plat, { tl, tm, tr, ml, mm, mr, bl, bm, br });
        // Level Accent Top Glow Border
        ctx.fillStyle = info.accentColor;
        ctx.fillRect(plat.x + 10, plat.y, plat.width - 20, 2);
      } else if (leftImg && midImg && rightImg) {
        const capWidth = Math.min(30, plat.width / 3);
        const midWidth = plat.width - capWidth * 2;

        // 1. Draw Left Cap
        ctx.drawImage(leftImg, plat.x, plat.y, capWidth, plat.height);

        // 2. Draw Tiled Middle Section
        if (midWidth > 0) {
          const tileWidth = 40;
          let currentX = plat.x + capWidth;
          const endX = plat.x + plat.width - capWidth;

          ctx.save();
          ctx.beginPath();
          ctx.rect(currentX, plat.y, midWidth, plat.height);
          ctx.clip();

          while (currentX < endX) {
            const drawW = Math.min(tileWidth, endX - currentX);
            ctx.drawImage(midImg, 0, 0, drawW, 50, currentX, plat.y, drawW, plat.height);
            currentX += tileWidth;
          }
          ctx.restore();
        }

        // 3. Draw Right Cap
        ctx.drawImage(rightImg, plat.x + plat.width - capWidth, plat.y, capWidth, plat.height);

        // Level Accent Top Glow Border
        ctx.fillStyle = info.accentColor;
        ctx.fillRect(plat.x + 10, plat.y, plat.width - 20, 3);
      } else {
        // High quality vector fallback platform
        const radius = Math.min(10, plat.height / 3);
        ctx.fillStyle = '#78350f';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.width, plat.height, radius);
        ctx.fill();
        ctx.stroke();

        // Top Accent Grass / Moss line
        ctx.fillStyle = info.accentColor;
        ctx.beginPath();
        ctx.roundRect(plat.x, plat.y, plat.width, 6, [radius, radius, 0, 0]);
        ctx.fill();
      }

      ctx.restore();
    });
  }

  private draw9SlicePlatform(
    ctx: CanvasRenderingContext2D,
    plat: Platform,
    slices: {
      tl: HTMLImageElement;
      tm: HTMLImageElement;
      tr: HTMLImageElement;
      ml: HTMLImageElement;
      mm: HTMLImageElement;
      mr: HTMLImageElement;
      bl: HTMLImageElement;
      bm: HTMLImageElement;
      br: HTMLImageElement;
    }
  ) {
    const cornerW = Math.min(24, plat.width / 2);
    const cornerH = Math.min(24, plat.height / 2);
    const midW = plat.width - cornerW * 2;
    const midH = plat.height - cornerH * 2;

    const x = plat.x;
    const y = plat.y;
    const w = plat.width;
    const h = plat.height;

    // 1. Top row
    ctx.drawImage(slices.tl, x, y, cornerW, cornerH);
    if (midW > 0) {
      ctx.drawImage(slices.tm, x + cornerW, y, midW, cornerH);
    }
    ctx.drawImage(slices.tr, x + w - cornerW, y, cornerW, cornerH);

    // 2. Middle row
    if (midH > 0) {
      ctx.drawImage(slices.ml, x, y + cornerH, cornerW, midH);
      if (midW > 0) {
        ctx.drawImage(slices.mm, x + cornerW, y + cornerH, midW, midH);
      }
      ctx.drawImage(slices.mr, x + w - cornerW, y + cornerH, cornerW, midH);
    }

    // 3. Bottom row
    ctx.drawImage(slices.bl, x, y + h - cornerH, cornerW, cornerH);
    if (midW > 0) {
      ctx.drawImage(slices.bm, x + cornerW, y + h - cornerH, midW, cornerH);
    }
    ctx.drawImage(slices.br, x + w - cornerW, y + h - cornerH, cornerW, cornerH);
  }
}

export const platformRenderer = new PlatformRenderer();
