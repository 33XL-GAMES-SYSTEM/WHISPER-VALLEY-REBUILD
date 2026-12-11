import { getChurchSymbolDataUrls } from '../procedural/puzzleSymbolsGenerator';

interface PuzzlePlayerLike {
  x: number;
  y: number;
  largura?: number;
  altura?: number;
  displayWidth?: number;
  displayHeight?: number;
}

interface ChurchInitOptions {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  symbols?: string[];
  correctSequence?: number[];
  orientationVisible?: boolean;
}

export const ChurchPuzzle = (function () {
  const area = { x: 0, y: 0, w: 200, h: 200 };
  let symbols: string[] = [];
  let correctSequence = [0, 1, 2, 3];
  let selected: number[] = [];
  let completed = false;
  let modalOpen = false;
  let orientationVisible = true;
  let modalEl: HTMLDivElement | null = null;

  function resolveSymbols(): string[] {
    if (symbols.length >= 4 && symbols.every(Boolean)) {
      return symbols;
    }
    symbols = getChurchSymbolDataUrls();
    return symbols;
  }

  function init(opts: ChurchInitOptions = {}) {
    if (typeof opts.x === 'number') area.x = opts.x;
    if (typeof opts.y === 'number') area.y = opts.y;
    if (typeof opts.w === 'number') area.w = opts.w;
    if (typeof opts.h === 'number') area.h = opts.h;
    if (Array.isArray(opts.symbols) && opts.symbols.length >= 4) {
      symbols = opts.symbols.slice(0, 4);
    } else {
      symbols = getChurchSymbolDataUrls();
    }
    if (Array.isArray(opts.correctSequence) && opts.correctSequence.length === 4) {
      correctSequence = opts.correctSequence.slice();
    }
    if (typeof opts.orientationVisible === 'boolean') {
      orientationVisible = opts.orientationVisible;
    }
    completed = false;
    modalOpen = false;
    selected = [];
    ensureModalExists();
    syncSymbolImages();
  }

  function syncSymbolImages() {
    if (!modalEl) return;
    const current = resolveSymbols();
    const imgs = modalEl.querySelectorAll<HTMLImageElement>('.church-symbol-btn img');
    imgs.forEach((img, i) => {
      if (current[i]) img.src = current[i];
    });
  }

  function playerInArea(player: PuzzlePlayerLike | null, _mapa?: unknown): boolean {
    void _mapa;
    if (!player) return false;

    const w = player.largura || player.displayWidth || 0;
    const h = player.altura || player.displayHeight || 0;
    const playerLeft = player.x;
    const playerRight = player.x + w;
    const playerTop = player.y;
    const playerBottom = player.y + h;

    const colide =
      playerRight >= area.x &&
      playerLeft <= area.x + area.w &&
      playerBottom >= area.y &&
      playerTop <= area.y + area.h;

    return colide && !completed;
  }

  function ensureModalExists() {
    if (modalEl) return;
    const current = resolveSymbols();

    modalEl = document.createElement('div');
    modalEl.id = 'church-puzzle-modal';
    Object.assign(modalEl.style, {
      position: 'fixed',
      inset: '0',
      display: 'none',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '12px',
      zIndex: '9999',
    });

    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'absolute',
      inset: '0',
      background: 'rgba(4, 6, 12, 0.78)',
      backdropFilter: 'blur(2px)',
    });
    modalEl.appendChild(overlay);

    const card = document.createElement('div');
    Object.assign(card.style, {
      position: 'relative',
      width: 'min(580px, 95vw)',
      padding: '22px',
      borderRadius: '12px',
      background: 'linear-gradient(180deg, #17141f 0%, #0e0c14 100%)',
      border: '2px solid #8a6427',
      boxShadow: '0 14px 38px rgba(0,0,0,0.8), inset 0 0 24px rgba(235,177,52,0.08)',
      color: '#f5efe0',
      fontFamily: 'monospace',
      zIndex: '10000',
    });
    modalEl.appendChild(card);

    const header = document.createElement('div');
    header.style.marginBottom = '16px';
    header.style.textAlign = 'center';
    header.innerHTML = `
      <div style="font-size:12px;color:#c9b280;letter-spacing:0.04em;">
        Coloque os símbolos na ordem certa de acordo com a frase:
      </div>
      <div style="font-size:15px;margin-top:6px;color:#fff6dc;font-weight:bold;line-height:1.4;">
        “Do quebrado, a chama ascende e o desvendar aguarda a aurora.”
      </div>
    `;
    card.appendChild(header);

    const symbolsRow = document.createElement('div');
    Object.assign(symbolsRow.style, {
      display: 'flex',
      justifyContent: 'center',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      gap: '16px',
      marginBottom: '16px',
    });
    card.appendChild(symbolsRow);

    for (let i = 0; i < 4; i++) {
      const btnWrap = document.createElement('div');
      Object.assign(btnWrap.style, {
        width: '106px',
        textAlign: 'center',
      });

      const btn = document.createElement('button');
      btn.className = 'church-symbol-btn';
      btn.dataset.index = String(i);
      Object.assign(btn.style, {
        width: '102px',
        height: '102px',
        borderRadius: '50%',
        border: '2px solid #966f2b',
        background: 'radial-gradient(circle at 35% 28%, #262133 0%, #110e1a 78%)',
        boxShadow: 'inset 0 0 14px rgba(0,0,0,0.75), 0 4px 12px rgba(0,0,0,0.55)',
        overflow: 'hidden',
        cursor: 'pointer',
        position: 'relative',
        padding: '0',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease',
      });

      const img = document.createElement('img');
      Object.assign(img.style, {
        width: '76%',
        height: '76%',
        objectFit: 'contain',
        imageRendering: 'pixelated',
        pointerEvents: 'none',
        filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.85))',
        transition: 'transform 140ms ease, opacity 140ms ease',
      });
      img.src = current[i] || '';
      img.alt = `símbolo ${i + 1}`;

      btn.appendChild(img);

      const idxLabel = document.createElement('div');
      Object.assign(idxLabel.style, {
        marginTop: '8px',
        minHeight: '18px',
        fontSize: '13px',
        fontWeight: 'bold',
        color: '#ffdc6b',
      });
      idxLabel.innerText = '';
      btnWrap.appendChild(btn);
      btnWrap.appendChild(idxLabel);
      symbolsRow.appendChild(btnWrap);

      btn.addEventListener('click', () => {
        if (!modalOpen || completed) return;
        const index = parseInt(btn.dataset.index || '0', 10);
        handleSymbolClick(btn, index, idxLabel);
      });
    }

    const status = document.createElement('div');
    status.id = 'church-puzzle-status';
    Object.assign(status.style, {
      minHeight: '24px',
      marginBottom: '14px',
      fontSize: '14px',
      textAlign: 'center',
      transition: 'color 0.25s ease',
    });
    card.appendChild(status);

    const actions = document.createElement('div');
    Object.assign(actions.style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '12px',
    });

    const verificarBtn = document.createElement('button');
    verificarBtn.id = 'church-puzzle-verificar';
    verificarBtn.innerText = 'Verificar';
    Object.assign(verificarBtn.style, {
      padding: '10px 18px',
      borderRadius: '8px',
      border: '1px solid #d4a438',
      cursor: 'pointer',
      background: 'linear-gradient(180deg, #d9a432 0%, #9c6b17 100%)',
      color: '#120d05',
      fontWeight: 'bold',
      fontFamily: 'monospace',
    });
    verificarBtn.addEventListener('click', () => {
      if (!modalOpen) return;
      handleVerificar(status);
    });

    const fecharBtn = document.createElement('button');
    fecharBtn.id = 'church-puzzle-fechar';
    fecharBtn.innerText = 'Fechar';
    Object.assign(fecharBtn.style, {
      padding: '10px 16px',
      borderRadius: '8px',
      border: '1px solid #4b4757',
      cursor: 'pointer',
      background: '#24212e',
      color: '#e5e7eb',
      fontFamily: 'monospace',
    });
    fecharBtn.addEventListener('click', () => {
      closeModal();
    });

    actions.appendChild(verificarBtn);
    actions.appendChild(fecharBtn);
    card.appendChild(actions);

    document.body.appendChild(modalEl);
  }

  function refreshButtonVisuals() {
    if (!modalEl) return;
    const allBtns = modalEl.querySelectorAll<HTMLButtonElement>('.church-symbol-btn');
    allBtns.forEach((b) => {
      const i = parseInt(b.dataset.index || '0', 10);
      const pos = selected.indexOf(i);
      const img = b.querySelector('img');
      const wrapLabel = b.parentElement?.querySelector('div');
      if (pos >= 0) {
        b.style.borderColor = '#ffdc6b';
        b.style.boxShadow = '0 0 16px rgba(255, 220, 107, 0.48), inset 0 0 14px rgba(255, 210, 90, 0.22)';
        b.style.transform = 'scale(0.95)';
        if (img) img.style.opacity = '0.96';
        if (wrapLabel) wrapLabel.innerText = `#${pos + 1}`;
      } else {
        b.style.borderColor = '#966f2b';
        b.style.boxShadow = 'inset 0 0 14px rgba(0,0,0,0.75), 0 4px 12px rgba(0,0,0,0.55)';
        b.style.transform = 'scale(1)';
        if (img) img.style.opacity = '1';
        if (wrapLabel) wrapLabel.innerText = '';
      }
    });
  }

  function handleSymbolClick(_btn: HTMLButtonElement, index: number, _idxLabel: HTMLDivElement) {
    void _btn;
    void _idxLabel;
    const status = document.getElementById('church-puzzle-status');

    if (selected.includes(index)) {
      selected = selected.filter((i) => i !== index);
      refreshButtonVisuals();
      if (status) status.innerText = '';
      return;
    }

    if (selected.length >= 4) return;
    selected.push(index);
    refreshButtonVisuals();

    if (selected.length === 4 && status) {
      status.style.color = '#f5efe0';
      status.innerText = 'Todos os símbolos selecionados. Clique em Verificar.';
    } else if (status) {
      status.innerText = '';
    }
  }

  function handleVerificar(statusEl: HTMLDivElement | null) {
    if (selected.length !== 4) {
      if (statusEl) {
        statusEl.style.color = '#f87171';
        statusEl.innerText = 'Selecione os 4 símbolos antes de verificar.';
        setTimeout(() => {
          if (statusEl) statusEl.innerText = '';
        }, 1400);
      }
      return;
    }

    const ok = selected.every((val, idx) => val === correctSequence[idx]);
    if (ok) {
      if (statusEl) {
        statusEl.style.color = '#4ade80';
        statusEl.innerText = 'O segredo por trás do enigma foi revelado.';
      }
      completed = true;
      modalOpen = false;
      setTimeout(() => {
        closeModal();
      }, 2000);
      const ev = new CustomEvent('churchPuzzleSolved', { detail: { area, correctSequence } });
      window.dispatchEvent(ev);
    } else {
      if (statusEl) {
        statusEl.style.color = '#f87171';
        statusEl.innerText = 'Errado — tente outra ordem.';
      }
      setTimeout(() => {
        selected = [];
        refreshButtonVisuals();
        if (statusEl) statusEl.innerText = '';
      }, 900);
    }
  }

  function closeModal() {
    if (!modalEl) return;
    modalOpen = false;
    modalEl.style.display = 'none';
    if (!completed) {
      selected = [];
      refreshButtonVisuals();
    } else {
      disableAllButtons();
    }
  }

  function showModal() {
    if (!modalEl) ensureModalExists();
    if (completed) {
      const prev = document.getElementById('church-puzzle-status');
      if (prev) prev.innerText = 'Já resolvido.';
      setTimeout(() => {
        if (prev) prev.innerText = '';
      }, 900);
      return;
    }
    modalOpen = true;
    selected = [];
    syncSymbolImages();
    refreshButtonVisuals();
    if (modalEl) modalEl.style.display = 'flex';
  }

  function disableAllButtons() {
    if (!modalEl) return;
    const btns = modalEl.querySelectorAll<HTMLButtonElement>('.church-symbol-btn');
    btns.forEach((b) => {
      b.disabled = true;
    });
    const verificarBtn = document.getElementById('church-puzzle-verificar') as HTMLButtonElement | null;
    if (verificarBtn) verificarBtn.disabled = true;
  }

  function setArea(x: number, y: number, w: number, h: number) {
    area.x = x;
    area.y = y;
    area.w = w;
    area.h = h;
  }

  function setSymbols(symArray: string[], correctSeq?: number[]) {
    if (Array.isArray(symArray) && symArray.length >= 4) {
      symbols = symArray.slice(0, 4);
      syncSymbolImages();
    }
    if (Array.isArray(correctSeq) && correctSeq.length === 4) {
      correctSequence = correctSeq.slice();
    }
  }

  return {
    init,
    playerInArea,
    showModal,
    setArea,
    setSymbols,
    forceComplete: () => {
      completed = true;
    },
    get completed() {
      return completed;
    },
    get area() {
      return area;
    },
    get orientationVisible() {
      return orientationVisible;
    },
    isCompleted: () => completed,
    isModalOpen: () => modalOpen,
  };
})();
