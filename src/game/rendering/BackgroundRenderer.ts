import { assetManager } from '../resources/AssetManager';
import { levelManager } from '../levels/LevelManager';
import { GAME_CONFIG } from '../config/gameConfig';

export class BackgroundRenderer {
  /**
   * Main background renderer called before camera transform is applied (screen space).
   */
  public drawBackground(
    ctx: CanvasRenderingContext2D,
    level: number,
    cameraX: number,
    viewportWidth: number,
    viewportHeight: number
  ) {
    const info = levelManager.getLevelInfo(level);
    const bgImg = assetManager.getImage('background');
    const time = Date.now() * 0.001;

    ctx.save();

    // 1. Layer 0: Sky & Far Atmosphere (Parallax: 0.02)
    this.drawSkyAndCelestial(ctx, info, bgImg, cameraX, viewportWidth, viewportHeight, time);

    // 2. Layer 1: Distant Mountain Ridges & Volcano Silhouettes (Parallax: 0.15)
    this.drawDistantMountainRidges(ctx, info, cameraX, viewportWidth, viewportHeight);

    // 3. Layer 2: Far Forest Canopy & Tree Silhouettes (Parallax: 0.35)
    this.drawFarForestCanopy(ctx, info, cameraX, viewportWidth, viewportHeight);

    // 4. Layer 3: Midground Forest Trees & Glowing Spores (Parallax: 0.6)
    this.drawMidgroundForestTrees(ctx, info, cameraX, viewportWidth, viewportHeight, time);

    // 5. Ambient Level Tint Overlay
    ctx.fillStyle = info.bgGradient[0] + '18'; // 10% soft ambient tint
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    ctx.restore();
  }

