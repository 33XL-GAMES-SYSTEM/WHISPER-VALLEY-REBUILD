import Phaser from 'phaser';
import DOMUIComponent from './DOMUIComponent';
import UISoundManager from '../systems/UISoundManager';
import { getProceduralItemDataUrl } from '../procedural/itemSprites';

export interface InventoryLocation {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly x?: number;
  readonly y?: number;
  readonly comingSoon?: boolean;
}

const LOCATIONS: readonly InventoryLocation[] = [
  { id: 'village', name: 'Vila de Whisper Valley', description: 'Praça e centro da vila.', x: 5800, y: 2750 },
  { id: 'temple', name: 'Templo de Abraxas', description: 'O antigo templo ao norte.', x: 5579, y: 530 },
  { id: 'cemetery', name: 'Cemitério', description: 'As lápides no limite da floresta.', x: 3430, y: 420 },
  { id: 'lake', name: 'Lago Negro', description: 'O píer e as águas escuras ao sul.', x: 5575, y: 5450 },
  { id: 'ruins', name: 'Ruínas Antigas', description: 'O altar e as colunas a leste.', x: 10540, y: 3700 },
  { id: 'ethan-home', name: 'Casa de Ethan', description: 'Um lugar para voltar depois de um longo dia.', comingSoon: true },
  { id: 'office', name: 'Escritório de Ethan', description: 'O trabalho de Ethan será explorável em breve.', comingSoon: true },
];

export default class InventoryUI extends DOMUIComponent {
  private readonly onClose: () => void;
  private readonly onSelectLocation: (location: InventoryLocation | null) => void;
  private items: { nome: string; texture: string }[] = [];
  private searchTerm = '';
  private selectedLocationId: string | null = null;

  constructor(
    scene: Phaser.Scene,
    uiScene: Phaser.Scene,
    callbacks: {
      onClose: () => void;
      onSelectLocation: (location: InventoryLocation | null) => void;
    }
  ) {
    super(scene, uiScene, 'inventory-menu-overlay');
    this.onClose = callbacks.onClose;
    this.onSelectLocation = callbacks.onSelectLocation;
    this.createUI();
  }

