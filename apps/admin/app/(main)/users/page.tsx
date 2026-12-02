import type { Metadata } from "next"
import { getAdminUsers } from "@/actions/admin.action"
import { getUsers, getUserStats } from "@/actions/user.action"
import { requireAdminPage } from "@/lib/admin-session"
import { adminCan } from "@/lib/permissions"
import { UsersClient } from "./_components/users-client"
import { USERS_PAGE_SIZE } from "./_components/users-query"

export const metadata: Metadata = { title: "People" }

/**
 * People: two header tabs, Users (everyone with an account) and Platform admins (the console team). The admins tab
 * shows only for an admin who can read admin management; its list is read here too so either tab paints at once.
 */
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
    const admin = await requireAdminPage("users")
    const canTeam = adminCan(admin, "admin_management", "read")
    const [list, stats, team, sp] = await Promise.all([
        getUsers(1, USERS_PAGE_SIZE),
        getUserStats(),
        canTeam ? getAdminUsers() : Promise.resolve(null),
        searchParams,
    ])
    return (
        <UsersClient
            initialList={list.success ? list.data : undefined}
            initialStats={stats.success ? stats.data : undefined}
            initialTeam={team?.success ? (team.data ?? []) : undefined}
            canTeam={canTeam}
            initialTab={sp.tab}
        />
    )
}