  /**
   * Foreground parallax renderer called after camera/world rendering to overlay close elements (Parallax: 1.25)
   */
  public drawForegroundParallax(
    ctx: CanvasRenderingContext2D,
    level: number,
    cameraX: number,
    viewportWidth: number,
    viewportHeight: number
  ) {
    const info = levelManager.getLevelInfo(level);
    ctx.save();

    // Foreground trees and drooping vines move faster than the camera (1.25x)
    const factor = 1.25;
    const tileWidth = 800;
    const offsetX = (-cameraX * factor) % tileWidth;

    const startX = offsetX < 0 ? offsetX : offsetX - tileWidth;
    const endX = viewportWidth + tileWidth;

    ctx.fillStyle = '#021810'; // Dark silhouette foreground
    ctx.strokeStyle = info.accentColor;

    for (let x = startX; x < endX; x += tileWidth) {
      // 1. Giant Foreground Tree Trunk
      const trunkX = x + 150;
      ctx.beginPath();
      ctx.moveTo(trunkX - 45, viewportHeight);
      ctx.quadraticCurveTo(trunkX - 25, viewportHeight * 0.5, trunkX - 55, 0);
      ctx.lineTo(trunkX + 45, 0);
      ctx.quadraticCurveTo(trunkX + 35, viewportHeight * 0.5, trunkX + 65, viewportHeight);
      ctx.closePath();
      ctx.fill();

      // Tree Bark Accent Lines
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.moveTo(trunkX - 10, viewportHeight);
      ctx.quadraticCurveTo(trunkX, viewportHeight * 0.5, trunkX - 20, 0);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      // 2. Hanging Vines & Leaves from Top Edge
      const vineX = x + 400;
      ctx.fillStyle = '#063826';
      
      // Hanging Vine 1
      ctx.beginPath();
      ctx.moveTo(vineX, 0);
      ctx.quadraticCurveTo(vineX + 30, 120, vineX - 15, 220);
      ctx.quadraticCurveTo(vineX - 20, 120, vineX - 8, 0);
      ctx.fill();

      // Leaves on Vine
      for (let l = 30; l < 200; l += 35) {
        ctx.beginPath();
        ctx.ellipse(vineX + Math.sin(l) * 15, l, 16, 8, Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hanging Vine 2
      const vineX2 = x + 680;
      ctx.beginPath();
      ctx.moveTo(vineX2, 0);
      ctx.quadraticCurveTo(vineX2 - 25, 100, vineX2 + 10, 170);
      ctx.quadraticCurveTo(vineX2 + 15, 90, vineX2 + 8, 0);
      ctx.fill();
    }

    ctx.restore();
  }

  // ============================================================
  // PARALLAX LAYER IMPLEMENTATIONS
  // ============================================================

  /**
   * Layer 0: Sky Gradient, Sun/Moon, and Slow Moving Clouds (0.02x)
   */
  private drawSkyAndCelestial(
    ctx: CanvasRenderingContext2D,
    info: any,
    bgImg: HTMLImageElement | undefined,
    cameraX: number,
    w: number,
    h: number,
    time: number
  ) {
    if (bgImg && bgImg.width) {
      this.drawImageCover(ctx, bgImg, 0, 0, w, h, 0.5, 0.5);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, info.bgGradient[0]);
      grad.addColorStop(1, info.bgGradient[1]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Celestial Sun / Moon Glow (Parallax: 0.02)
    const sunX = w * 0.7 - cameraX * 0.02;
    const sunY = h * 0.25;

    ctx.save();
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 160);
    sunGrad.addColorStop(0, info.accentColor + '99');
    sunGrad.addColorStop(0.4, info.accentColor + '33');
    sunGrad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Slow Drifting Clouds (Parallax: 0.05 + time drift)
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    const cloudTile = 1000;
    const cloudOffset = ((-cameraX * 0.05) + (time * 12)) % cloudTile;
    const startCloudX = cloudOffset < 0 ? cloudOffset : cloudOffset - cloudTile;

    for (let cx = startCloudX; cx < w + cloudTile; cx += cloudTile) {
      this.drawCloudShape(ctx, cx + 100, 100, 180, 50);
      this.drawCloudShape(ctx, cx + 550, 160, 240, 65);
    }
    ctx.restore();
  }

  /**
   * Layer 1: Distant Mountain Ridges & Silhouettes (0.15x)
   */
  private drawDistantMountainRidges(
    ctx: CanvasRenderingContext2D,
    info: any,
    cameraX: number,
    w: number,
    h: number
  ) {
    ctx.save();
    const factor = 0.15;
    const tileWidth = 1200;
    const offsetX = (-cameraX * factor) % tileWidth;
    const startX = offsetX < 0 ? offsetX : offsetX - tileWidth;

    ctx.fillStyle = info.bgGradient[1] + 'aa';

    ctx.beginPath();
    ctx.moveTo(startX - 100, h);

    for (let x = startX - 100; x <= w + tileWidth; x += 150) {
      const ridgeY = h * 0.55 + Math.sin(x * 0.004) * 80 + Math.cos(x * 0.009) * 40;
      ctx.lineTo(x, ridgeY);
    }

    ctx.lineTo(w + tileWidth, h);
    ctx.closePath();
    ctx.fill();

    // Distant Haze Layer
    const hazeGrad = ctx.createLinearGradient(0, h * 0.6, 0, h);
    hazeGrad.addColorStop(0, info.bgGradient[0] + '00');
    hazeGrad.addColorStop(1, info.bgGradient[1] + 'cc');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    ctx.restore();
  }

  /**
   * Layer 2: Far Forest Canopy & Tree Silhouettes (0.35x)
   */
  private drawFarForestCanopy(
    ctx: CanvasRenderingContext2D,
    info: any,
    cameraX: number,
    w: number,
    h: number
  ) {
    ctx.save();
    const factor = 0.35;
    const tileWidth = 600;
    const offsetX = (-cameraX * factor) % tileWidth;
    const startX = offsetX < 0 ? offsetX : offsetX - tileWidth;

    ctx.fillStyle = '#062d1f';

    for (let x = startX; x < w + tileWidth; x += 120) {
      // Tree Trunk
      const trunkX = x + 60;
      const treeHeight = 350 + Math.sin(x * 0.05) * 60;
      const topY = h - treeHeight;

      ctx.fillRect(trunkX - 12, topY, 24, treeHeight);

      // Conical / Pine Canopy Layers
      for (let tier = 0; tier < 3; tier++) {
        const tierY = topY + tier * 55;
        const tierWidth = 70 + tier * 35;

        ctx.beginPath();
        ctx.moveTo(trunkX, tierY - 30);
        ctx.lineTo(trunkX - tierWidth / 2, tierY + 40);
        ctx.lineTo(trunkX + tierWidth / 2, tierY + 40);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * Layer 3: Midground Forest Trees with Mossy Bark & Glowing Forest Spores (0.6x)
   */
  private drawMidgroundForestTrees(
    ctx: CanvasRenderingContext2D,
    info: any,
    cameraX: number,
    w: number,
    h: number,
    time: number
  ) {
    ctx.save();
    const factor = 0.6;
    const tileWidth = 700;
    const offsetX = (-cameraX * factor) % tileWidth;
    const startX = offsetX < 0 ? offsetX : offsetX - tileWidth;

    for (let x = startX; x < w + tileWidth; x += tileWidth) {
      // Tree 1: Ancient Giant Oak / Banyan
      this.drawDetailedTree(ctx, x + 180, h, 110, h * 0.75, info.accentColor);

      // Tree 2: Curved Jungle Palm / Cedar
      this.drawDetailedTree(ctx, x + 520, h, 90, h * 0.8, info.accentColor);
    }

    // Floating Animated Forest Spores / Fireflies (Parallax: 0.6)
    ctx.fillStyle = info.accentColor;
    ctx.shadowColor = info.accentColor;
    ctx.shadowBlur = 10;

    for (let i = 0; i < 12; i++) {
      const sporeX = ((i * 180 + time * 30 - cameraX * factor) % (w + 200)) - 100;
      const sporeY = (h * 0.3) + Math.sin(time * 2 + i) * 60 + (i * 35) % (h * 0.5);
      const radius = 2 + Math.sin(time * 3 + i) * 1;

      ctx.globalAlpha = 0.5 + Math.sin(time * 4 + i) * 0.4;
      ctx.beginPath();
      ctx.arc(sporeX, sporeY, Math.max(1, radius), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // ============================================================
  // VECTOR DRAWING HELPERS
  // ============================================================

  private drawDetailedTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    groundY: number,
    width: number,
    height: number,
    accentColor: string
  ) {
    const topY = groundY - height;

    // Dark Trunk Base
    ctx.fillStyle = '#041d14';
    ctx.beginPath();
    ctx.moveTo(x - width * 0.6, groundY);
    ctx.quadraticCurveTo(x - width * 0.2, groundY - height * 0.5, x - width * 0.3, topY);
    ctx.lineTo(x + width * 0.3, topY);
    ctx.quadraticCurveTo(x + width * 0.2, groundY - height * 0.5, x + width * 0.6, groundY);
    ctx.closePath();
    ctx.fill();

    // Branch Arches
    ctx.strokeStyle = '#041d14';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x, topY + 80);
    ctx.quadraticCurveTo(x - 90, topY + 20, x - 160, topY - 30);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, topY + 120);
    ctx.quadraticCurveTo(x + 90, topY + 50, x + 150, topY);
    ctx.stroke();

    // Lush Leaf Canopy Clusters
    ctx.fillStyle = '#06422b';
    const clusters = [
      { cx: x - 160, cy: topY - 40, r: 65 },
      { cx: x + 150, cy: topY - 10, r: 60 },
      { cx: x - 40, cy: topY - 70, r: 85 },
      { cx: x + 50, cy: topY - 60, r: 80 }
    ];

    clusters.forEach(c => {
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Accent Edge Highlight on Leaves
    ctx.fillStyle = accentColor + '44';
    clusters.forEach(c => {
      ctx.beginPath();
      ctx.arc(c.cx - 10, c.cy - 12, c.r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawCloudShape(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number
  ) {
    ctx.beginPath();
    ctx.arc(x, y, height * 0.6, 0, Math.PI * 2);
    ctx.arc(x + width * 0.3, y - height * 0.2, height * 0.8, 0, Math.PI * 2);
    ctx.arc(x + width * 0.6, y, height * 0.5, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  public drawImageCover(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    targetWidth: number,
    targetHeight: number,
    focalX: number = 0.5,
    focalY: number = 0.5
  ) {
    if (!img.width || !img.height) return;

    const imgRatio = img.width / img.height;
    const targetRatio = targetWidth / targetHeight;

    let srcX = 0;
    let srcY = 0;
    let srcWidth = img.width;
    let srcHeight = img.height;

    if (imgRatio > targetRatio) {
      srcWidth = img.height * targetRatio;
      srcX = (img.width - srcWidth) * focalX;
    } else {
      srcHeight = img.width / targetRatio;
      srcY = (img.height - srcHeight) * focalY;
    }

    ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, x, y, targetWidth, targetHeight);
  }
}

export const backgroundRenderer = new BackgroundRenderer();