  private createUI(): void {
    this.container.className =
      'absolute inset-0 flex items-center justify-center bg-[#020704]/80 z-50 overflow-hidden hidden pointer-events-auto p-3 sm:p-6';

    this.container.innerHTML = `
      <section class="relative flex flex-col w-full max-w-3xl h-[82dvh] max-h-[680px] overflow-hidden rounded-xl border-2 border-[#426b49] bg-[#08130d] text-emerald-50 shadow-[0_0_0_1px_rgba(171,139,75,.55),0_24px_80px_rgba(0,0,0,.85),0_0_36px_rgba(26,96,51,.2)]">
        <div class="pointer-events-none absolute inset-0 opacity-30 bg-[radial-gradient(ellipse_at_top,_rgba(63,112,68,.28),_transparent_58%)]"></div>
        <header class="relative flex items-center justify-between gap-3 border-b border-[#35513b] px-4 py-3 sm:px-6 sm:py-4">
          <div class="min-w-0">
            <p class="font-mono text-[9px] sm:text-[10px] tracking-[.28em] text-[#b59b62]">DIÁRIO DE VIAGEM</p>
            <h2 class="mt-1 truncate font-pixel text-xs sm:text-base font-bold tracking-wide text-[#f0e6ca]">MOCHILA DE ETHAN</h2>
          </div>
          <button id="inv-close" aria-label="Fechar inventário" class="min-w-[44px] min-h-[44px] rounded-lg border border-[#6d493f] bg-[#241411] font-pixel text-sm text-[#e8b49d] transition hover:border-[#b8755e] hover:bg-[#3a1d17]">✕</button>
        </header>

        <nav class="relative flex gap-2 border-b border-[#263d2d] bg-black/20 px-4 pt-3 sm:px-6" role="tablist" aria-label="Seções da mochila">
          <button id="inv-tab-items" role="tab" aria-selected="true" class="inv-tab min-h-[42px] rounded-t-lg border border-b-0 border-[#527a4d] bg-[#14281a] px-4 font-pixel text-[9px] sm:text-[10px] tracking-wider text-[#dbedcf]">ITENS <span id="inv-item-count" class="ml-1 text-[#b9a06c]">0</span></button>
          <button id="inv-tab-locations" role="tab" aria-selected="false" class="inv-tab min-h-[42px] rounded-t-lg border border-transparent border-b-0 px-4 font-pixel text-[9px] sm:text-[10px] tracking-wider text-[#99aa9a] transition hover:text-[#d8e8d4]">LOCAIS</button>
        </nav>

        <section id="inv-items-panel" role="tabpanel" class="relative flex min-h-0 flex-1 flex-col px-4 py-4 sm:px-6 sm:py-5">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p class="font-mono text-xs text-[#a9b8a8]">Objetos que Ethan encontrou pelo vale.</p>
            <label class="flex min-h-[40px] w-full max-w-[260px] items-center gap-2 rounded-lg border border-[#314b37] bg-[#050b07]/80 px-3 focus-within:border-[#7ea56b]">
              <span aria-hidden="true" class="text-[#a58d5b]">⌕</span>
              <input id="inv-search" type="search" autocomplete="off" placeholder="Buscar item..." class="w-full bg-transparent font-mono text-xs text-[#e1eadf] outline-none placeholder:text-[#718273]" />
            </label>
          </div>
          <div id="inv-grid" class="custom-scrollbar grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
          </div>
          <div id="inv-empty" class="pointer-events-none absolute inset-x-4 top-1/2 hidden -translate-y-1/2 text-center">
            <div class="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-[#516c4b] bg-[#13251a] text-3xl text-[#ad9a63]">◇</div>
            <p class="font-pixel text-[10px] leading-6 text-[#d7dfd3]">A mochila está vazia.</p>
          </div>
          <p id="inv-no-results" class="hidden py-8 text-center font-mono text-xs text-[#9aaa9b]">Nenhum item encontrado.</p>
        </section>

        <section id="inv-locations-panel" role="tabpanel" class="relative hidden min-h-0 flex flex-1 flex-col px-4 py-4 sm:px-6 sm:py-5">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="font-pixel text-[9px] tracking-wider text-[#e0d2ac]">DESTINOS DO VALE</p>
              <p class="mt-2 max-w-xl font-mono text-[11px] leading-relaxed text-[#a9b8a8]">Marque um local conhecido para destacá-lo no mapa. Novos lugares serão adicionados conforme o mundo crescer.</p>
            </div>
            <button id="inv-clear-destination" class="hidden min-h-[40px] rounded-lg border border-[#4b5945] bg-[#101b13] px-3 font-mono text-[10px] text-[#c8d4c2] transition hover:border-[#9c8050] hover:text-[#f2dfaf]">REMOVER MARCAÇÃO</button>
          </div>
          <div id="inv-locations-grid" class="custom-scrollbar grid min-h-0 flex-1 content-start gap-2 overflow-y-auto pr-1 sm:grid-cols-2"></div>
          <p class="mt-3 border-t border-[#263d2d] pt-3 font-mono text-[10px] leading-relaxed text-[#7f9181]">Casa de Ethan e escritório aparecem aqui como locais planejados; serão ativados quando forem construídos no jogo.</p>
        </section>
      </section>
    `;

    const style = document.createElement('style');
    style.textContent = `
      .custom-scrollbar::-webkit-scrollbar { width: 7px; }
      .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0,0,0,.24); border-radius: 8px; }
      .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(86,125,79,.62); border: 1px solid rgba(9,20,12,.8); border-radius: 8px; }
      .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(137,169,106,.82); }
    `;
    this.container.appendChild(style);
    this.setupEventListeners();
    this.renderItems();
    this.renderLocations();
  }

