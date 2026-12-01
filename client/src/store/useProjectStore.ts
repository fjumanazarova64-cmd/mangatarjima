import { create } from 'zustand';
import { MangaPage, MangaProject, TextBlock } from '../types/index.ts';
import { saveProjectToDb, getAllProjectsFromDb, deleteProjectFromDb } from '../services/storage.ts';

interface HistoryState {
  past: MangaProject[];
  future: MangaProject[];
}

interface ProjectState {
  projects: MangaProject[];
  currentProject: MangaProject | null;
  selectedPageIndex: number;
  selectedBlockId: string | null;
  history: HistoryState;

  // Actions
  loadProjects: () => Promise<void>;
  setCurrentProject: (project: MangaProject | null) => void;
  createProject: (title: string, chapter?: string) => Promise<MangaProject>;
  deleteProject: (id: string) => Promise<void>;
  
  setSelectedPageIndex: (index: number) => void;
  setSelectedBlockId: (id: string | null) => void;

  setPages: (pages: MangaPage[]) => void;
  updatePage: (pageId: string, partial: Partial<MangaPage>) => void;
  reorderPages: (startIndex: number, endIndex: number) => void;
  
  updateTextBlock: (pageId: string, blockId: string, partial: Partial<TextBlock>) => void;
  addTextBlock: (pageId: string, block: TextBlock) => void;
  removeTextBlock: (pageId: string, blockId: string) => void;

  undo: () => void;
  redo: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  projects: [],
  currentProject: null,
  selectedPageIndex: 0,
  selectedBlockId: null,
  history: { past: [], future: [] },

  loadProjects: async () => {
    try {
      const items = await getAllProjectsFromDb();
      set({ projects: items });
      if (items.length > 0 && !get().currentProject) {
        set({ currentProject: items[0] });
      }
    } catch (e) {
      console.warn('IndexedDB loyihalarni yuklash xatosi:', e);
    }
  },

  setCurrentProject: (currentProject) => {
    set({ currentProject, selectedPageIndex: 0, selectedBlockId: null });
  },

  createProject: async (title: string, chapter: string = '1-bob') => {
    const newProj: MangaProject = {
      id: `proj_${Date.now()}`,
      title,
      chapter,
      sourceLang: 'auto',
      targetLang: 'uz',
      style: 'casual',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      pages: [],
    };

    await saveProjectToDb(newProj);
    set((state) => ({
      projects: [newProj, ...state.projects],
      currentProject: newProj,
      selectedPageIndex: 0,
    }));
    return newProj;
  },

  deleteProject: async (id: string) => {
    await deleteProjectFromDb(id);
    set((state) => {
      const filtered = state.projects.filter((p) => p.id !== id);
      return {
        projects: filtered,
        currentProject: state.currentProject?.id === id ? (filtered[0] || null) : state.currentProject,
      };
    });
  },

  setSelectedPageIndex: (selectedPageIndex) => set({ selectedPageIndex, selectedBlockId: null }),
  setSelectedBlockId: (selectedBlockId) => set({ selectedBlockId }),

  setPages: (pages) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const updated: MangaProject = {
      ...currentProject,
      pages,
      updatedAt: new Date().toISOString(),
    };

    saveProjectToDb(updated);
    set({ currentProject: updated });
  },

  updatePage: (pageId, partial) => {
    const { currentProject, history } = get();
    if (!currentProject) return;

    const updatedPages = currentProject.pages.map((p) =>
      p.id === pageId ? { ...p, ...partial } : p
    );

    const updated: MangaProject = {
      ...currentProject,
      pages: updatedPages,
      updatedAt: new Date().toISOString(),
    };

    saveProjectToDb(updated);
    set({
      currentProject: updated,
      history: {
        past: [...history.past, currentProject],
        future: [],
      },
    });
  },

  reorderPages: (startIndex, endIndex) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const newPages = Array.from(currentProject.pages);
    const [moved] = newPages.splice(startIndex, 1);
    newPages.splice(endIndex, 0, moved);

    // Qayta sahifa raqamlash
    const reindexed = newPages.map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
    const updated: MangaProject = { ...currentProject, pages: reindexed };

    saveProjectToDb(updated);
    set({ currentProject: updated, selectedPageIndex: endIndex });
  },

  updateTextBlock: (pageId, blockId, partial) => {
    const { currentProject, history } = get();
    if (!currentProject) return;

    const updatedPages = currentProject.pages.map((page) => {
      if (page.id !== pageId) return page;
      return {
        ...page,
        blocks: page.blocks.map((b) => (b.id === blockId ? { ...b, ...partial } : b)),
      };
    });

    const updated: MangaProject = { ...currentProject, pages: updatedPages };
    saveProjectToDb(updated);
    set({
      currentProject: updated,
      history: {
        past: [...history.past.slice(-20), currentProject],
        future: [],
      },
    });
  },

  addTextBlock: (pageId, block) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const updatedPages = currentProject.pages.map((page) => {
      if (page.id !== pageId) return page;
      return { ...page, blocks: [...page.blocks, block] };
    });

    const updated: MangaProject = { ...currentProject, pages: updatedPages };
    saveProjectToDb(updated);
    set({ currentProject: updated, selectedBlockId: block.id });
  },

  removeTextBlock: (pageId, blockId) => {
    const { currentProject } = get();
    if (!currentProject) return;

    const updatedPages = currentProject.pages.map((page) => {
      if (page.id !== pageId) return page;
      return { ...page, blocks: page.blocks.filter((b) => b.id !== blockId) };
    });

    const updated: MangaProject = { ...currentProject, pages: updatedPages };
    saveProjectToDb(updated);
    set({
      currentProject: updated,
      selectedBlockId: get().selectedBlockId === blockId ? null : get().selectedBlockId,
    });
  },

  undo: () => {
    const { history, currentProject } = get();
    if (history.past.length === 0 || !currentProject) return;

    const previous = history.past[history.past.length - 1];
    const newPast = history.past.slice(0, history.past.length - 1);

    saveProjectToDb(previous);
    set({
      currentProject: previous,
      history: {
        past: newPast,
        future: [currentProject, ...history.future],
      },
    });
  },

  redo: () => {
    const { history, currentProject } = get();
    if (history.future.length === 0 || !currentProject) return;

    const next = history.future[0];
    const newFuture = history.future.slice(1);

    saveProjectToDb(next);
    set({
      currentProject: next,
      history: {
        past: [...history.past, currentProject],
        future: newFuture,
      },
    });
  },
}));
