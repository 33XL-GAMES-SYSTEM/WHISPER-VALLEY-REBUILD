import {
  getLakePuzzleTileDataUrls,
  LAKE_PUZZLE_COLS,
  LAKE_PUZZLE_ROWS,
} from '../procedural/lakePuzzleArtGenerator';

interface PuzzlePlayerLike {
  x: number;
  y: number;
  largura?: number;
  altura?: number;
  displayWidth?: number;
  displayHeight?: number;
}

interface LakeInitOptions {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  orientationVisible?: boolean;
}

interface LakePiece {
  index: number;
  src: string;
  el: HTMLImageElement;
  fixed: boolean;
}

interface LakeModalDom {
  overlay: HTMLDivElement;
  gridWrap: HTMLDivElement;
  scrambleWrap: HTMLDivElement;
  pieces: LakePiece[];
}

export const LakePuzzle = (function () {
  const state = {
    x: 0,
    y: 0,
    w: 200,
    h: 200,
    orientationVisible: true,
    completed: false,
    modalOpen: false,
    dom: null as LakeModalDom | null,
  };

  const ROWS = LAKE_PUZZLE_ROWS;
  const COLS = LAKE_PUZZLE_COLS;

  function createEl<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    css: Partial<CSSStyleDeclaration> = {}
  ): HTMLElementTagNameMap[K] {
    const e = document.createElement(tag);
    Object.assign(e.style, css);
    return e;
  }

  function computeBoardSize(): { boardSize: number; trayW: number; trayH: number; stacked: boolean } {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const stacked = vw < 820;
    if (stacked) {
      const maxDim = Math.min(vw - 44, Math.floor(vh * 0.44), 360);
      const boardSize = Math.max(224, Math.floor(maxDim / COLS) * COLS);
      const trayH = Math.max(150, Math.min(220, Math.floor(vh * 0.25)));
      return { boardSize, trayW: boardSize, trayH, stacked: true };
    }
    const maxDim = Math.min(Math.floor(vh * 0.68), Math.floor((vw - 120) * 0.56), 520);
    const boardSize = Math.max(320, Math.floor(maxDim / COLS) * COLS);
    const trayW = Math.min(360, Math.max(220, Math.floor(boardSize * 0.68)));
    return { boardSize, trayW, trayH: boardSize, stacked: false };
  }

  function createModal(): LakeModalDom {
    if (state.dom) return state.dom;

    const tileUrls = getLakePuzzleTileDataUrls();
    const { boardSize, trayW, trayH, stacked } = computeBoardSize();
    const pieceW = boardSize / COLS;
    const pieceH = boardSize / ROWS;

    const overlay = createEl('div', {
      position: 'fixed',
      inset: '0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '10px',
      backgroundColor: 'rgba(3, 8, 14, 0.84)',
      backdropFilter: 'blur(2px)',
      zIndex: '10000',
      visibility: 'hidden',
    });
    overlay.id = 'lake-puzzle-modal';

    const box = createEl('div', {
      background: 'linear-gradient(180deg, #0f1b24 0%, #081017 100%)',
      border: '2px solid #3f6b82',
      borderRadius: '10px',
      boxShadow: '0 14px 40px rgba(0,0,0,0.85)',
      padding: '14px 16px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '10px',
      color: '#e2f1f8',
      fontFamily: 'monospace',
      maxWidth: '96vw',
      maxHeight: '95dvh',
      overflow: 'hidden',
    });

    const title = createEl('h2', {
      width: '100%',
      textAlign: 'center',
      margin: '0',
      fontSize: stacked ? '14px' : '17px',
      color: '#d2f0ff',
    });
    title.innerText = 'Monte a imagem da Pedra do Lago';

    const workRow = createEl('div', {
      display: 'flex',
      flexDirection: stacked ? 'column' : 'row',
      gap: '12px',
      alignItems: 'center',
      justifyContent: 'center',
    });

    const gridWrap = createEl('div', {
      position: 'relative',
      width: `${boardSize}px`,
      height: `${boardSize}px`,
      background: '#0a141c',
      border: '2px solid #2b5066',
      boxShadow: 'inset 0 0 22px rgba(46, 168, 201, 0.14)',
      touchAction: 'none',
    });

    for (let r = 1; r < ROWS; r++) {
      const line = createEl('div', {
        position: 'absolute',
        top: `${pieceH * r}px`,
        left: '0',
        width: '100%',
        height: '1px',
        background: 'rgba(130, 210, 240, 0.18)',
        pointerEvents: 'none',
      });
      gridWrap.appendChild(line);
    }
    for (let c = 1; c < COLS; c++) {
      const line = createEl('div', {
        position: 'absolute',
        left: `${pieceW * c}px`,
        top: '0',
        width: '1px',
        height: '100%',
        background: 'rgba(130, 210, 240, 0.18)',
        pointerEvents: 'none',
      });
      gridWrap.appendChild(line);
    }

    const scrambleWrap = createEl('div', {
      position: 'relative',
      width: `${trayW}px`,
      height: `${trayH}px`,
      border: '1px dashed #3d6378',
      background: '#0a131a',
      borderRadius: '6px',
      touchAction: 'none',
    });

    const fecharBtn = createEl('button', {
      padding: '8px 18px',
      borderRadius: '6px',
      cursor: 'pointer',
      border: '1px solid #3c596b',
      background: '#172633',
      color: '#e2f1f8',
      fontFamily: 'monospace',
    });
    fecharBtn.innerText = 'Fechar';

    workRow.appendChild(gridWrap);
    workRow.appendChild(scrambleWrap);
    box.appendChild(title);
    box.appendChild(workRow);
    box.appendChild(fecharBtn);
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    const pieces: LakePiece[] = [];
    const indices = Array.from({ length: ROWS * COLS }, (_, i) => i).sort(
      () => Math.random() - 0.5
    );

    const maxSpawnX = Math.max(4, trayW - pieceW - 4);
    const maxSpawnY = Math.max(4, trayH - pieceH - 4);

    indices.forEach((index) => {
      const src = tileUrls[index] || '';
      const img = document.createElement('img');
      img.src = src;
      img.draggable = false;
      img.alt = `peça-${index + 1}`;
      Object.assign(img.style, {
        position: 'absolute',
        width: `${pieceW}px`,
        height: `${pieceH}px`,
        left: `${4 + Math.random() * maxSpawnX}px`,
        top: `${4 + Math.random() * maxSpawnY}px`,
        cursor: 'grab',
        zIndex: '10',
        imageRendering: 'pixelated',
        userSelect: 'none',
        touchAction: 'none',
        boxShadow: '0 2px 8px rgba(0,0,0,0.65)',
        outline: '1px solid rgba(158, 245, 255, 0.2)',
      });
      const piece: LakePiece = { index, src, el: img, fixed: false };
      scrambleWrap.appendChild(img);
      makeDraggable(piece, [scrambleWrap, gridWrap], pieceW, pieceH);
      pieces.push(piece);
    });

    fecharBtn.addEventListener('click', hideModal);

    state.dom = { overlay, gridWrap, scrambleWrap, pieces };
    return state.dom;
  }

  function makeDraggable(
    piece: LakePiece,
    containers: [HTMLDivElement, HTMLDivElement],
    pieceW: number,
    pieceH: number
  ) {
    const el = piece.el;
    let dragging = false;
    let activePointerId: number | null = null;
    let offsetX = 0;
    let offsetY = 0;

    const clampToViewport = (gx: number, gy: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      return {
        x: Math.max(4, Math.min(vw - pieceW - 4, gx)),
        y: Math.max(4, Math.min(vh - pieceH - 4, gy)),
      };
    };

    el.addEventListener('pointerdown', (e) => {
      if (piece.fixed) return;
      dragging = true;
      activePointerId = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      el.style.cursor = 'grabbing';
      el.style.zIndex = '1000';

      const parentRect = el.parentElement?.getBoundingClientRect();
      const curLeft = parseFloat(el.style.left || '0');
      const curTop = parseFloat(el.style.top || '0');
      offsetX = e.clientX - ((parentRect?.left ?? 0) + curLeft);
      offsetY = e.clientY - ((parentRect?.top ?? 0) + curTop);
      e.preventDefault();
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      const clamped = clampToViewport(e.clientX - offsetX, e.clientY - offsetY);
      const parentRect = el.parentElement?.getBoundingClientRect();
      el.style.left = `${clamped.x - (parentRect?.left ?? 0)}px`;
      el.style.top = `${clamped.y - (parentRect?.top ?? 0)}px`;
    });

    window.addEventListener('pointerup', (e) => {
      if (!dragging || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      dragging = false;
      activePointerId = null;
      el.style.cursor = 'grab';
      el.style.zIndex = '10';

      const pieceCenterX = e.clientX - offsetX + pieceW * 0.5;
      const pieceCenterY = e.clientY - offsetY + pieceH * 0.5;

      const overContainer = containers.find((c) => {
        const rect = c.getBoundingClientRect();
        return (
          pieceCenterX >= rect.left &&
          pieceCenterX <= rect.right &&
          pieceCenterY >= rect.top &&
          pieceCenterY <= rect.bottom
        );
      });

      const targetContainer = overContainer ?? containers[0];
      targetContainer.appendChild(el);
      const rect = targetContainer.getBoundingClientRect();
      const clamped = clampToViewport(e.clientX - offsetX, e.clientY - offsetY);
      const left = clamped.x - rect.left;
      const top = clamped.y - rect.top;

      el.style.left = `${left}px`;
      el.style.top = `${top}px`;

      if (targetContainer === containers[1]) {
        const correctRow = Math.floor(piece.index / COLS);
        const correctCol = piece.index % COLS;
        const targetX = correctCol * pieceW;
        const targetY = correctRow * pieceH;
        const snapRadius = Math.max(24, Math.round(pieceW * 0.32));
        const dist = Math.hypot(left - targetX, top - targetY);

        if (dist < snapRadius) {
          el.style.left = `${targetX}px`;
          el.style.top = `${targetY}px`;
          piece.fixed = true;
          el.style.cursor = 'default';
          el.style.pointerEvents = 'none';
          el.style.zIndex = '5';
          el.style.boxShadow = 'none';
          el.style.outline = 'none';
          checkCompletion();
        }
      }
    });
  }

  function checkCompletion() {
    if (!state.dom) return;
    const allFixed = state.dom.pieces.every((p) => p.fixed);
    if (allFixed && !state.completed) {
      state.completed = true;

      const message = createEl('div', {
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        padding: '14px 22px',
        borderRadius: '8px',
        background: 'rgba(5, 14, 22, 0.92)',
        border: '1px solid #7bd4e8',
        color: '#e8fbff',
        fontFamily: 'monospace',
        fontSize: '18px',
        textAlign: 'center',
        opacity: '0',
        transition: 'opacity 1.5s ease',
        textShadow: '0 0 10px rgba(123, 212, 232, 0.55)',
        zIndex: '2000',
        pointerEvents: 'none',
      });
      message.innerText = 'A imagem se completa... algo muda no ar.';

      state.dom.overlay.appendChild(message);
      requestAnimationFrame(() => {
        message.style.opacity = '1';
      });
      setTimeout(() => {
        message.style.opacity = '0';
      }, 2800);
      setTimeout(() => {
        hideModal();
        message.remove();
      }, 4500);
    }
  }

  function showModal() {
    if (state.completed) return;
    const dom = createModal();
    dom.overlay.style.visibility = 'visible';
    state.modalOpen = true;
  }

  function hideModal() {
    if (!state.dom) return;
    state.dom.overlay.style.visibility = 'hidden';
    state.modalOpen = false;
  }

  return {
    init(opts: LakeInitOptions = {}) {
      if (typeof opts.x === 'number') state.x = opts.x;
      if (typeof opts.y === 'number') state.y = opts.y;
      if (typeof opts.w === 'number') state.w = opts.w;
      if (typeof opts.h === 'number') state.h = opts.h;
      if (typeof opts.orientationVisible === 'boolean') {
        state.orientationVisible = opts.orientationVisible;
      }
      state.completed = false;
      state.modalOpen = false;
    },

    playerInArea(player: PuzzlePlayerLike | null, _map?: unknown): boolean {
      void _map;
      if (!player) return false;
      const px = player.x + (player.largura || player.displayWidth || 0) / 2;
      const py = player.y + (player.altura || player.displayHeight || 0) / 2;
      return (
        px >= state.x &&
        px <= state.x + state.w &&
        py >= state.y &&
        py <= state.y + state.h
      );
    },

    showModal,
    hideModal,

    isCompleted() {
      return state.completed;
    },

    forceComplete() {
      state.completed = true;
    },

    isModalOpen() {
      return state.modalOpen;
    },
  };
})();
