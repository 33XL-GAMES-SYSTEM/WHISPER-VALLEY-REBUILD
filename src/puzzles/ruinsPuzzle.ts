import { getRuinsPedestalDataUrls } from '../procedural/puzzleSymbolsGenerator';

interface PuzzlePlayerLike {
  x: number;
  y: number;
  largura?: number;
  altura?: number;
  displayWidth?: number;
  displayHeight?: number;
}

interface RuinsInitOptions {
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  orientationVisible?: boolean;
}

interface GlobalInventoryLike {
  itens: Array<{ nome?: string } | string>;
}

interface RuinsModalDom {
  overlay: HTMLDivElement;
  imgs: HTMLImageElement[];
  inputFields: HTMLInputElement[];
  setMessage: (text: string, color: string) => void;
  enableInputs: (enabled: boolean) => void;
}

export const RuinsPuzzle = (function () {
  const state = {
    x: 0,
    y: 0,
    w: 200,
    h: 200,
    orientationVisible: true,
    completed: false,
    modalOpen: false,
    domElements: null as RuinsModalDom | null,
  };

  const expectedItems = ['calice', 'pedra', 'pena', 'flor'];

  function normalizeText(str: string | undefined | null): string {
    if (!str) return '';
    return str
      .toString()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function getGlobalInventario(): GlobalInventoryLike | null {
    if (typeof window !== 'undefined') {
      const inv = (window as unknown as { inventario?: GlobalInventoryLike }).inventario;
      if (inv && Array.isArray(inv.itens)) return inv;
    }
    return null;
  }

  function hasRequiredItems(): boolean {
    const invent = getGlobalInventario();
    if (!invent || !Array.isArray(invent.itens)) return false;
    const need = ['pedra', 'flor', 'calice', 'pena'];
    const invNormalized = invent.itens.map((i) =>
      normalizeText(typeof i === 'string' ? i : i.nome)
    );
    return need.every((n) => invNormalized.includes(normalizeText(n)));
  }

  function createModal(): RuinsModalDom {
    if (state.domElements) return state.domElements;

    const pedestalUrls = getRuinsPedestalDataUrls();

    const overlay = document.createElement('div');
    overlay.id = 'ruins-puzzle-modal';
    Object.assign(overlay.style, {
      position: 'fixed',
      inset: '0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '12px',
      backgroundColor: 'rgba(5, 9, 13, 0.78)',
      backdropFilter: 'blur(2px)',
      zIndex: '9999',
      visibility: 'hidden',
    });

    const box = document.createElement('div');
    Object.assign(box.style, {
      width: 'min(760px, 96vw)',
      maxHeight: '92dvh',
      overflowY: 'auto',
      background: 'linear-gradient(180deg, #161c22 0%, #0d1115 100%)',
      border: '2px solid #596c7d',
      boxShadow: '0 14px 38px rgba(0,0,0,0.82)',
      padding: '20px',
      borderRadius: '10px',
      color: '#edf2f7',
      fontFamily: 'monospace',
      textAlign: 'center',
    });

    const title = document.createElement('h2');
    title.innerText = 'Coloque os itens coletados em seus devidos lugares.';
    Object.assign(title.style, {
      margin: '0 0 14px 0',
      fontSize: '16px',
      color: '#e2ecf5',
    });

    const pedestaisWrap = document.createElement('div');
    Object.assign(pedestaisWrap.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))',
      gap: '12px',
      marginBottom: '14px',
      alignItems: 'start',
    });

    const imgs: HTMLImageElement[] = [];
    const inputFields: HTMLInputElement[] = [];

    for (let i = 0; i < 4; i++) {
      const col = document.createElement('div');
      Object.assign(col.style, {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        padding: '10px 8px',
        borderRadius: '8px',
        background: 'rgba(10, 15, 20, 0.65)',
        border: '1px solid rgba(115, 138, 158, 0.3)',
      });

      const img = document.createElement('img');
      img.src = pedestalUrls[i] || '';
      img.alt = `pedestal-${i}`;
      Object.assign(img.style, {
        width: '112px',
        height: '112px',
        objectFit: 'contain',
        imageRendering: 'pixelated',
        filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.7))',
        marginBottom: '8px',
      });

      const input = document.createElement('input');
      input.type = 'text';
      input.placeholder = 'escreva o item';
      Object.assign(input.style, {
        width: '100%',
        padding: '8px',
        fontSize: '13px',
        borderRadius: '5px',
        border: '1px solid #485866',
        textAlign: 'center',
        background: '#182028',
        color: '#f8fafc',
        fontFamily: 'monospace',
      });
      input.addEventListener('keydown', (e) => e.stopPropagation());
      input.addEventListener('keyup', (e) => e.stopPropagation());

      col.appendChild(img);
      col.appendChild(input);
      pedestaisWrap.appendChild(col);
      imgs.push(img);
      inputFields.push(input);
    }

    const mensagem = document.createElement('div');
    mensagem.id = 'ruinsPuzzleMensagem';
    Object.assign(mensagem.style, {
      minHeight: '22px',
      marginBottom: '12px',
      fontSize: '14px',
    });

    const buttonsRow = document.createElement('div');
    Object.assign(buttonsRow.style, {
      display: 'flex',
      justifyContent: 'center',
      gap: '12px',
      marginTop: '6px',
    });

    const verificarBtn = document.createElement('button');
    verificarBtn.innerText = 'Verificar';
    Object.assign(verificarBtn.style, {
      padding: '10px 18px',
      fontSize: '14px',
      cursor: 'pointer',
      borderRadius: '6px',
      border: '1px solid #67a8d6',
      background: 'linear-gradient(180deg, #2d7db5 0%, #1c537a 100%)',
      color: '#ffffff',
      fontWeight: 'bold',
      fontFamily: 'monospace',
    });

    const fecharBtn = document.createElement('button');
    fecharBtn.innerText = 'Fechar';
    Object.assign(fecharBtn.style, {
      padding: '10px 16px',
      fontSize: '14px',
      cursor: 'pointer',
      borderRadius: '6px',
      border: '1px solid #495663',
      background: '#252d36',
      color: '#e2e8f0',
      fontFamily: 'monospace',
    });

    const setMessage = (text: string, color: string) => {
      mensagem.innerText = text;
      mensagem.style.color = color;
    };

    const enableInputs = (enabled: boolean) => {
      inputFields.forEach((inp) => {
        inp.disabled = !enabled;
        inp.style.opacity = enabled ? '1' : '0.55';
        inp.style.pointerEvents = enabled ? 'auto' : 'none';
      });
      verificarBtn.disabled = !enabled;
      verificarBtn.style.opacity = enabled ? '1' : '0.55';
      verificarBtn.style.cursor = enabled ? 'pointer' : 'not-allowed';
    };

    verificarBtn.addEventListener('click', () => {
      if (!hasRequiredItems()) {
        setMessage('Você ainda não possui todos os itens.', '#fbbf24');
        return;
      }

      const answers = inputFields.map((i) => normalizeText(i.value));
      if (answers.some((a) => a === '')) {
        setMessage('Preencha todos os campos.', '#fbbf24');
        return;
      }

      const correctAll = answers.every((a, idx) => a === expectedItems[idx]);
      if (correctAll) {
        setMessage('O ritual foi iniciado.', '#4ade80');
        state.completed = true;
        setTimeout(hideModal, 2000);
      } else {
        setMessage('Errado!', '#f87171');
      }
    });

    fecharBtn.addEventListener('click', hideModal);

    buttonsRow.appendChild(verificarBtn);
    buttonsRow.appendChild(fecharBtn);

    box.appendChild(title);
    box.appendChild(pedestaisWrap);
    box.appendChild(mensagem);
    box.appendChild(buttonsRow);
    overlay.appendChild(box);
    document.body.appendChild(overlay);

    state.domElements = { overlay, imgs, inputFields, setMessage, enableInputs };
    return state.domElements;
  }

  function showModal() {
    if (state.completed) return;
    const dom = createModal();
    const freshUrls = getRuinsPedestalDataUrls();
    dom.imgs.forEach((img, idx) => {
      if (freshUrls[idx]) img.src = freshUrls[idx];
    });
    dom.overlay.style.visibility = 'visible';
    state.modalOpen = true;

    if (hasRequiredItems()) {
      dom.enableInputs(true);
      dom.setMessage('', '#ffffff');
    } else {
      dom.enableInputs(false);
      dom.setMessage('Pegue todos os itens espalhados pelo mapa', '#fbbf24');
    }
  }

  function hideModal() {
    if (!state.domElements) return;
    state.domElements.overlay.style.visibility = 'hidden';
    state.modalOpen = false;
  }

  return {
    init(opts: RuinsInitOptions = {}) {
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

    setOrientationVisible(v: boolean) {
      state.orientationVisible = !!v;
    },
  };
})();
