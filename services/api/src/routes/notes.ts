import type {
  CreateNoteRequest,
  ListNotesResponse,
  ListTeamResponse,
  NoteResponse,
} from "@messages/shared-types";
import { Router, type Router as ExpressRouter } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import { createNote, deleteNote, listNotes, listTeam } from "../lib/notes.js";
import { createNoteSchema } from "../lib/schemas.js";
import { validateBody } from "../lib/validate.js";
import { resolveRequester } from "../middleware/requester.js";

/** Internal notes of a conversation, and the team that may be mentioned in them. Staff only. */
// Mounted at "/", so each route takes resolveRequester itself rather than the whole router.
export const notesRouter: ExpressRouter = Router();

notesRouter.get(
  "/conversations/:id/notes",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const before = typeof req.query.before === "string" ? req.query.before : undefined;
    const body: ListNotesResponse = await listNotes(req, req.params.id!, before);
    res.json(body);
  }),
);

notesRouter.post(
  "/conversations/:id/notes",
  resolveRequester,
  validateBody(createNoteSchema),
  asyncHandler(async (req, res) => {
    const body: NoteResponse = { note: await createNote(req, req.params.id!, req.body as CreateNoteRequest) };
    res.status(201).json(body);
  }),
);

notesRouter.delete(
  "/notes/:id",
  resolveRequester,
  asyncHandler(async (req, res) => {
    await deleteNote(req, req.params.id!);
    res.status(204).end();
  }),
);

notesRouter.get(
  "/conversations/:id/team",
  resolveRequester,
  asyncHandler(async (req, res) => {
    const body: ListTeamResponse = { members: await listTeam(req, req.params.id!) };
    res.json(body);
  }),
);
