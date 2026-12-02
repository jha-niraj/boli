import "server-only"
import { readNotifyPrefsFor } from "@repo/jawaf/notify"
import type { JawafNotifyPrefs } from "@/types/jawaf"

/**
 * A person's Jawaf notification choices for one bot (Settings > Notifications) live in user_setting under
 * `jawaf.notify.<botId>`. The narrowing and the defaults are shared with the senders in @repo/jawaf/notify: owners get
 * every email until they switch one off; members with Jawaf access get none until they switch one on.
 */
export { defaultNotifyPrefs, notifyKey } from "@repo/jawaf/notify"

/** The stored choices, or the defaults for the person's role when they never saved any. Read only. */
export async function readNotifyPrefs(userId: string, bot: { id: string; workspaceId: string }): Promise<JawafNotifyPrefs> {
    return readNotifyPrefsFor(userId, bot)
}
