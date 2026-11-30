import { Router } from 'express';
import { z } from 'zod';
import { sanitizeText } from '@boilerplate/shared-lib';
import type { ServerConfig } from '../config/serverConfig.js';
import type { AuthService, AuthenticatedRequest } from '../auth/authService.js';
import type { NotesRepository } from '../repositories/notesRepository.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createNotesRouter(
  config: ServerConfig,
  authService: AuthService,
  notesRepo: NotesRepository
): Router {
  const router = Router();

  const noteInputSchema = z.object({
    id: z.string().min(1).max(128).optional(),
    title: z.string().trim().min(1).max(config.limits.maxNoteTitleLength),
    content: z.string().max(config.limits.maxNoteBodyLength).default(''),
    completed: z.boolean().optional(),
    updatedAt: z.string().optional(),
  });

  const syncBatchSchema = z.object({
    mutations: z
      .array(
        z.object({
          mutationId: z.string().min(1),
          type: z.enum(['upsert_note', 'delete_note']),
          entityId: z.string().min(1).max(128),
          payload: z
            .object({
              title: z.string().max(config.limits.maxNoteTitleLength).optional(),
              content: z.string().max(config.limits.maxNoteBodyLength).optional(),
              completed: z.boolean().optional(),
              updatedAt: z.string().optional(),
            })
            .optional(),
          timestamp: z.string(),
        })
      )
      .max(config.limits.syncBatchMaxLimit),
  });

  router.use(authService.requireAuth);

  router.get(
    '/',
    asyncHandler((req: AuthenticatedRequest, res) => {
      const items = notesRepo.listByUser(req.user!.id);
      res.json({ success: true, data: { notes: items } });
    })
  );

  router.post(
    '/',
    authService.requireCsrf,
    asyncHandler((req: AuthenticatedRequest, res) => {
      const parsed = noteInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid note payload' },
        });
        return;
      }

      const note = notesRepo.upsert({
        ...parsed.data,
        title: sanitizeText(parsed.data.title, config.limits.maxNoteTitleLength),
        content: sanitizeText(parsed.data.content, config.limits.maxNoteBodyLength),
        userId: req.user!.id,
      });
      res.status(201).json({ success: true, data: { note } });
    })
  );

  router.patch(
    '/:id',
    authService.requireCsrf,
    asyncHandler((req: AuthenticatedRequest, res) => {
      const noteId = String(req.params.id || '');
      const existing = notesRepo.findByIdAndUser(noteId, req.user!.id);
      if (!existing) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Note not found' },
        });
        return;
      }

      const patchSchema = z.object({
        title: z.string().trim().min(1).max(config.limits.maxNoteTitleLength).optional(),
        content: z.string().max(config.limits.maxNoteBodyLength).optional(),
        completed: z.boolean().optional(),
      });

      const parsed = patchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid note update payload' },
        });
        return;
      }

      const updated = notesRepo.upsert({
        id: noteId,
        userId: req.user!.id,
        title: parsed.data.title ?? existing.title,
        content: parsed.data.content ?? existing.content,
        completed: parsed.data.completed ?? existing.completed,
      });
      res.json({ success: true, data: { note: updated } });
    })
  );

  router.delete(
    '/:id',
    authService.requireCsrf,
    asyncHandler((req: AuthenticatedRequest, res) => {
      const noteId = String(req.params.id || '');
      const deleted = notesRepo.delete(noteId, req.user!.id);
      if (!deleted) {
        res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'Note not found' },
        });
        return;
      }
      res.json({ success: true, data: { deleted: true } });
    })
  );

  router.post(
    '/sync',
    authService.requireCsrf,
    asyncHandler((req: AuthenticatedRequest, res) => {
      if (!config.features.offlineSync) {
        res.status(403).json({
          success: false,
          error: { code: 'SYNC_DISABLED', message: 'Offline sync is disabled by server configuration' },
        });
        return;
      }

      const parsed = syncBatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid sync batch payload' },
        });
        return;
      }

      const result = notesRepo.applySyncBatch(req.user!.id, parsed.data.mutations);
      const notesList = notesRepo.listByUser(req.user!.id);
      res.json({
        success: true,
        data: { applied: result.applied, notes: notesList },
      });
    })
  );

  return router;
}
