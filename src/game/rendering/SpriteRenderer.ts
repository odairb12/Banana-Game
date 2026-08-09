import { Enemy, Entity, Projectile, CollectibleItem } from '../types';
import { assetManager } from '../resources/AssetManager';
import { GAME_CONFIG } from '../config/gameConfig';

export class SpriteRenderer {
  public drawPlayer(ctx: CanvasRenderingContext2D, player: Entity) {
    const animState = player.animationController?.getCurrentState() || 'idle';
    const images = assetManager.getImages(`banana_${animState}`) || assetManager.getImages('banana');
    const frameIndex = player.animationController?.getFrameIndex() || 0;
    const img = images && frameIndex < images.length ? images[frameIndex] : (images ? images[0] : undefined);

    const renderConfig = GAME_CONFIG.player.render || {
      width: 125,
      height: 153,
      anchorX: 0.5,
      anchorY: 1.0,
      offsetX: 0,
      offsetY: 4
    };

    ctx.save();

    // Bottom-center anchor based on physical collider + render offset
    const anchorX = player.x + player.width / 2 + (renderConfig.offsetX || 0);
    const anchorY = player.y + player.height + (renderConfig.offsetY || 0);

    ctx.translate(anchorX, anchorY);

    // Horizontal flip around anchor if facing left
    if (!player.facingRight) {
      ctx.scale(-1, 1);
    }

    if (img) {
      this.drawSpriteContain(
        ctx,
        img,
        0,
        0,
        renderConfig.width,
        renderConfig.height,
        renderConfig.anchorX,
        renderConfig.anchorY
      );
    } else {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-renderConfig.width / 2, -renderConfig.height, renderConfig.width, renderConfig.height);
    }