  private setupEventListeners(): void {
    this.container.querySelector('#inv-close')?.addEventListener('click', () => {
      UISoundManager.playClose();
      this.hide(() => this.onClose());
    });

    this.container.querySelector('#inv-tab-items')?.addEventListener('click', () => this.setTab('items'));
    this.container.querySelector('#inv-tab-locations')?.addEventListener('click', () => this.setTab('locations'));
    this.container.querySelector('#inv-search')?.addEventListener('input', (event) => {
      this.searchTerm = (event.currentTarget as HTMLInputElement).value.trim().toLocaleLowerCase('pt-BR');
      this.renderItems();
    });
    this.container.querySelector('#inv-clear-destination')?.addEventListener('click', () => {
      this.selectedLocationId = null;
      this.onSelectLocation(null);
      UISoundManager.playClose();
      this.renderLocations();
    });
    this.container.querySelector('#inv-locations-grid')?.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-location-id]');
      if (!button || button.disabled) return;
      const location = LOCATIONS.find((entry) => entry.id === button.dataset.locationId);
      if (!location || location.comingSoon) return;

      this.selectedLocationId = this.selectedLocationId === location.id ? null : location.id;
      this.onSelectLocation(this.selectedLocationId ? location : null);
      UISoundManager.playConfirm();
      this.renderLocations();
    });
  }

  private setTab(tab: 'items' | 'locations'): void {
    const itemsTab = this.container.querySelector<HTMLButtonElement>('#inv-tab-items');
    const locationsTab = this.container.querySelector<HTMLButtonElement>('#inv-tab-locations');
    const itemsPanel = this.container.querySelector<HTMLElement>('#inv-items-panel');
    const locationsPanel = this.container.querySelector<HTMLElement>('#inv-locations-panel');
    itemsTab?.setAttribute('aria-selected', String(tab === 'items'));
    locationsTab?.setAttribute('aria-selected', String(tab === 'locations'));
    itemsTab?.classList.toggle('bg-[#14281a]', tab === 'items');
    itemsTab?.classList.toggle('border-[#527a4d]', tab === 'items');
    itemsTab?.classList.toggle('text-[#dbedcf]', tab === 'items');
    locationsTab?.classList.toggle('bg-[#14281a]', tab === 'locations');
    locationsTab?.classList.toggle('border-[#527a4d]', tab === 'locations');
    locationsTab?.classList.toggle('text-[#dbedcf]', tab === 'locations');
    itemsPanel?.classList.toggle('hidden', tab !== 'items');
    locationsPanel?.classList.toggle('hidden', tab !== 'locations');
    if (tab === 'locations') this.renderLocations();
  }

  private itemImagePath(texture: string): string {
    const proceduralUrl = getProceduralItemDataUrl(texture);
    if (proceduralUrl) return proceduralUrl;
    if (texture === 'chave' || texture === 'lanterna' || texture === 'caderno') {
      return `/assets/images/items/Objetos/${texture}.png`;
    }
    return `/assets/images/items/Objetos/${encodeURIComponent(texture)}.png`;
  }

  private renderItems(): void {
    const grid = this.container.querySelector<HTMLElement>('#inv-grid');
    const empty = this.container.querySelector<HTMLElement>('#inv-empty');
    const noResults = this.container.querySelector<HTMLElement>('#inv-no-results');
    const itemCount = this.container.querySelector<HTMLElement>('#inv-item-count');
    if (!grid || !empty || !noResults) return;

    const filteredItems = this.items.filter((item) =>
      item.nome.toLocaleLowerCase('pt-BR').includes(this.searchTerm)
    );
    grid.replaceChildren();
    if (itemCount) itemCount.textContent = String(this.items.length);
    empty.classList.toggle('hidden', this.items.length > 0);
    grid.classList.toggle('hidden', this.items.length === 0 || filteredItems.length === 0);
    noResults.classList.toggle('hidden', this.items.length === 0 || filteredItems.length > 0);

    for (const item of filteredItems) {
      const card = document.createElement('article');
      card.className = 'group flex min-h-[132px] flex-col items-center justify-center rounded-xl border border-[#304b36] bg-[#050b07]/75 p-3 text-center shadow-[inset_0_1px_rgba(190,215,175,.04)] transition hover:-translate-y-0.5 hover:border-[#88a86d] hover:bg-[#14251a]';

      const iconFrame = document.createElement('div');
      iconFrame.className = 'mb-2 flex h-16 w-16 items-center justify-center rounded-xl border border-[#394f39] bg-[#101c13] shadow-[inset_0_0_18px_rgba(0,0,0,.45)]';
      const image = document.createElement('img');
      image.src = this.itemImagePath(item.texture);
      image.alt = item.nome;
      image.loading = 'lazy';
      image.className = 'h-12 w-12 object-contain drop-shadow-md transition-transform group-hover:scale-110';
      image.style.imageRendering = 'pixelated';
      iconFrame.appendChild(image);

      const name = document.createElement('span');
      name.className = 'font-pixel text-[9px] leading-relaxed text-[#d7e3d2] group-hover:text-[#b8d89e]';
      name.textContent = item.nome;
      card.append(iconFrame, name);
      grid.appendChild(card);
    }
  }

  private renderLocations(): void {
    const grid = this.container.querySelector<HTMLElement>('#inv-locations-grid');
    const clearButton = this.container.querySelector<HTMLButtonElement>('#inv-clear-destination');
    if (!grid) return;
    grid.replaceChildren();
    clearButton?.classList.toggle('hidden', this.selectedLocationId === null);

    for (const entry of LOCATIONS) {
      const isFuture = Boolean(entry.comingSoon);
      const isSelected = entry.id === this.selectedLocationId;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.locationId = entry.id;
      button.disabled = isFuture;
      button.className = [
        'flex min-h-[74px] items-center gap-3 rounded-xl border px-3 py-3 text-left transition',
        isSelected
          ? 'border-[#bd9c59] bg-[#292515] shadow-[0_0_18px_rgba(185,151,76,.12)]'
          : isFuture
            ? 'cursor-not-allowed border-[#28362b] bg-[#080f0a]/70 opacity-60'
            : 'border-[#304b36] bg-[#050b07]/75 hover:border-[#7f9d66] hover:bg-[#14251a]',
      ].join(' ');

      const icon = document.createElement('span');
      icon.className = `flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${isSelected ? 'border-[#b59b62] bg-[#3b3118] text-[#e8d28f]' : 'border-[#435b43] bg-[#142219] text-[#a8c79b]'}`;
      icon.textContent = isFuture ? '…' : '⌖';

      const textWrap = document.createElement('span');
      textWrap.className = 'min-w-0 flex-1';
      const name = document.createElement('span');
      name.className = 'block font-pixel text-[9px] leading-relaxed text-[#e0e9d9]';
      name.textContent = entry.name;
      const description = document.createElement('span');
      description.className = 'mt-1 block font-mono text-[10px] leading-relaxed text-[#98a897]';
      description.textContent = entry.description;
      textWrap.append(name, description);

      const status = document.createElement('span');
      status.className = 'shrink-0 font-mono text-[9px] tracking-wide';
      status.textContent = isFuture ? 'EM BREVE' : isSelected ? 'MARCADO' : 'MARCAR';
      status.classList.add(isFuture ? 'text-[#778174]' : isSelected ? 'text-[#e0c57d]' : 'text-[#9fc38f]');
      button.append(icon, textWrap, status);
      grid.appendChild(button);
    }
  }

  public updateItems(items: { nome: string; texture: string }[]): void {
    this.items = [...items];
    this.renderItems();
  }

  public setSelectedLocation(location: InventoryLocation | null): void {
    this.selectedLocationId = location?.id ?? null;
    this.renderLocations();
  }
}
