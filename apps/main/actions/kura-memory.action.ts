"use server"

/**
 * Settings > Kura memory (plan/main/kura/kura-tools.md task 19). Every export checks the session itself, works in the
 * CURRENT workspace and returns ActionResult; lib/ai/memory.ts re-checks the role (workspace memories: the owner or
 * someone who manages Jawaf) and filters every query by the workspace (and the person, for their own).
 */
import { revalidatePath } from "next/cache"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { editMemory, forgetMemory, kuraMemoryData, saveMemory } from "@/lib/ai/memory"
import { ROUTES } from "@/lib/navigation"
import { requireSession } from "@/lib/session"
import { getCurrentWorkspaceFor } from "@/lib/workspace"
import { addMemorySchema, editMemorySchema, memoryIdSchema, type AddMemoryInput, type EditMemoryInput } from "@/schemas/kura-memory"
import type { KuraMemoryData } from "@/types/kura-memory"

const firstIssue = (e: { issues: { message: string }[] }, fallback: string) => e.issues[0]?.message ?? fallback

async function viewer() {
    const s = await requireSession()
    return { userId: s.user.id, workspace: await getCurrentWorkspaceFor(s.user.id) }
}

/** The page's refetch (same shape as the server render). */
export async function getKuraMemory(): Promise<ActionResult<KuraMemoryData>> {
    try {
        return ok(await kuraMemoryData(await viewer()))
    } catch (err) {
        return fail(err, "kura.memory.list")
    }
}

export async function addKuraMemory(input: AddMemoryInput): Promise<ActionResult<{ existed: boolean }>> {
    try {
        const v = await viewer()
        const parsed = addMemorySchema.safeParse(input)
        if (!parsed.success) return failWith("validation", firstIssue(parsed.error, "Check what Kura should remember."))
        const { existed } = await saveMemory(v, parsed.data)
        revalidatePath(ROUTES.settingsKuraMemory)
        return ok({ existed })
    } catch (err) {
        return fail(err, "kura.memory.add")
    }
}

export async function editKuraMemory(input: EditMemoryInput): Promise<ActionResult<null>> {
    try {
        const v = await viewer()
        const parsed = editMemorySchema.safeParse(input)
        if (!parsed.success) return failWith("validation", firstIssue(parsed.error, "Check what Kura should remember."))
        const { id, ...patch } = parsed.data
        await editMemory(v, id, patch)
        revalidatePath(ROUTES.settingsKuraMemory)
        return ok(null)
    } catch (err) {
        return fail(err, "kura.memory.edit")
    }
}

export async function forgetKuraMemory(input: { id: string }): Promise<ActionResult<null>> {
    try {
        const v = await viewer()
        const parsed = memoryIdSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That memory could not be found.")
        await forgetMemory(v, parsed.data.id)
        revalidatePath(ROUTES.settingsKuraMemory)
        return ok(null)
    } catch (err) {
        return fail(err, "kura.memory.forget")
    }
}
