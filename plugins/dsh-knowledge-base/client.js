/**
 * Client half of @local/dsh-knowledge-base.
 *
 * Registers a full main panel (key "knowledge-base") plus a sidebar
 * panel-list entry. The panel is a visual manager for the local folder-based
 * knowledge base served by the Host half: folder tree (categories), file
 * list, Markdown note editing with preview, upload (picker or drag & drop),
 * local-file import, rename/move/delete, and full-text search. All file
 * operations go through the plugin's own RPC route.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-knowledge-base',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'dsh-knowledge-base';
    const RPC_ROUTE = '/plugins/dsh-knowledge-base/rpc';
    const RAW_ROUTE = '/plugins/dsh-knowledge-base/raw';
    const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp']);
    const TEXT_EXTS = new Set(['.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.csv', '.tsv', '.log', '.xml', '.js', '.ts', '.py', '.sh', '.css', '.html', '.htm', '.sql', '.ini', '.toml', '.env']);

    const zh = {
      sidebarEntry: '知识库',
      title: '知识库',
      allFiles: '全部文件',
      newNote: '新建笔记',
      newFolder: '新建文件夹',
      upload: '上传文件',
      importLocal: '导入本地文件',
      refresh: '刷新',
      searchPlaceholder: '搜索名称和内容…',
      search: '搜索',
      clearSearch: '清除',
      emptyFolder: '这个文件夹还是空的',
      emptyKb: '知识库还是空的，从新建一篇笔记开始吧',
      loading: '加载中…',
      loadFailed: '加载失败',
      retry: '重试',
      save: '保存',
      saved: '已保存',
      edit: '编辑',
      preview: '预览',
      close: '关闭',
      download: '下载',
      rename: '重命名 / 移动',
      remove: '删除',
      confirmRemoveFile: '确定删除这个文件吗？此操作不可撤销。',
      confirmRemoveDir: '确定删除这个文件夹及其全部内容吗？此操作不可撤销。',
      newNoteTitle: '给新笔记起个名字吧 ✏️',
      newFolderTitle: '新文件夹叫什么好呢 📁',
      renameTitle: '输入新路径（带上文件夹名就是移动哦）',
      importTitle: '要导入的本地文件完整路径 📥',
      removeTitle: '要删除吗？',
      dlgOk: '好哒',
      dlgCancel: '再想想',
      untitled: '未命名笔记.md',
      nameMatch: '（文件名匹配）',
      searchResults: '搜索结果',
      noResults: '没有找到匹配内容',
      capped: '结果过多，仅显示前 50 条',
      dropHint: '松开以上传到当前文件夹',
      rootLabel: '存储位置',
      stats: (files, dirs, bytes) => `${files} 个文件 · ${dirs} 个文件夹 · ${bytes}`,
      unsavedConfirm: '当前笔记有未保存的修改，确定放弃吗？',
      unsavedMark: '● 未保存',
      confirmOverwrite: '同名文件已存在，要清空并覆盖它吗？',
      uploadedOk: (n) => `已上传 ${n} 个文件`,
      uploadedMixed: (ok, failed) => `上传完成：成功 ${ok} 个，失败 ${failed} 个`,
      errorPrefix: '出错了',
      openExternal: '用系统应用打开',
      truncatedNote: '文件过大，仅显示前 512 KB',
      saplingHint: '点我浇水 🌱 收获这次对话产生的文件',
      saplingBusy: '浇水，长高中…',
      harvestOk: (n) => `🌿 已收到知识库 · ${n} 个文件 · 点我收回`,
      harvestEmpty: '这次没有新文件 · 点我收回',
      harvestFail: '收获失败 · 点我收回',
    };

    const en = {
      sidebarEntry: 'Knowledge base',
      title: 'Knowledge base',
      allFiles: 'All files',
      newNote: 'New note',
      newFolder: 'New folder',
      upload: 'Upload',
      importLocal: 'Import local file',
      refresh: 'Refresh',
      searchPlaceholder: 'Search names and content…',
      search: 'Search',
      clearSearch: 'Clear',
      emptyFolder: 'This folder is empty',
      emptyKb: 'Your knowledge base is empty — start with a new note',
      loading: 'Loading…',
      loadFailed: 'Failed to load',
      retry: 'Retry',
      save: 'Save',
      saved: 'Saved',
      edit: 'Edit',
      preview: 'Preview',
      close: 'Close',
      download: 'Download',
      rename: 'Rename / move',
      remove: 'Delete',
      confirmRemoveFile: 'Delete this file? This cannot be undone.',
      confirmRemoveDir: 'Delete this folder and everything inside it? This cannot be undone.',
      newNoteTitle: 'Name your new note ✏️',
      newFolderTitle: 'Name your new folder 📁',
      renameTitle: 'New path (include folders to move it)',
      importTitle: 'Absolute path of the local file to import 📥',
      removeTitle: 'Delete it?',
      dlgOk: 'OK',
      dlgCancel: 'Cancel',
      untitled: 'untitled.md',
      nameMatch: '(file name match)',
      searchResults: 'Search results',
      noResults: 'Nothing found',
      capped: 'Too many results — showing the first 50',
      dropHint: 'Drop to upload into the current folder',
      rootLabel: 'Storage',
      stats: (files, dirs, bytes) => `${files} files · ${dirs} folders · ${bytes}`,
      unsavedConfirm: 'Discard unsaved changes?',
      unsavedMark: '● Unsaved',
      confirmOverwrite: 'A file with this name already exists. Overwrite it?',
      uploadedOk: (n) => `Uploaded ${n} file(s)`,
      uploadedMixed: (ok, failed) => `Upload finished: ${ok} succeeded, ${failed} failed`,
      errorPrefix: 'Something went wrong',
      openExternal: 'Open in system app',
      truncatedNote: 'Large file — showing the first 512 KB only',
      saplingHint: 'Water me 🌱 to harvest this conversation\'s files',
      saplingBusy: 'Watering and growing…',
      harvestOk: (n) => `🌿 In the knowledge base · ${n} file(s) · click to shrink`,
      harvestEmpty: 'No new files this time · click to shrink',
      harvestFail: 'Harvest failed · click to shrink',
    };

    /* ------------------------------ utilities ------------------------------ */

    async function callRpc(endpoint, payload) {
      try {
        const response = await fetch(RPC_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ endpoint, payload }),
          cache: 'no-store',
        });
        const envelope = await response.json();
        if (envelope === null || typeof envelope !== 'object' || typeof envelope.ok !== 'boolean') {
          return { ok: false, error: { code: 'internal', message: `knowledge-base rpc returned ${response.status}` } };
        }
        return envelope;
      } catch (error) {
        return { ok: false, error: { code: 'internal', message: error instanceof Error ? error.message : String(error) } };
      }
    }

    function formatBytes(bytes) {
      if (!Number.isFinite(bytes)) return '';
      if (bytes < 1024) return `${bytes} B`;
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    }

    function extOf(path) {
      const name = path.split('/').pop() ?? '';
      const dot = name.lastIndexOf('.');
      return dot > 0 ? name.slice(dot).toLowerCase() : '';
    }

    function parentOf(path) {
      const i = path.lastIndexOf('/');
      return i < 0 ? '' : path.slice(0, i);
    }

    function nameOf(path) {
      return path.split('/').pop() ?? path;
    }

    function rawUrl(path, download) {
      return `${RAW_ROUTE}?path=${encodeURIComponent(path)}${download ? '&download=1' : ''}`;
    }

    function escapeHtml(text) {
      return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    /** Minimal, safe Markdown renderer (escaped first, then structured). */
    function renderMarkdown(source) {
      const blocks = [];
      const lines = source.split('\n');
      let paragraph = [];
      let list = null;
      let inFence = false;
      let fence = [];

      const inline = (text) => escapeHtml(text)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');

      const flushParagraph = () => {
        if (paragraph.length > 0) {
          blocks.push(`<p>${paragraph.map(inline).join('<br/>')}</p>`);
          paragraph = [];
        }
      };
      const flushList = () => {
        if (list !== null) {
          blocks.push(`<${list.tag}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.tag}>`);
          list = null;
        }
      };

      for (const line of lines) {
        if (inFence) {
          if (/^\s*```/.test(line)) {
            blocks.push(`<pre><code>${escapeHtml(fence.join('\n'))}</code></pre>`);
            fence = [];
            inFence = false;
          } else {
            fence.push(line);
          }
          continue;
        }
        if (/^\s*```/.test(line)) { flushParagraph(); flushList(); inFence = true; fence = []; continue; }
        const heading = line.match(/^(#{1,6})\s+(.*)$/);
        if (heading) {
          flushParagraph(); flushList();
          const level = heading[1].length;
          blocks.push(`<h${level}>${inline(heading[2])}</h${level}>`);
          continue;
        }
        if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flushParagraph(); flushList(); blocks.push('<hr/>'); continue; }
        const quote = line.match(/^>\s?(.*)$/);
        if (quote) { flushParagraph(); flushList(); blocks.push(`<blockquote>${inline(quote[1])}</blockquote>`); continue; }
        const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
        if (bullet) {
          flushParagraph();
          if (list === null || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; }
          list.items.push(bullet[1]);
          continue;
        }
        const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
        if (numbered) {
          flushParagraph();
          if (list === null || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; }
          list.items.push(numbered[1]);
          continue;
        }
        if (line.trim() === '') { flushParagraph(); flushList(); continue; }
        flushList();
        paragraph.push(line);
      }
      flushParagraph();
      flushList();
      if (inFence) blocks.push(`<pre><code>${escapeHtml(fence.join('\n'))}</code></pre>`);
      return blocks.join('\n');
    }

    /* ------------------------------ components ----------------------------- */

    function KbSidebarIcon(owner = {}) {
      const size = typeof owner.size === 'number' && owner.size > 0 ? owner.size : 16;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true,
        style: { display: 'block' },
      },
        h('path', { d: 'M12 21v-8.5', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' }),
        h('path', {
          d: 'M12 13C12 9.7 9.3 7.5 5.5 7.5c0 3.9 2.7 5.5 6.5 5.5Z',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round',
        }),
        h('path', {
          d: 'M12 10.5c0-3.3 2.7-5.5 6.5-5.5 0 3.9-2.7 5.5-6.5 5.5Z',
          stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round',
        }),
      );
    }

    /* Little sapling in three growth stages (sprout → sapling → young tree). */
    function SaplingSvg({ stage, size = 64 }) {
      const leaf = '#4caf6d';
      const leafLight = '#7cc98f';
      const stem = '#3d9d63';
      const soil = '#b08968';
      if (stage >= 2) {
        return h('svg', { width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': true, className: 'kb-sapling-svg' },
          h('ellipse', { cx: 18, cy: 30.5, rx: 11, ry: 3, fill: soil, opacity: 0.85 }),
          h('path', { d: 'M18 30v-9', stroke: '#8b6f47', strokeWidth: 2.6, strokeLinecap: 'round' }),
          h('circle', { cx: 18, cy: 15, r: 8, fill: leaf }),
          h('circle', { cx: 12.5, cy: 17.5, r: 5, fill: leafLight }),
          h('circle', { cx: 23.5, cy: 17.5, r: 5, fill: leafLight }),
          h('circle', { cx: 21.5, cy: 11.5, r: 2.2, fill: '#ffd6e0' }),
        );
      }
      if (stage === 1) {
        return h('svg', { width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': true, className: 'kb-sapling-svg' },
          h('ellipse', { cx: 18, cy: 30.5, rx: 10, ry: 2.8, fill: soil, opacity: 0.85 }),
          h('path', { d: 'M18 30V14', stroke: stem, strokeWidth: 2.4, strokeLinecap: 'round' }),
          h('path', { d: 'M18 20c0-4.6-3.6-7-9-7 0 4.6 3.6 7 9 7Z', fill: leaf }),
          h('path', { d: 'M18 16c0-4.6 3.6-7 9-7 0 4.6-3.6 7-9 7Z', fill: leafLight }),
          h('path', { d: 'M18 26c0-3.2-2.5-4.8-6.2-4.8 0 3.2 2.5 4.8 6.2 4.8Z', fill: leafLight }),
        );
      }
      return h('svg', { width: size, height: size, viewBox: '0 0 36 36', 'aria-hidden': true, className: 'kb-sapling-svg' },
        h('ellipse', { cx: 18, cy: 30.5, rx: 9, ry: 2.6, fill: soil, opacity: 0.85 }),
        h('path', { d: 'M18 30v-8', stroke: stem, strokeWidth: 2.2, strokeLinecap: 'round' }),
        h('path', { d: 'M18 24c0-3.8-3-5.8-7.5-5.8 0 3.8 3 5.8 7.5 5.8Z', fill: leaf }),
        h('path', { d: 'M18 21c0-3.8 3-5.8 7.5-5.8 0 3.8-3 5.8-7.5 5.8Z', fill: leafLight }),
      );
    }

    /** Full-grown little tree shown while the sapling sprouts: a bigger,
     * rounder canopy than the small sapling, with a tiny flower. */
    function BigTreeSvg({ size = 84 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 48 48', 'aria-hidden': true, className: 'kb-sapling-svg' },
        h('ellipse', { cx: 24, cy: 42, rx: 13, ry: 3.4, fill: '#b08968', opacity: 0.85 }),
        h('path', { d: 'M24 42V26', stroke: '#8b6f47', strokeWidth: 3.4, strokeLinecap: 'round' }),
        h('circle', { cx: 24, cy: 19, r: 12, fill: '#4caf6d' }),
        h('circle', { cx: 15, cy: 23, r: 7.5, fill: '#7cc98f' }),
        h('circle', { cx: 33, cy: 23, r: 7.5, fill: '#7cc98f' }),
        h('circle', { cx: 28, cy: 12, r: 3, fill: '#ffd6e0' }),
        h('circle', { cx: 19, cy: 14, r: 2, fill: '#ffd6e0', opacity: 0.8 }),
      );
    }

    /** Resident sapling perched on the composer's top edge.
     * Click it to water: it grows into a little tree, the harvest result text
     * appears, and clicking that text (or the tree) shrinks it back. */
    function SaplingDock(props) {
      const { sessionId, t } = props;
      const [phase, setPhase] = React.useState('idle'); // idle | growing | done
      const [result, setResult] = React.useState(null); // {kind, text}
      const [right, setRight] = React.useState(() => {
        try {
          const stored = Number(window.localStorage.getItem('kb-sapling-right'));
          return Number.isFinite(stored) && stored >= 6 ? stored : 14;
        } catch { return 14; }
      });
      const [dragging, setDragging] = React.useState(false);
      const dockRef = React.useRef(null);
      const dragState = React.useRef(null);

      const water = async () => {
        if (phase !== 'idle' || typeof sessionId !== 'string' || sessionId === '') return;
        setPhase('growing');
        setResult(null);
        const MIN_GROW_MS = 1100;
        const started = Date.now();
        const res = await callRpc('harvest', { sessionId });
        const elapsed = Date.now() - started;
        if (elapsed < MIN_GROW_MS) {
          await new Promise((resolvePromise) => window.setTimeout(resolvePromise, MIN_GROW_MS - elapsed));
        }
        if (res.ok) {
          setResult(res.data.harvested.length > 0
            ? { kind: 'ok', text: t('harvestOk')(res.data.harvested.length) }
            : { kind: 'info', text: t('harvestEmpty') });
        } else {
          setResult({ kind: 'error', text: t('harvestFail') });
        }
        setPhase('done');
      };

      const shrink = () => {
        if (phase !== 'done') return;
        setPhase('idle');
        setResult(null);
      };

      const onPointerDown = (event) => {
        if (event.button !== 0 || phase !== 'idle') return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        dragState.current = { startX: event.clientX, startRight: right, moved: false };
        setDragging(false);
      };
      const onPointerMove = (event) => {
        const drag = dragState.current;
        if (drag === null) return;
        const dx = event.clientX - drag.startX;
        if (Math.abs(dx) > 4) {
          if (!drag.moved) setDragging(true);
          drag.moved = true;
        }
        if (!drag.moved) return;
        const width = dockRef.current?.clientWidth ?? 600;
        const maxRight = Math.max(6, width - 72 - 6);
        const next = Math.min(maxRight, Math.max(6, drag.startRight - dx));
        setRight(next);
      };
      const onPointerUp = () => {
        const drag = dragState.current;
        dragState.current = null;
        setDragging(false);
        if (phase === 'done') { shrink(); return; }
        if (drag === null) return;
        try { window.localStorage.setItem('kb-sapling-right', String(Math.round(right))); } catch { /* private mode */ }
        if (!drag.moved && phase === 'idle') water();
      };

      return h('div', { className: 'kb-sapling-dock', ref: dockRef },
        h('div', {
          className: `kb-sapling kb-phase-${phase}${dragging ? ' kb-dragging' : ''}`,
          style: { marginRight: `${right}px` },
          role: 'button',
          tabIndex: 0,
          title: t('saplingHint'),
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel: () => { dragState.current = null; setDragging(false); },
          onKeyDown: (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            if (phase === 'done') shrink(); else water();
          },
        },
          h('span', { className: 'kb-sapling-scale' },
            phase === 'growing' ? h('span', { className: 'kb-drops', 'aria-hidden': true }, h('i'), h('i'), h('i'), h('i')) : null,
            phase === 'idle'
              ? h(SaplingSvg, { stage: 0, size: 64 })
              : h(BigTreeSvg, { size: 84 }),
          ),
          phase === 'growing'
            ? h('span', { className: 'kb-sapling-bubble' }, t('saplingBusy'))
            : phase === 'done' && result !== null
              ? h('span', {
                className: `kb-sapling-bubble kb-sapling-${result.kind} kb-sapling-clickable`,
                role: 'button',
                tabIndex: 0,
                onClick: (event) => { event.stopPropagation(); shrink(); },
                onKeyDown: (event) => {
                  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); shrink(); }
                },
              }, result.text)
              : null,
        ),
      );
    }

    function FileGlyph({ entry }) {
      if (entry.kind === 'dir') {
        return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', className: 'kb-glyph' },
          h('path', {
            d: 'M3.5 6.5A2.5 2.5 0 0 1 6 4h3.2a2 2 0 0 1 1.6.8l1 1.4a2 2 0 0 0 1.6.8H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5v-10Z',
            stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
          }));
      }
      return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', className: 'kb-glyph' },
        h('path', {
          d: 'M6 3.5h7L18.5 9v10.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 6 3.5Z',
          stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
        }),
        h('path', { d: 'M13 3.5V9h5.5', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }));
    }

    class SlotBoundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { failed: false };
      }
      static getDerivedStateFromError() { return { failed: true }; }
      componentDidCatch(error) { console.error('knowledge-base panel crashed', error); }
      render() {
        if (this.state.failed) {
          return h('div', { className: 'kb-failed' }, 'Knowledge base panel failed to render.');
        }
        return this.props.children;
      }
    }

    /* Smiling potted-sapling mascot for empty states. */
    function KbMascot() {
      return h('svg', { width: 76, height: 76, viewBox: '0 0 76 76', className: 'kb-empty-mascot', 'aria-hidden': true },
        h('circle', { cx: 38, cy: 38, r: 30, fill: 'var(--kb-accent-softer)' }),
        h('path', { d: 'M26 46h24l-3.4 14a4 4 0 0 1-3.9 3.1H33.3a4 4 0 0 1-3.9-3.1L26 46Z', fill: '#d9a066' }),
        h('rect', { x: 22.5, y: 41.5, width: 31, height: 8, rx: 4, fill: '#c98d54' }),
        h('path', { d: 'M38 42V28', stroke: '#3d9d63', strokeWidth: 3, strokeLinecap: 'round' }),
        h('path', { d: 'M38 34c0-8-6.5-12-15.5-12 0 8 6.5 12 15.5 12Z', fill: '#4caf6d' }),
        h('path', { d: 'M38 29c0-8 6.5-12 15.5-12 0 8-6.5 12-15.5 12Z', fill: '#7cc98f' }),
        h('circle', { cx: 33.5, cy: 54.5, r: 1.7, fill: '#6b4a2f' }),
        h('circle', { cx: 42.5, cy: 54.5, r: 1.7, fill: '#6b4a2f' }),
        h('path', { d: 'M34.5 58.5q3.5 3 7 0', stroke: '#6b4a2f', strokeWidth: 1.8, fill: 'none', strokeLinecap: 'round' }),
        h('path', { d: 'M58 14l1.8-3.6 1.8 3.6 3.6 1.8-3.6 1.8-1.8 3.6-1.8-3.6-3.6-1.8 3.6-1.8Z', fill: 'var(--kb-mint)' }),
      );
    }

    function KbPanel(props) {
      const { t } = props;
      const [tree, setTree] = React.useState(null);
      const [loadError, setLoadError] = React.useState(null);
      const [cwd, setCwd] = React.useState('');
      const [expanded, setExpanded] = React.useState(() => new Set(['']));
      const [searchQuery, setSearchQuery] = React.useState('');
      const [searchState, setSearchState] = React.useState(null); // {results, capped} | null
      const [openFile, setOpenFile] = React.useState(null); // {path, content, draft, dirty, mode, truncated}
      const [notice, setNotice] = React.useState(null); // {kind, text}
      const [dragOver, setDragOver] = React.useState(false);
      const dragDepth = React.useRef(0);
      // In-app modal dialogs (Electron does not support window.prompt).
      const [dialog, setDialog] = React.useState(null); // {kind:'prompt'|'confirm', title, value?, danger?}
      const dialogResolver = React.useRef(null);
      const closeDialog = (value) => {
        setDialog(null);
        const resolve = dialogResolver.current;
        dialogResolver.current = null;
        if (resolve) resolve(value);
      };
      const askPrompt = (title, initial = '', danger = false) => new Promise((resolvePromise) => {
        dialogResolver.current = resolvePromise;
        setDialog({ kind: 'prompt', title, value: initial, danger });
      });
      const askConfirm = (title, danger = true) => new Promise((resolvePromise) => {
        dialogResolver.current = resolvePromise;
        setDialog({ kind: 'confirm', title, danger });
      });
      const fileInputRef = React.useRef(null);
      const noticeTimer = React.useRef(null);

      const say = React.useCallback((kind, text) => {
        setNotice({ kind, text });
        if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
        noticeTimer.current = window.setTimeout(() => setNotice(null), 4000);
      }, []);

      const fail = React.useCallback((envelope) => {
        say('error', envelope?.error?.message ?? 'unknown error');
      }, [say]);

      const load = React.useCallback(async () => {
        const res = await callRpc('tree');
        if (res.ok) {
          setTree(res.data);
          setLoadError(null);
        } else {
          setLoadError(res.error?.message ?? 'failed');
        }
      }, []);

      React.useEffect(() => { load(); }, [load]);
      React.useEffect(() => () => { if (noticeTimer.current) window.clearTimeout(noticeTimer.current); }, []);

      const dirs = React.useMemo(() => (tree?.entries ?? []).filter((e) => e.kind === 'dir'), [tree]);
      const files = React.useMemo(() => (tree?.entries ?? []).filter((e) => e.kind === 'file'), [tree]);
      const cwdFiles = React.useMemo(
        () => files.filter((f) => parentOf(f.path) === cwd),
        [files, cwd],
      );
      const cwdDirs = React.useMemo(
        () => dirs.filter((d) => parentOf(d.path) === cwd && d.path !== ''),
        [dirs, cwd],
      );

      const stats = React.useMemo(() => {
        if (!tree) return '';
        let bytes = 0;
        for (const f of files) bytes += f.size ?? 0;
        return t('stats')(files.length, dirs.length, formatBytes(bytes));
      }, [tree, files, dirs, t]);

      /* ----------------------------- actions ----------------------------- */

      const guardDirty = async () => {
        if (openFile?.dirty) return askConfirm(t('unsavedConfirm'));
        return true;
      };

      const openPath = async (path) => {
        if (!(await guardDirty())) return;
        const ext = extOf(path);
        if (IMAGE_EXTS.has(ext) || ext === '.pdf' || (!TEXT_EXTS.has(ext) && ext !== '')) {
          // Binary-ish: show the info/preview pane without loading text.
          setOpenFile({ path, content: null, draft: null, dirty: false, mode: 'preview', truncated: false });
          return;
        }
        setOpenFile({ path, content: null, draft: null, dirty: false, mode: 'preview', truncated: false });
        const res = await callRpc('read', { path });
        if (res.ok) {
          const isMd = ext === '.md' || ext === '.markdown';
          setOpenFile({ path, content: res.data.content, draft: res.data.content, dirty: false, mode: isMd ? 'preview' : 'edit', truncated: res.data.truncated });
        } else {
          setOpenFile(null);
          fail(res);
        }
      };

      const closeFile = async () => {
        if (!(await guardDirty())) return;
        setOpenFile(null);
      };

      const saveFile = async () => {
        if (!openFile || openFile.draft === null) return;
        const savedDraft = openFile.draft;
        const res = await callRpc('write', { path: openFile.path, content: savedDraft });
        if (res.ok) {
          // Functional update: typing that happened while the save was in
          // flight must survive (dirty stays true when the draft moved on).
          setOpenFile((prev) => (prev && prev.path === openFile.path
            ? { ...prev, content: savedDraft, dirty: prev.draft !== savedDraft }
            : prev));
          say('ok', t('saved'));
          load();
        } else {
          fail(res);
        }
      };

      const createNote = async () => {
        const input = await askPrompt(t('newNoteTitle'), t('untitled'));
        if (input === null) return;
        let name = input.trim();
        if (name === '') return;
        if (!/\.[a-z0-9]+$/i.test(name)) name += '.md';
        const path = cwd === '' ? name : `${cwd}/${name}`;
        if (files.some((f) => f.path === path) && !(await askConfirm(t('confirmOverwrite')))) return;
        const res = await callRpc('write', { path, content: '' });
        if (res.ok) {
          await load();
          openPath(path);
        } else {
          fail(res);
        }
      };

      const createFolder = async () => {
        const input = await askPrompt(t('newFolderTitle'));
        if (input === null || input.trim() === '') return;
        const name = input.trim().replace(/^\/+|\/+$/g, '');
        const path = cwd === '' ? name : `${cwd}/${name}`;
        const res = await callRpc('mkdir', { path });
        if (res.ok) {
          setExpanded((prev) => new Set(prev).add(cwd));
          load();
        } else {
          fail(res);
        }
      };

      const removeEntry = async (entry) => {
        const ok = await askConfirm(entry.kind === 'dir' ? t('confirmRemoveDir') : t('confirmRemoveFile'));
        if (!ok) return;
        const res = await callRpc('remove', { path: entry.path });
        if (res.ok) {
          if (openFile && (openFile.path === entry.path || openFile.path.startsWith(`${entry.path}/`))) setOpenFile(null);
          // Removing the current folder (or one of its ancestors) leaves cwd
          // dangling — fall back to the removed entry's parent.
          if (cwd === entry.path || cwd.startsWith(`${entry.path}/`)) setCwd(parentOf(entry.path));
          load();
        } else {
          fail(res);
        }
      };

      const renameEntry = async (entry) => {
        const input = await askPrompt(t('renameTitle'), entry.path);
        if (input === null) return;
        const to = input.trim().replace(/^\/+|\/+$/g, '');
        if (to === '' || to === entry.path) return;
        const res = await callRpc('rename', { from: entry.path, to });
        if (res.ok) {
          const moved = res.data.to;
          if (openFile) {
            if (openFile.path === entry.path) {
              setOpenFile({ ...openFile, path: moved });
            } else if (openFile.path.startsWith(`${entry.path}/`)) {
              setOpenFile({ ...openFile, path: moved + openFile.path.slice(entry.path.length) });
            }
          }
          if (cwd === entry.path || cwd.startsWith(`${entry.path}/`)) {
            setCwd(moved + cwd.slice(entry.path.length));
          }
          load();
        } else {
          fail(res);
        }
      };

      const uploadFiles = async (fileList) => {
        let succeeded = 0;
        let failedCount = 0;
        for (const file of fileList) {
          if (file.size === 0) { failedCount += 1; continue; }
          const base64 = await new Promise((resolvePromise, rejectPromise) => {
            const reader = new FileReader();
            reader.onload = () => resolvePromise(String(reader.result).split(',')[1] ?? '');
            reader.onerror = () => rejectPromise(reader.error);
            reader.readAsDataURL(file);
          }).catch(() => null);
          if (base64 === null) { failedCount += 1; continue; }
          const res = await callRpc('upload', { name: file.name, targetDir: cwd, base64 });
          if (res.ok) succeeded += 1; else failedCount += 1;
        }
        if (failedCount === 0) say('ok', t('uploadedOk')(succeeded));
        else say('error', t('uploadedMixed')(succeeded, failedCount));
        load();
      };

      const pickUpload = () => fileInputRef.current?.click();

      const importLocal = async () => {
        const input = await askPrompt(t('importTitle'));
        if (input === null || input.trim() === '') return;
        const res = await callRpc('import', { source: input.trim(), targetDir: cwd });
        if (res.ok) {
          say('ok', res.data.path);
          load();
        } else {
          fail(res);
        }
      };

      const runSearch = async () => {
        const query = searchQuery.trim();
        if (query === '') { setSearchState(null); return; }
        const res = await callRpc('search', { query });
        if (res.ok) {
          setSearchState(res.data);
        } else {
          fail(res);
        }
      };

      const toggleDir = (path) => {
        setExpanded((prev) => {
          const next = new Set(prev);
          if (next.has(path)) next.delete(path); else next.add(path);
          return next;
        });
      };

      const selectDir = (path) => {
        setCwd(path);
        setSearchState(null);
        setSearchQuery('');
        // Keep the tree expanded down to the selected folder so the left
        // rail always reflects where the main column is.
        if (path !== '') {
          const parts = path.split('/');
          setExpanded((prev) => {
            const next = new Set(prev);
            for (let i = 1; i <= parts.length; i += 1) next.add(parts.slice(0, i).join('/'));
            return next;
          });
        }
      };

      // Files written by the agent (kb_write) or by other tools appear on
      // window focus, without a manual refresh.
      React.useEffect(() => {
        const onFocus = () => load();
        window.addEventListener('focus', onFocus);
        document.addEventListener('visibilitychange', onFocus);
        return () => {
          window.removeEventListener('focus', onFocus);
          document.removeEventListener('visibilitychange', onFocus);
        };
      }, [load]);

      // Cmd/Ctrl+S saves the open note; Escape dismisses the dialog.
      React.useEffect(() => {
        const onKey = (event) => {
          if (event.key === 'Escape' && dialog !== null) {
            event.preventDefault();
            closeDialog(null);
            return;
          }
          if ((event.metaKey || event.ctrlKey) && event.key === 's') {
            event.preventDefault();
            saveFile();
          }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      });

      /* ------------------------------ render ------------------------------ */

      const renderTreeRow = (dir) => {
        const depth = dir.path.split('/').length - 1;
        const hasChildren = dirs.some((d) => parentOf(d.path) === dir.path && d.path !== '');
        const isOpen = expanded.has(dir.path);
        return h('div', { key: dir.path },
          h('div', {
            className: `kb-tree-row${cwd === dir.path ? ' kb-selected' : ''}`,
            style: { paddingLeft: `${10 + depth * 14}px` },
            onClick: () => selectDir(dir.path),
          },
            h('span', {
              className: 'kb-tree-caret',
              onClick: (event) => { event.stopPropagation(); if (hasChildren) toggleDir(dir.path); },
            }, hasChildren ? (isOpen ? '▾' : '▸') : ''),
            h(FileGlyph, { entry: dir }),
            h('span', { className: 'kb-tree-name' }, nameOf(dir.path)),
          ),
          isOpen ? dirs.filter((d) => parentOf(d.path) === dir.path && d.path !== '').map(renderTreeRow) : null,
        );
      };

      const renderEntryActions = (entry) => h('span', { className: 'kb-row-actions' },
        h('button', { type: 'button', onClick: (e) => { e.stopPropagation(); renameEntry(entry); } }, t('rename')),
        h('button', { type: 'button', className: 'kb-danger', onClick: (e) => { e.stopPropagation(); removeEntry(entry); } }, t('remove')),
      );

      const renderListRow = (entry) => h('div', {
        key: entry.path,
        className: 'kb-list-row',
        onClick: () => (entry.kind === 'dir' ? selectDir(entry.path) : openPath(entry.path)),
      },
        h(FileGlyph, { entry }),
        h('span', { className: 'kb-list-name' }, nameOf(entry.path)),
        entry.kind === 'file' ? h('span', { className: 'kb-list-meta' }, formatBytes(entry.size ?? 0)) : null,
        entry.kind === 'file' && entry.mtimeMs
          ? h('span', { className: 'kb-list-meta' }, new Date(entry.mtimeMs).toLocaleDateString())
          : null,
        renderEntryActions(entry),
      );

      const renderSearchResult = (hit, index) => h('div', {
        key: `${hit.path}:${hit.line}:${index}`,
        className: 'kb-list-row',
        onClick: () => openPath(hit.path),
      },
        h(FileGlyph, { entry: { kind: 'file' } }),
        h('span', { className: 'kb-list-name' },
          hit.path,
          hit.line > 0 ? h('span', { className: 'kb-list-meta' }, `:${hit.line}`) : h('span', { className: 'kb-list-meta' }, ` ${t('nameMatch')}`),
        ),
        hit.line > 0 ? h('span', { className: 'kb-search-preview' }, hit.preview) : null,
      );

      const renderEditor = () => {
        const ext = extOf(openFile.path);
        const isText = openFile.draft !== null;
        const isMd = ext === '.md' || ext === '.markdown';
        const isImage = IMAGE_EXTS.has(ext);
        return h('div', { className: 'kb-editor' },
          h('div', { className: 'kb-editor-bar' },
            h('span', { className: 'kb-editor-path' }, openFile.path),
            h('span', { className: 'kb-editor-actions' },
              isText && isMd ? h('button', {
                type: 'button',
                className: openFile.mode === 'edit' ? 'kb-active' : '',
                onClick: () => setOpenFile({ ...openFile, mode: 'edit' }),
              }, t('edit')) : null,
              isText && isMd ? h('button', {
                type: 'button',
                className: openFile.mode === 'preview' ? 'kb-active' : '',
                onClick: () => setOpenFile({ ...openFile, mode: 'preview' }),
              }, t('preview')) : null,
              isText ? h('button', { type: 'button', className: 'kb-primary', onClick: saveFile }, t('save')) : null,
              h('a', { className: 'kb-linklike', href: rawUrl(openFile.path, true) }, t('download')),
              h('button', { type: 'button', onClick: closeFile }, t('close')),
            ),
          ),
          openFile.truncated ? h('div', { className: 'kb-hint' }, t('truncatedNote')) : null,
          openFile.dirty ? h('div', { className: 'kb-hint kb-dirty' }, t('unsavedMark')) : null,
          isText
            ? (openFile.mode === 'edit'
              ? h('textarea', {
                className: 'kb-textarea',
                value: openFile.draft,
                onChange: (event) => setOpenFile({ ...openFile, draft: event.target.value, dirty: true }),
                spellCheck: false,
              })
              : h('div', {
                className: 'kb-preview',
                dangerouslySetInnerHTML: { __html: renderMarkdown(openFile.draft ?? '') },
              }))
            : (isImage
              ? h('div', { className: 'kb-preview' }, h('img', { src: rawUrl(openFile.path), alt: nameOf(openFile.path), className: 'kb-image' }))
              : ext === '.pdf'
                ? h('iframe', { src: rawUrl(openFile.path), className: 'kb-pdf', title: nameOf(openFile.path) })
                : h('div', { className: 'kb-preview kb-binary' },
                  h('p', null, nameOf(openFile.path)),
                  h('a', { className: 'kb-linklike', href: rawUrl(openFile.path, true) }, t('download')),
                )),
        );
      };

      if (loadError !== null) {
        return h('div', { className: 'kb-root kb-center' },
          h('div', null, `${t('loadFailed')}: ${loadError}`),
          h('button', { type: 'button', onClick: load }, t('retry')),
        );
      }
      if (tree === null) {
        return h('div', { className: 'kb-root kb-center' }, t('loading'));
      }

      return h('div', {
        className: `kb-root${dragOver ? ' kb-dragover' : ''}`,
        onDragEnter: (event) => { event.preventDefault(); dragDepth.current += 1; setDragOver(true); },
        onDragOver: (event) => { event.preventDefault(); },
        onDragLeave: () => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (dragDepth.current === 0) setDragOver(false); },
        onDrop: (event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setDragOver(false);
          if (event.dataTransfer?.files?.length) uploadFiles(Array.from(event.dataTransfer.files));
        },
      },
        /* left rail */
        h('div', { className: 'kb-rail' },
          h('div', { className: 'kb-rail-head' },
            h('span', { className: 'kb-rail-title' }, t('title')),
            h('button', { type: 'button', title: t('refresh'), onClick: load }, '⟳'),
          ),
          h('div', { className: 'kb-rail-buttons' },
            h('button', { type: 'button', className: 'kb-primary', onClick: createNote }, t('newNote')),
            h('button', { type: 'button', onClick: createFolder }, t('newFolder')),
            h('button', { type: 'button', onClick: pickUpload }, t('upload')),
            h('button', { type: 'button', onClick: importLocal }, t('importLocal')),
          ),
          h('div', { className: 'kb-tree' },
            h('div', {
              className: `kb-tree-row${cwd === '' ? ' kb-selected' : ''}`,
              style: { paddingLeft: '10px' },
              onClick: () => selectDir(''),
            },
              h('span', { className: 'kb-tree-caret' }, ''),
              h(FileGlyph, { entry: { kind: 'dir' } }),
              h('span', { className: 'kb-tree-name' }, t('allFiles')),
            ),
            dirs.filter((d) => parentOf(d.path) === '').map(renderTreeRow),
          ),
          h('div', { className: 'kb-rail-foot' },
            h('div', { className: 'kb-hint' }, stats),
            h('div', { className: 'kb-hint', title: tree.root }, `${t('rootLabel')}: ${tree.root}`),
          ),
        ),

        /* main column */
        h('div', { className: 'kb-main' },
          h('div', { className: 'kb-toolbar' },
            h('span', { className: 'kb-crumbs' },
              h('span', { className: 'kb-crumb', onClick: () => selectDir('') }, t('allFiles')),
              ...(cwd === '' ? [] : cwd.split('/').map((segment, index, parts) => h('span', { key: parts.slice(0, index + 1).join('/') },
                ' / ',
                h('span', { className: 'kb-crumb', onClick: () => selectDir(parts.slice(0, index + 1).join('/')) }, segment),
              ))),
            ),
            h('span', { className: 'kb-search' },
              h('input', {
                value: searchQuery,
                placeholder: t('searchPlaceholder'),
                onChange: (event) => setSearchQuery(event.target.value),
                onKeyDown: (event) => { if (event.key === 'Enter') runSearch(); },
              }),
              h('button', { type: 'button', onClick: runSearch }, t('search')),
              searchState !== null ? h('button', { type: 'button', onClick: () => { setSearchState(null); setSearchQuery(''); } }, t('clearSearch')) : null,
            ),
          ),
          notice !== null ? h('div', { className: `kb-notice kb-notice-${notice.kind}` }, notice.text) : null,
          dragOver ? h('div', { className: 'kb-drophint' }, t('dropHint')) : null,

          openFile !== null
            ? renderEditor()
            : searchState !== null
              ? h('div', { className: 'kb-list' },
                h('div', { className: 'kb-list-head' }, `${t('searchResults')} (${searchState.results.length})${searchState.capped ? ` · ${t('capped')}` : ''}`),
                searchState.results.length === 0
                  ? h('div', { className: 'kb-empty' }, t('noResults'))
                  : searchState.results.map(renderSearchResult),
              )
              : h('div', { className: 'kb-list' },
                cwdDirs.map((dir) => renderListRow(dir)),
                cwdFiles.map((file) => renderListRow(file)),
                cwdDirs.length === 0 && cwdFiles.length === 0
                  ? h('div', { className: 'kb-empty' },
                    h(KbMascot),
                    h('div', null, cwd === '' ? t('emptyKb') : t('emptyFolder')),
                    h('div', { className: 'kb-empty-actions' },
                      h('button', { type: 'button', className: 'kb-primary', onClick: createNote }, t('newNote')),
                      h('button', { type: 'button', onClick: pickUpload }, t('upload')),
                    ),
                  )
                  : null,
              ),
        ),

        h('input', {
          ref: fileInputRef,
          type: 'file',
          multiple: true,
          style: { display: 'none' },
          onChange: (event) => {
            const list = event.target.files ? Array.from(event.target.files) : [];
            event.target.value = '';
            if (list.length > 0) uploadFiles(list);
          },
        }),

        /* modal dialog (Electron has no window.prompt) */
        dialog !== null ? h('div', {
          className: 'kb-modal-backdrop',
          onClick: () => closeDialog(null),
        },
          h('div', {
            className: 'kb-modal',
            role: 'dialog',
            'aria-modal': 'true',
            onClick: (event) => event.stopPropagation(),
            onKeyDown: (event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                closeDialog(dialog.kind === 'prompt' ? dialog.value : true);
              }
            },
          },
            h('div', { className: 'kb-modal-title' }, dialog.title),
            dialog.kind === 'prompt' ? h('input', {
              className: 'kb-modal-input',
              value: dialog.value,
              autoFocus: true,
              onFocus: (event) => {
                // Select the name stem for quick renaming.
                const dot = event.target.value.lastIndexOf('.');
                event.target.setSelectionRange(0, dot > 0 ? dot : event.target.value.length);
              },
              onChange: (event) => setDialog({ ...dialog, value: event.target.value }),
            }) : null,
            h('div', { className: 'kb-modal-actions' },
              h('button', { type: 'button', onClick: () => closeDialog(null) }, t('dlgCancel')),
              h('button', {
                type: 'button',
                className: dialog.danger ? 'kb-modal-danger' : 'kb-primary',
                onClick: () => closeDialog(dialog.kind === 'prompt' ? dialog.value : true),
              }, t('dlgOk')),
            ),
          ),
        ) : null,
      );
    }

    /* -------------------------------- styles ------------------------------- */

    const CSS = `
/* ---- cute pastel theme: round, soft, leaf-green, token-based surfaces ---- */
.kb-root, .kb-sapling {
  --kb-border: var(--dsw-alias-border-l1);
  --kb-border-strong: var(--dsw-alias-border-l2);
  --kb-bg: var(--dsw-alias-bg-base);
  --kb-bg-soft: var(--dsw-alias-bg-layer-1);
  --kb-bg-softer: var(--dsw-alias-bg-layer-2);
  --kb-fg: var(--dsw-alias-label-primary);
  --kb-fg-2: var(--dsw-alias-label-secondary);
  --kb-accent: #3d9d63;
  --kb-accent-soft: rgba(61, 157, 99, 0.16);
  --kb-accent-softer: rgba(61, 157, 99, 0.08);
  --kb-peach: #a8dfa0;
  --kb-mint: #96dfd0;
  --kb-danger: var(--dsw-alias-state-error-primary);
}
.kb-root {
  display: flex; height: 100%; min-height: 0; background: var(--kb-bg); color: var(--kb-fg);
  font-size: 13px; line-height: 1.6; overflow: hidden;
}
.kb-center { align-items: center; justify-content: center; gap: 12px; flex-direction: column; width: 100%; }
.kb-failed { padding: 24px; color: var(--kb-fg-2); }

/* left rail */
.kb-rail {
  width: 252px; flex: 0 0 252px; display: flex; flex-direction: column; min-height: 0;
  border-right: 1px solid var(--kb-border); background: var(--kb-bg-soft);
}
.kb-rail-head { display: flex; align-items: center; justify-content: space-between; padding: 14px 14px 8px; }
.kb-rail-title { font-weight: 700; font-size: 15px; letter-spacing: 0.02em; }
.kb-rail-title::before { content: ''; display: inline-block; width: 9px; height: 9px; border-radius: 50%;
  background: var(--kb-accent); margin-right: 7px; box-shadow: 12px 0 0 -2px var(--kb-peach), 22px 0 0 -4px var(--kb-mint); }
.kb-rail-buttons { display: flex; flex-wrap: wrap; gap: 7px; padding: 2px 12px 12px; }
.kb-rail-buttons button { flex: 1 1 calc(50% - 6px); white-space: nowrap; }

/* buttons: pill shaped, soft shadow, playful lift */
.kb-root button {
  min-height: 30px; padding: 4px 14px; font-size: 12px; font-weight: 600; border-radius: 999px; cursor: pointer;
  border: 1.5px solid var(--kb-border-strong); background: var(--kb-bg); color: var(--kb-fg);
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.kb-root button:hover { transform: translateY(-1px); border-color: var(--kb-accent); color: var(--kb-accent);
  box-shadow: 0 3px 10px rgba(61, 157, 99, 0.20); }
.kb-root button:active { transform: translateY(0); }
.kb-root button.kb-primary { background: var(--kb-accent); border-color: var(--kb-accent); color: #fff; }
.kb-root button.kb-primary:hover { color: #fff; box-shadow: 0 4px 14px rgba(61, 157, 99, 0.35); }
.kb-root button.kb-active { border-color: var(--kb-accent); color: var(--kb-accent); background: var(--kb-accent-softer); }
.kb-root button.kb-danger { color: var(--kb-danger); }

/* folder tree: rounded rows, pastel selection */
.kb-tree { flex: 1; overflow-y: auto; padding: 4px 8px 12px; min-height: 0; }
.kb-tree-row {
  display: flex; align-items: center; gap: 7px; padding: 5px 10px; margin: 1px 0; border-radius: 12px;
  cursor: pointer; user-select: none; white-space: nowrap; overflow: hidden;
  transition: background 0.15s ease;
}
.kb-tree-row:hover { background: var(--kb-accent-softer); }
.kb-tree-row.kb-selected { background: var(--kb-accent-soft); color: var(--kb-accent); font-weight: 700; }
.kb-tree-caret { width: 14px; flex: 0 0 14px; text-align: center; color: var(--kb-accent); font-size: 10px; opacity: 0.75; }
.kb-tree-name { overflow: hidden; text-overflow: ellipsis; }
.kb-glyph { flex: 0 0 auto; color: var(--kb-fg-2); }
.kb-tree-row.kb-selected .kb-glyph { color: var(--kb-accent); }
.kb-rail-foot { padding: 10px 14px; border-top: 1.5px dashed var(--kb-border-strong); }
.kb-hint { font-size: 11px; color: var(--kb-fg-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kb-dirty { color: var(--dsw-alias-state-warn-primary); font-weight: 600; }

/* main column */
.kb-main { flex: 1; display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.kb-toolbar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px 18px; border-bottom: 1px solid var(--kb-border); flex-wrap: wrap;
}
.kb-crumbs { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kb-crumb { cursor: pointer; border-radius: 8px; padding: 2px 4px; transition: color 0.15s ease, background 0.15s ease; }
.kb-crumb:hover { color: var(--kb-accent); background: var(--kb-accent-softer); }
.kb-search { display: flex; gap: 7px; align-items: center; }
.kb-search input {
  width: 240px; max-width: 40vw; min-height: 32px; padding: 4px 14px; font-size: 13px;
  border-radius: 999px; border: 1.5px solid var(--kb-border-strong); background: var(--kb-bg-soft); color: var(--kb-fg);
  outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.kb-search input:focus { border-color: var(--kb-accent); box-shadow: 0 0 0 3px var(--kb-accent-soft); }

/* notices */
.kb-notice { margin: 10px 18px 0; padding: 7px 14px; border-radius: 999px; font-size: 12px; font-weight: 600; width: fit-content; }
.kb-notice-ok { background: rgba(150, 223, 208, 0.25); color: var(--dsw-alias-state-success-primary); }
.kb-notice-error { background: rgba(255, 168, 168, 0.25); color: var(--kb-danger); }
.kb-drophint { margin: 10px 18px 0; padding: 8px 14px; border: 2px dashed var(--kb-accent); border-radius: 14px;
  color: var(--kb-accent); font-weight: 600; background: var(--kb-accent-softer); }

/* file list: soft cards */
.kb-list { flex: 1; overflow-y: auto; padding: 12px 18px 18px; min-height: 0; }
.kb-list-head { font-weight: 700; padding: 4px 2px 10px; }
.kb-list-row {
  display: flex; align-items: center; gap: 9px; padding: 9px 14px; margin-bottom: 6px; cursor: pointer;
  border: 1.5px solid var(--kb-border); border-radius: 14px; background: var(--kb-bg-soft);
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.kb-list-row:hover { border-color: var(--kb-accent); transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(61, 157, 99, 0.14); }
.kb-list-name { flex: 0 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.kb-list-meta { color: var(--kb-fg-2); font-size: 12px; flex: 0 0 auto; }
.kb-search-preview { flex: 1; color: var(--kb-fg-2); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kb-row-actions { margin-left: auto; visibility: hidden; display: inline-flex; gap: 6px; flex: 0 0 auto; }
.kb-list-row:hover .kb-row-actions { visibility: visible; }

/* empty state */
.kb-empty { padding: 44px 0; text-align: center; color: var(--kb-fg-2); }
.kb-empty-mascot { margin-bottom: 10px; }
.kb-empty-actions { display: flex; gap: 8px; justify-content: center; margin-top: 14px; }

/* editor */
.kb-editor { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.kb-editor-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px 18px; border-bottom: 1px solid var(--kb-border);
}
.kb-editor-path { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 1 1 auto; }
.kb-editor-actions { display: flex; gap: 7px; align-items: center; flex: 0 0 auto; }
.kb-linklike { color: var(--kb-accent); text-decoration: none; font-size: 12px; font-weight: 600; align-self: center; }
.kb-linklike:hover { text-decoration: underline; }
.kb-textarea {
  flex: 1; margin: 14px 18px; padding: 14px; resize: none; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px; line-height: 1.7; border-radius: 16px; border: 1.5px solid var(--kb-border-strong);
  background: var(--kb-bg-soft); color: var(--kb-fg); outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.kb-textarea:focus { border-color: var(--kb-accent); box-shadow: 0 0 0 3px var(--kb-accent-soft); }
.kb-preview { flex: 1; overflow-y: auto; padding: 18px 26px; min-height: 0; }
.kb-preview img.kb-image { max-width: 100%; border-radius: 14px; }
.kb-preview h1, .kb-preview h2, .kb-preview h3 { line-height: 1.3; }
.kb-preview h1 { border-bottom: 2px solid var(--kb-accent-soft); padding-bottom: 6px; }
.kb-preview code { background: var(--kb-accent-softer); color: var(--kb-accent); padding: 1px 6px; border-radius: 7px; font-size: 12px; }
.kb-preview pre { background: var(--kb-bg-softer); padding: 14px; border-radius: 14px; overflow-x: auto; }
.kb-preview pre code { background: none; padding: 0; color: var(--kb-fg); }
.kb-preview blockquote { border-left: 4px solid var(--kb-peach); margin: 8px 0; padding: 2px 14px; color: var(--kb-fg-2);
  background: var(--kb-accent-softer); border-radius: 0 12px 12px 0; }
.kb-preview a { color: var(--kb-accent); font-weight: 600; }
.kb-binary { display: flex; flex-direction: column; align-items: center; gap: 10px; padding-top: 48px; color: var(--kb-fg-2); }
.kb-pdf { flex: 1; border: 0; min-height: 0; }

/* modal dialog */
.kb-modal-backdrop {
  position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
  background: rgba(0, 0, 0, 0.28); backdrop-filter: blur(2px);
}
.kb-modal {
  width: 380px; max-width: calc(100vw - 48px); padding: 20px; border-radius: 20px;
  background: var(--dsw-alias-bg-overlay); border: 1.5px solid var(--kb-border);
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.22), 0 0 0 4px var(--kb-accent-softer);
  animation: kb-pop 0.18s ease;
}
@keyframes kb-pop { from { transform: scale(0.94) translateY(6px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
.kb-modal-title { font-weight: 700; font-size: 14px; margin-bottom: 14px; }
.kb-modal-input {
  width: 100%; box-sizing: border-box; min-height: 34px; padding: 6px 14px; font-size: 13px; margin-bottom: 16px;
  border-radius: 999px; border: 1.5px solid var(--kb-border-strong); background: var(--kb-bg-soft); color: var(--kb-fg);
  outline: none;
}
.kb-modal-input:focus { border-color: var(--kb-accent); box-shadow: 0 0 0 3px var(--kb-accent-soft); }
.kb-modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
.kb-root button.kb-modal-danger { background: var(--kb-danger); border-color: var(--kb-danger); color: #fff; }

/* resident watering sapling, perched on the composer's top edge */
.kb-sapling-dock { display: flex; justify-content: flex-end; align-items: flex-end; width: 100%; pointer-events: none; }
.kb-sapling {
  position: relative; width: 72px; height: 72px; display: flex; align-items: flex-end; justify-content: center;
  pointer-events: auto; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
}
.kb-sapling-scale {
  display: block; transform-origin: 82% 100%; transform: scale(1);
  transition: transform 0.7s cubic-bezier(0.34, 1.56, 0.64, 1);
  filter: drop-shadow(0 5px 10px rgba(61, 157, 99, 0.28));
}
.kb-phase-growing .kb-sapling-scale,
.kb-phase-done .kb-sapling-scale { transform: scale(2.15); }
.kb-phase-done { cursor: pointer; }
.kb-phase-growing .kb-sapling-svg { animation: kb-sapling-bounce 0.5s ease infinite; }
@keyframes kb-sapling-bounce { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-4px) rotate(2deg); } }
.kb-sapling:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--kb-accent-soft); border-radius: 14px; }
.kb-sapling.kb-dragging { cursor: grabbing; }
.kb-sapling-visual { position: relative; display: inline-flex; }
.kb-sapling-svg { display: block; }
.kb-drops { position: absolute; top: 2px; left: 50%; transform: translateX(-50%); width: 40px; height: 0; }
.kb-drops i {
  position: absolute; top: 0; width: 6px; height: 10px; border-radius: 50% 50% 60% 60%;
  background: linear-gradient(180deg, #9fd4ff, #4aa3e0); opacity: 0; animation: kb-dropfall 0.7s ease-in infinite;
}
.kb-drops i:nth-child(1) { left: 0px; animation-delay: 0s; }
.kb-drops i:nth-child(2) { left: 12px; animation-delay: 0.18s; }
.kb-drops i:nth-child(3) { left: 24px; animation-delay: 0.36s; }
.kb-drops i:nth-child(4) { left: 34px; animation-delay: 0.54s; }
@keyframes kb-dropfall {
  0% { transform: translateY(-6px) scale(0.6); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translateY(30px) scale(1); opacity: 0; }
}
.kb-sapling-bubble {
  position: absolute; right: calc(100% + 76px); bottom: 26px; white-space: nowrap;
  padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 600;
  background: var(--dsw-alias-bg-overlay); color: var(--kb-fg); border: 1.5px solid var(--kb-accent-soft);
  box-shadow: 0 4px 14px rgba(61, 157, 99, 0.18); animation: kb-pop 0.2s ease;
  pointer-events: auto;
}
.kb-sapling-bubble.kb-sapling-ok { color: var(--dsw-alias-state-success-primary); }
.kb-sapling-bubble.kb-sapling-error { color: var(--kb-danger); }
.kb-sapling-clickable { cursor: pointer; }
.kb-sapling-clickable:hover { border-color: var(--kb-accent); background: var(--kb-accent-softer); }
`;

    /* ---- styles: appended at factory materialization so the module system
     * claims the tag (data-plugin) and removes it when the plugin unloads. */
    const STYLE_TAG_ID = '@local/dsh-knowledge-base/kb.css';
    if (typeof document !== 'undefined') {
      // Replace any previous generation of our stylesheet: a reloaded module
      // must never keep stale rules that shadow the current ones.
      for (const stale of document.querySelectorAll(`style[data-plugin-css=${JSON.stringify(STYLE_TAG_ID)}]`)) {
        stale.remove();
      }
      const tag = document.createElement('style');
      tag.dataset.plugin = '@local/dsh-knowledge-base';
      tag.dataset.pluginCss = STYLE_TAG_ID;
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    /* ------------------------------- apply -------------------------------- */

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'knowledge-base: dictionaries');

        const slots = ctx.slots;
        const t = ctx.locale.bind(NS);
        const panelInjected = () => ({ t });

        slots.inject('main', () => slots.register({
          name: 'main',
          key: 'knowledge-base',
          locale: NS,
          inject: panelInjected,
        }, (owner) => h(SlotBoundary, null, h(KbPanel, owner))));

        slots.inject('sidebar.panellist', () => slots.register({
          name: 'sidebar.panellist',
          id: 'knowledge-base',
          order: 41,
          label: () => t('sidebarEntry'),
          locale: NS,
        }, KbSidebarIcon));

        slots.inject('conversation.input.dock', () => slots.register({
          name: 'conversation.input.dock',
          id: 'knowledge-base-sapling',
          order: 20,
          locale: NS,
        }, (owner) => h(SlotBoundary, null, h(SaplingDock, {
          sessionId: typeof owner?.sessionId === 'string' ? owner.sessionId : '',
          t,
        }))));
      },
    };
  },
});
