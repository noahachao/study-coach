import { NextResponse } from "next/server";
import { withUser } from "@/lib/api-handler";
import type { AuthenticatedContext } from "@/lib/api-handler";
import { internalError, notFound, validationError } from "@/lib/api-errors";
import { createLogger } from "@/lib/logger";
import { deleteDictationItem, updateDictationItem } from "@/lib/dictation/dictation-service";
import { updateDictationItemSchema } from "@/lib/schemas/dictation";

const logger = createLogger("api:dictation-item");

type RouteContext = { params: Promise<{ id: string }> };

export const PUT = withUser(async (req: Request, { user, params }: RouteContext & AuthenticatedContext) => {
    const { id } = await params;
    const parsed = updateDictationItemSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return validationError("DICTATION_INVALID_INPUT", parsed.error.issues);

    try {
        const updated = await updateDictationItem(user.id, id, parsed.data);
        if (!updated) return notFound("Dictation item not found");
        return NextResponse.json({ item: { id: updated.id } });
    } catch (error) {
        logger.error({ error, itemId: id }, "Failed to update dictation item");
        return internalError("Failed to update dictation item");
    }
});

export const DELETE = withUser(async (_req: Request, { user, params }: RouteContext & AuthenticatedContext) => {
    const { id } = await params;
    try {
        const deleted = await deleteDictationItem(user.id, id);
        if (!deleted) return notFound("Dictation item not found");
        return NextResponse.json({ ok: true });
    } catch (error) {
        logger.error({ error, itemId: id }, "Failed to delete dictation item");
        return internalError("Failed to delete dictation item");
    }
});