    ctx.restore();
  }

  public drawSpriteContain(
    ctx: CanvasRenderingContext2D,
    image: HTMLImageElement,
    x: number,
    y: number,
    maxWidth: number,
    maxHeight: number,
    anchorX = 0.5,
    anchorY = 1.0
  ) {
    const sourceWidth = image.naturalWidth || image.width || 180;
    const sourceHeight = image.naturalHeight || image.height || 220;

    const ratio = Math.min(maxWidth / sourceWidth, maxHeight / sourceHeight);

    const width = sourceWidth * ratio;
    const height = sourceHeight * ratio;

    const drawX = x - width * anchorX;
    const drawY = y - height * anchorY;

    ctx.drawImage(image, drawX, drawY, width, height);
  }

  public drawPineapple(ctx: CanvasRenderingContext2D, pineapple: Entity) {
    const images = assetManager.getImages('pineapple');
    let frameToDraw = 0;
    if (Math.abs(pineapple.vx) > 0.5) {
       frameToDraw = 1 + (Math.floor(Date.now() / 150) % 2); // Run 1 or 2
    }
    const img = images && frameToDraw < images.length ? images[frameToDraw] : (images ? images[0] : undefined);

    ctx.save();
    const bob = Math.sin(Date.now() * 0.005) * 6;
    const anchorX = pineapple.x + pineapple.width / 2;
    const anchorY = pineapple.y + pineapple.height + bob;

    ctx.translate(anchorX, anchorY);

    if (img) {
      this.drawImageContain(ctx, img, -pineapple.width / 2, -pineapple.height, pineapple.width, pineapple.height, 0.5, 1.0);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-pineapple.width / 2, -pineapple.height, pineapple.width, pineapple.height);
    }

    ctx.restore();
  }

  public drawEnemies(ctx: CanvasRenderingContext2D, enemies: Enemy[]) {
    enemies.forEach((enemy) => {
      if (!enemy.alive) return;

      const key = enemy.type === 'boss' ? 'gorilla' : enemy.type === 'air' ? 'bat' : 'monkey';
      const images = assetManager.getImages(key);
      const frameIndex = images ? Math.floor(Date.now() / 180) % images.length : 0;
      const img = images ? images[frameIndex] : undefined;

      ctx.save();

      let offsetY = 0;
      if (enemy.type === 'air') {
        offsetY = Math.sin(Date.now() * 0.005) * 8;
      } else if (Math.abs(enemy.vx) > 0) {
        offsetY = Math.sin(Date.now() * 0.01) * 4;
      }

      if (enemy.type === 'air') {
        // Air enemy centered anchor
        const anchorX = enemy.x + enemy.width / 2;
        const anchorY = enemy.y + enemy.height / 2 + offsetY;
        ctx.translate(anchorX, anchorY);
        if (!enemy.facingRight) ctx.scale(-1, 1);

        if (img) {
          this.drawImageContain(ctx, img, -enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height, 0.5, 0.5);
        } else {
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(-enemy.width / 2, -enemy.height / 2, enemy.width, enemy.height);
        }
      } else {
        // Ground & Boss bottom-center anchor
        const anchorX = enemy.x + enemy.width / 2;
        const anchorY = enemy.y + enemy.height + offsetY;
        ctx.translate(anchorX, anchorY);
        if (!enemy.facingRight) ctx.scale(-1, 1);

        if (img) {
          this.drawImageContain(ctx, img, -enemy.width / 2, -enemy.height, enemy.width, enemy.height, 0.5, 1.0);
        } else {
          ctx.fillStyle = enemy.type === 'boss' ? '#ef4444' : '#78350f';
          ctx.fillRect(-enemy.width / 2, -enemy.height, enemy.width, enemy.height);
        }
      }

      ctx.restore();
    });
  }

  public drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
    projectiles.forEach((p) => {
      if (!p.active) return;
      ctx.save();
      ctx.translate(p.x + p.width / 2, p.y + p.height / 2);

      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, p.width / 2);
      gradient.addColorStop(0, '#ffffff');
      gradient.addColorStop(0.3, '#fde047');
      gradient.addColorStop(1, '#ea580c');

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, p.width / 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    });
  }

  public drawItems(ctx: CanvasRenderingContext2D, items: CollectibleItem[]) {
    const time = Date.now() * 0.005;
    items.forEach((item) => {
      if (item.collected) return;

      ctx.save();
      const bob = Math.sin(time + item.bobOffset) * 6;
      const centerX = item.x + item.width / 2;
      const centerY = item.y + item.height / 2 + bob;

      ctx.translate(centerX, centerY);

      // Glowing aura backing
      const auraColor =
        item.type === 'banana'
          ? 'rgba(250, 204, 21, 0.4)'
          : item.type === 'star'
          ? 'rgba(56, 189, 248, 0.4)'
          : item.type === 'heart'
          ? 'rgba(239, 68, 68, 0.4)'
          : 'rgba(251, 191, 36, 0.4)';

      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(0, 0, item.width * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Render Item Shape based on type
      if (item.type === 'banana') {
        // Golden Banana Crescent
        ctx.fillStyle = '#facc15';
        ctx.shadowColor = '#eab308';
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 10, -Math.PI / 6, 0, Math.PI * 2);
        ctx.fill();

        // Tip detail
        ctx.fillStyle = '#854d0e';
        ctx.beginPath();
        ctx.arc(-14, -6, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'star') {
        // 5-Point Star Fruit
        ctx.fillStyle = '#38bdf8';
        ctx.shadowColor = '#0284c7';
        ctx.shadowBlur = 12;

        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const outerAngle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          const innerAngle = outerAngle + (2 * Math.PI) / 10;
          const rx = Math.cos(outerAngle) * 16;
          const ry = Math.sin(outerAngle) * 16;
          const irx = Math.cos(innerAngle) * 7;
          const iry = Math.sin(innerAngle) * 7;

          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
          ctx.lineTo(irx, iry);
        }
        ctx.closePath();
        ctx.fill();
      } else if (item.type === 'heart') {
        // Red Health Heart
        ctx.fillStyle = '#ef4444';
        ctx.shadowColor = '#dc2626';
        ctx.shadowBlur = 10;

        ctx.beginPath();
        ctx.moveTo(0, 10);
        ctx.bezierCurveTo(-14, -2, -16, -12, -7, -14);
        ctx.bezierCurveTo(0, -14, 0, -6, 0, -6);
        ctx.bezierCurveTo(0, -6, 0, -14, 7, -14);
        ctx.bezierCurveTo(16, -12, 14, -2, 0, 10);
        ctx.closePath();
        ctx.fill();
      } else {
        // Tropical Coin
        ctx.fillStyle = '#fbbf24';
        ctx.shadowColor = '#d97706';
        ctx.shadowBlur = 10;

        const scaleX = Math.abs(Math.cos(time * 2 + item.bobOffset));
        ctx.scale(scaleX, 1);

        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  /**
   * Helper: Draws an HTMLImageElement inside target bounding box preserving aspect ratio.
   */
  public drawImageContain(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    targetX: number,
    targetY: number,
    targetWidth: number,
    targetHeight: number,
    anchorX: number = 0.5,
    anchorY: number = 1.0
  ) {
    if (!img.width || !img.height) {
      ctx.fillRect(targetX, targetY, targetWidth, targetHeight);
      return;
    }

    const imgRatio = img.width / img.height;
    const targetRatio = targetWidth / targetHeight;

    let renderWidth = targetWidth;
    let renderHeight = targetHeight;

    if (imgRatio > targetRatio) {
      renderWidth = targetWidth;
      renderHeight = targetWidth / imgRatio;
    } else {
      renderHeight = targetHeight;
      renderWidth = targetHeight * imgRatio;
    }

    const drawX = targetX + (targetWidth - renderWidth) * anchorX;
    const drawY = targetY + (targetHeight - renderHeight) * anchorY;

    ctx.drawImage(img, drawX, drawY, renderWidth, renderHeight);
  }
}

export const spriteRenderer = new SpriteRenderer();
