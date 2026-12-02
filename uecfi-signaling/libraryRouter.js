const express = require('express');
const crypto = require('crypto');
const {
  createR2Store,
  requireAdmin,
  guessContentType,
  sanitizeTemplateId
} = require('./templatesRouter');

const VALID_KINDS = ['bibles', 'lyrics', 'docs', 'songs', 'images'];
const BLOCKED_LIBRARY_EXTS = new Set(['.html', '.htm', '.svg', '.js', '.mjs', '.xhtml']);

function sanitizeFileName(raw) {
  const clean = String(raw || 'file.bin')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  if (!clean || clean === '.' || clean === '..') return '';
  return clean;
}

function normalizeKind(raw) {
  const k = String(raw || '').toLowerCase().trim();
  return VALID_KINDS.includes(k) ? k : null;
}

function createLibraryRouter(sharedStore) {
  const router = express.Router();
  const store = sharedStore || createR2Store();
  const cacheByKind = new Map();

  async function listItems(kind, forceRefresh = false) {
    if (!forceRefresh && cacheByKind.has(kind)) {
      return cacheByKind.get(kind);
    }
    const items = await store.listJsonByPrefix(`library/${kind}/items/`);
    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    cacheByKind.set(kind, items);
    return items;
  }

  function invalidateKind(kind) {
    cacheByKind.delete(kind);
  }

  // Public: list downloadable library items by kind
  router.get('/api/library/:kind', async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    if (!kind) return res.status(400).json({ error: 'Invalid library kind' });
    try {
      const items = await listItems(kind);
      res.setHeader('Cache-Control', 'no-cache');
      res.json({ items, storageMode: store.mode });
    } catch (err) {
      console.error(`[LIBRARY] GET /api/library/${kind} error:`, err);
      res.status(500).json({ error: 'Failed to load library items' });
    }
  });

  // Public: serve or download a library binary/JSON file from R2 / local cache
  router.get('/api/library/:kind/files/:itemId/:fileName', async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    const itemId = sanitizeTemplateId(req.params.itemId);
    const fileName = sanitizeFileName(req.params.fileName);
    if (!kind || !itemId || !fileName) {
      return res.status(400).json({ error: 'Invalid file path' });
    }
    try {
      const key = `library/${kind}/files/${itemId}/${fileName}`;
      const file = await store.getBinaryByKey(key);
      if (!file) return res.status(404).json({ error: 'File not found' });
      res.setHeader('Content-Type', guessContentType(fileName));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (req.query.download === '1') {
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      }
      res.send(file.buffer);
    } catch (err) {
      console.error(`[LIBRARY] GET file ${kind}/${itemId}/${fileName} error:`, err);
      res.status(500).json({ error: 'Failed to load file' });
    }
  });

  // Admin: list items
  router.get('/api/admin/library/:kind', requireAdmin, async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    if (!kind) return res.status(400).json({ error: 'Invalid library kind' });
    try {
      const items = await listItems(kind, true);
      res.json({ items, storageMode: store.mode });
    } catch (err) {
      console.error(`[LIBRARY] Admin list ${kind} error:`, err);
      res.status(500).json({ error: 'Failed to load items' });
    }
  });

  // Admin: upload a single binary or JSON file into library/<kind>/files/<itemId>/<fileName>
  router.post(
    '/api/admin/library/:kind/files',
    requireAdmin,
    express.raw({ type: '*/*', limit: '100mb' }),
    async (req, res) => {
      const kind = normalizeKind(req.params.kind);
      if (!kind) return res.status(400).json({ error: 'Invalid library kind' });
      try {
        const buffer = Buffer.isBuffer(req.body) ? req.body : null;
        if (!buffer || buffer.length === 0) {
          return res.status(400).json({ error: 'Empty file body' });
        }
        const itemId =
          sanitizeTemplateId(req.query.itemId || req.headers['x-item-id']) ||
          `${kind.slice(0, 3)}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const fileName = sanitizeFileName(req.query.name || req.headers['x-file-name'] || 'file.bin');
        if (!fileName) {
          return res.status(400).json({ error: 'Invalid file name' });
        }
        const ext = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')).toLowerCase() : '';
        if (BLOCKED_LIBRARY_EXTS.has(ext)) {
          return res.status(400).json({ error: `Unsupported file type: ${ext}` });
        }
        const contentType = guessContentType(fileName);
        const key = `library/${kind}/files/${itemId}/${fileName}`;
        await store.putBinaryByKey(key, buffer, contentType);
        res.status(201).json({
          ok: true,
          itemId,
          fileName,
          size: buffer.length,
          contentType,
          url: `/api/library/${kind}/files/${itemId}/${fileName}`
        });
      } catch (err) {
        console.error(`[LIBRARY] Upload ${kind} file error:`, err);
        res.status(500).json({ error: 'Failed to upload file' });
      }
    }
  );

  // Admin: save item metadata (supports single object or { items: [...] } for bulk)
  router.post('/api/admin/library/:kind', requireAdmin, express.json({ limit: '10mb' }), async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    if (!kind) return res.status(400).json({ error: 'Invalid library kind' });
    let savedCount = 0;
    try {
      const rawList = Array.isArray(req.body?.items)
        ? req.body.items
        : req.body && typeof req.body === 'object' && Object.keys(req.body).length > 0
          ? [req.body]
          : [];
      if (rawList.length === 0) {
        return res.status(400).json({ error: 'No items provided' });
      }
      const saved = [];
      for (const raw of rawList) {
        if (!raw || typeof raw !== 'object') continue;
        const cleanTitle = String(raw.title || '').trim().slice(0, 120);
        if (!cleanTitle) {
          return res.status(400).json({ error: 'Each item must have a title.' });
        }
        const id =
          sanitizeTemplateId(raw.id) ||
          `${kind.slice(0, 3)}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
        const now = new Date().toISOString();
        const record = {
          id,
          kind,
          title: cleanTitle,
          category: String(raw.category || 'General').trim().slice(0, 60) || 'General',
          subtitle: raw.subtitle ? String(raw.subtitle).trim().slice(0, 120) : undefined,
          artist: raw.artist ? String(raw.artist).trim().slice(0, 100) : undefined,
          language: raw.language ? String(raw.language).trim().slice(0, 60) : undefined,
          abbreviation: raw.abbreviation ? String(raw.abbreviation).trim().slice(0, 24) : undefined,
          description: raw.description ? String(raw.description).trim().slice(0, 500) : undefined,
          blockCount: typeof raw.blockCount === 'number' ? raw.blockCount : undefined,
          file: raw.file && typeof raw.file === 'object' ? raw.file : undefined,
          audioFile: raw.audioFile && typeof raw.audioFile === 'object' ? raw.audioFile : undefined,
          createdAt: raw.createdAt || now,
          updatedAt: now
        };
        await store.putJsonByKey(`library/${kind}/items/${id}.json`, record);
        saved.push(record);
        savedCount += 1;
      }
      if (saved.length === 0) {
        return res.status(400).json({ error: 'No valid items provided' });
      }
      res.status(201).json({ ok: true, items: saved });
    } catch (err) {
      console.error(`[LIBRARY] Save ${kind} metadata error:`, err);
      res.status(500).json({ error: 'Failed to save item metadata' });
    } finally {
      if (savedCount > 0) invalidateKind(kind);
    }
  });

  // Admin: update metadata (title, category, artist, description, audioFile, etc.)
  router.patch('/api/admin/library/:kind/:id', requireAdmin, express.json({ limit: '2mb' }), async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    const id = sanitizeTemplateId(req.params.id);
    if (!kind || !id) return res.status(400).json({ error: 'Invalid item id' });
    try {
      const key = `library/${kind}/items/${id}.json`;
      const existing = await store.getJsonByKey(key);
      if (!existing) return res.status(404).json({ error: 'Item not found' });
      const patch = req.body || {};
      const updated = {
        ...existing,
        ...(typeof patch.title === 'string' && patch.title.trim()
          ? { title: patch.title.trim().slice(0, 120) }
          : {}),
        ...(typeof patch.category === 'string'
          ? { category: patch.category.trim().slice(0, 60) || 'General' }
          : {}),
        ...(typeof patch.subtitle === 'string' ? { subtitle: patch.subtitle.trim().slice(0, 120) } : {}),
        ...(typeof patch.artist === 'string' ? { artist: patch.artist.trim().slice(0, 100) } : {}),
        ...(typeof patch.language === 'string' ? { language: patch.language.trim().slice(0, 60) } : {}),
        ...(typeof patch.abbreviation === 'string'
          ? { abbreviation: patch.abbreviation.trim().slice(0, 24) }
          : {}),
        ...(typeof patch.description === 'string'
          ? { description: patch.description.trim().slice(0, 500) }
          : {}),
        ...(patch.audioFile === null
          ? { audioFile: undefined }
          : patch.audioFile && typeof patch.audioFile === 'object'
            ? { audioFile: patch.audioFile }
            : {}),
        updatedAt: new Date().toISOString()
      };
      await store.putJsonByKey(key, updated);
      invalidateKind(kind);
      res.json({ ok: true, item: updated });
    } catch (err) {
      console.error(`[LIBRARY] PATCH ${kind}/${id} error:`, err);
      res.status(500).json({ error: 'Failed to update item' });
    }
  });

  // Admin: delete item metadata and all its R2 files
  router.delete('/api/admin/library/:kind/:id', requireAdmin, async (req, res) => {
    const kind = normalizeKind(req.params.kind);
    const id = sanitizeTemplateId(req.params.id);
    if (!kind || !id) return res.status(400).json({ error: 'Invalid item id' });
    try {
      const key = `library/${kind}/items/${id}.json`;
      const existing = await store.getJsonByKey(key);
      if (!existing) return res.status(404).json({ error: 'Item not found' });
      await store.deleteByKey(key);
      await store.deleteByPrefix(`library/${kind}/files/${id}/`);
      invalidateKind(kind);
      res.json({ ok: true });
    } catch (err) {
      console.error(`[LIBRARY] DELETE ${kind}/${id} error:`, err);
      res.status(500).json({ error: 'Failed to delete item' });
    }
  });

  return router;
}

module.exports = { createLibraryRouter };
