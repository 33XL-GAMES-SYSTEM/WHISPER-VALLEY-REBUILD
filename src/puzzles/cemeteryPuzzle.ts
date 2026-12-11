import { getCemeteryTombstoneDataUrls } from '../procedural/puzzleSymbolsGenerator';

interface PuzzlePlayerLike {
  x: number;
  y: number;
  largura?: number;
  altura?: number;
  displayWidth?: number;
  displayHeight?: number;
}

interface CemeteryInitOptions {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  completed?: boolean;
}

export const CemeteryPuzzle = (function () {
  const STATE = {
    active: false,
    completed: false,
    rect: { x: 0, y: 0, w: 64, h: 64 },
    showModal: false,
  };

  const CORRECT_SLOTS: readonly (readonly string[])[] = [
    ['sophie'],
    ['danny'],
    ['johnathan', 'jonathan'],
  ];
  const PROX_DIST = 130;

  function createModal() {
    if (document.getElementById('cemetery-puzzle-modal')) return;

    const tombstoneUrls = getCemeteryTombstoneDataUrls();

    const modal = document.createElement('div');
    modal.id = 'cemetery-puzzle-modal';
    Object.assign(modal.style, {
      position: 'fixed',
      inset: '0',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '12px',
      background: 'rgba(4, 7, 11, 0.78)',
      backdropFilter: 'blur(2px)',
      zIndex: '9999',
      visibility: 'hidden',
    });

    const box = document.createElement('div');
    Object.assign(box.style, {
      width: 'min(700px, 95vw)',
      maxHeight: '92dvh',
      overflowY: 'auto',
      background: 'linear-gradient(180deg, #151921 0%, #0c0f15 100%)',
      border: '2px solid #556173',
      padding: '20px',
      color: '#e5ebf2',
      fontFamily: 'monospace',
      borderRadius: '10px',
      boxShadow: '0 14px 36px rgba(0,0,0,0.82)',
    });

    const title = document.createElement('h2');
    title.innerText = 'Escreva o nome daqueles que se foram.';
    Object.assign(title.style, {
      margin: '0 0 14px 0',
      color: '#f1f5f9',
      fontSize: '17px',
      textAlign: 'center',
    });

    const inputsWrap = document.createElement('div');
    Object.assign(inputsWrap.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
      gap: '12px',
      marginBottom: '14px',
    });

    const inputs: HTMLInputElement[] = [];
    for (let i = 0; i < 3; i++) {
      const col = document.createElement('div');
      Object.assign(col.style, {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '12px 10px',
        borderRadius: '8px',
        background: 'rgba(10, 14, 20, 0.65)',
        border: '1px solid rgba(110, 128, 152, 0.3)',
      });

      const img = document.createElement('img');
      img.className = 'cemetery-tombstone-img';
      img.src = tombstoneUrls[i] || '';
      img.alt = `lápide-${i + 1}`;
      Object.assign(img.style, {
        width: '84px',
        height: '98px',
        objectFit: 'contain',
        imageRendering: 'pixelated',
        filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.75))',
        marginBottom: '10px',
      });

      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'Nome';
      Object.assign(input.style, {
        width: '100%',
        padding: '9px 10px',
        fontSize: '15px',
        borderRadius: '6px',
        border: '1px solid #59687d',
        background: '#171d26',
        color: '#ffffff',
        textAlign: 'center',
        fontFamily: 'monospace',
      });
      input.addEventListener('keydown', (e) => e.stopPropagation());
      input.addEventListener('keyup', (e) => e.stopPropagation());

      col.appendChild(img);
      col.appendChild(input);
      inputsWrap.appendChild(col);
      inputs.push(input);
    }

    const mensagem = document.createElement('div');
    mensagem.id = 'cemetery-puzzle-msg';
    Object.assign(mensagem.style, {
      minHeight: '22px',
      marginBottom: '12px',
      textAlign: 'center',
      color: '#ffdede',
      fontSize: '14px',
    });

    const footer = document.createElement('div');
    Object.assign(footer.style, {
      display: 'flex',
      justifyContent: 'center',
      gap: '10px',
    });

    const verificarBtn = document.createElement('button');
    verificarBtn.innerText = 'Verificar';
    Object.assign(verificarBtn.style, {
      padding: '10px 18px',
      borderRadius: '6px',
      border: '1px solid #60a5fa',
      cursor: 'pointer',
      background: 'linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%)',
      color: '#fff',
      fontWeight: 'bold',
      fontFamily: 'monospace',
    });

    const closeBtn = document.createElement('button');
    closeBtn.innerText = 'Fechar';
    Object.assign(closeBtn.style, {
      padding: '10px 16px',
      borderRadius: '6px',
      border: '1px solid #4b5563',
      background: '#1f2630',
      color: '#e5e7eb',
      cursor: 'pointer',
      fontFamily: 'monospace',
    });

    closeBtn.addEventListener('click', hideModal);

    footer.appendChild(verificarBtn);
    footer.appendChild(closeBtn);

    box.appendChild(title);
    box.appendChild(inputsWrap);
    box.appendChild(mensagem);
    box.appendChild(footer);
    modal.appendChild(box);
    document.body.appendChild(modal);

    verificarBtn.addEventListener('click', () => {
      const vals = inputs.map((i) => (i.value || '').trim().toLowerCase());
      const ok =
        vals.length === 3 &&
        CORRECT_SLOTS[0].includes(vals[0]) &&
        CORRECT_SLOTS[1].includes(vals[1]) &&
        CORRECT_SLOTS[2].includes(vals[2]);

      if (ok) {
        mensagem.style.color = '#4ade80';
        mensagem.textContent = 'Correto! O silêncio agora repousa em paz...';
        STATE.completed = true;
        STATE.active = false;
        setTimeout(() => {
          hideModal();
        }, 2000);
      } else {
        mensagem.style.color = '#f87171';
        mensagem.textContent = 'Errado. Tente novamente.';
      }
    });

    inputs[2].addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        inputs[2].blur();
        verificarBtn.click();
      }
    });
  }

  function showModal() {
    if (STATE.completed) return;
    createModal();
    const modal = document.getElementById('cemetery-puzzle-modal');
    if (!modal) return;
    const freshUrls = getCemeteryTombstoneDataUrls();
    modal.querySelectorAll<HTMLImageElement>('.cemetery-tombstone-img').forEach((img, idx) => {
      if (freshUrls[idx]) img.src = freshUrls[idx];
    });
    modal.style.visibility = 'visible';
    const first = modal.querySelector('input');
    if (first) {
      first.focus();
      first.select();
    }
    STATE.showModal = true;
  }

  function hideModal() {
    const modal = document.getElementById('cemetery-puzzle-modal');
    if (modal) modal.style.visibility = 'hidden';
    STATE.showModal = false;
  }

  function playerInArea(player: PuzzlePlayerLike | null, _map?: unknown): boolean {
    void _map;
    if (!player) return false;
    const rect = STATE.rect;
    const px = player.x + (player.largura || player.displayWidth || 0) / 2;
    const py = player.y + (player.altura || player.displayHeight || 0) / 2;
    const insideX = px >= rect.x && px <= rect.x + rect.w;
    const insideY = py >= rect.y && py <= rect.y + rect.h;
    if (insideX && insideY) return true;

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    return Math.hypot(px - cx, py - cy) <= PROX_DIST;
  }

  function init(opts: CemeteryInitOptions = {}) {
    if (typeof opts.x === 'number') STATE.rect.x = opts.x;
    if (typeof opts.y === 'number') STATE.rect.y = opts.y;
    if (typeof opts.w === 'number') STATE.rect.w = opts.w;
    if (typeof opts.h === 'number') STATE.rect.h = opts.h;
    STATE.active = true;
    STATE.completed = !!opts.completed;
    createModal();
  }

  return {
    init,
    showModal,
    hideModal,
    isCompleted: () => STATE.completed,
    isModalOpen: () => STATE.showModal,
    forceComplete: () => {
      STATE.completed = true;
    },
    setRect: (r: Partial<typeof STATE.rect>) => {
      STATE.rect = Object.assign(STATE.rect, r);
    },
    playerInArea,
  };
})();
