"use client"

import * as React from "react"
import { Shield, ShieldCheck, UserCog, Users } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import type { StatBandItem } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { getAdminUsers } from "@/actions/admin.action"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { TABLE_CARD, TABLE_EDGES } from "@/components/table-card"
import { formatAdminRole } from "@/lib/permissions"
import type { AdminUser } from "@/types/admin"
import { formatDate, PersonAvatar, Pill, StatusDot } from "./admin-bits"
import { AdminSheet } from "./admin-sheet"

/** The admin team for a `useQuery` under `ADMIN_KEYS.team` (shared by the Admins page and the People > Platform admins tab). */
export async function fetchTeam(): Promise<AdminUser[]> {
    const r = await getAdminUsers()
    if (!r.success) throw new Error(r.error ?? "Could not load the team")
    return r.data ?? []
}

/** The four team counts, as StatBand cells (no invitations - the Admins page adds its own fourth cell). */
export function teamStatItems(admins: AdminUser[]): StatBandItem[] {
    return [
        { icon: Users, label: "Admins", value: admins.length },
        { icon: ShieldCheck, label: "Active", value: admins.filter((a) => a.status === "ACTIVE").length, hint: `of ${admins.length}` },
        { icon: Shield, label: "Super admins", value: admins.filter((a) => a.adminRole === "SUPER_ADMIN").length },
        { icon: UserCog, label: "Team members", value: admins.filter((a) => a.adminRole !== "SUPER_ADMIN").length },
    ]
}

/**
 * The platform admins as a bounded table (about 14 rows, then it scrolls inside) with the keep-open admin sheet: a
 * press on another row swaps the sheet. One component for the Admins page's Team tab and People > Platform admins.
 */
export function AdminTeamTable({ admins }: { admins: AdminUser[] }) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null)
    const [sheetOpen, setSheetOpen] = React.useState(false)
    const selected = admins.find((a) => a.id === selectedId) ?? null

    return (
        <>
            {admins.length === 0 ? (
                <BoliEmpty kind="keys" framed title="No admins yet" description="Invite someone to help run the console." />
            ) : (
                <ScrollArea orientation="both" className={TABLE_CARD} viewportClassName="max-h-[48rem]">
                    <div className={`min-w-[44rem] ${TABLE_EDGES}`}>
                        <Table scroller="parent">
                            <TableHeader sticky>
                                <TableRow>
                                    <TableHead>Admin</TableHead>
                                    <TableHead>Role</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Last sign-in</TableHead>
                                    <TableHead pin="end" className="w-24 text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {admins.map((a) => (
                                    <TableRow
                                        key={a.id}
                                        data-sheet-keep-open=""
                                        data-state={sheetOpen && selectedId === a.id ? "selected" : undefined}
                                        onClick={() => { setSelectedId(a.id); setSheetOpen(true) }}
                                        className="cursor-pointer"
                                    >
                                        <TableCell>
                                            <div className="flex min-w-0 items-center gap-3">
                                                <PersonAvatar name={a.name} email={a.email} image={a.image} />
                                                <div className="min-w-0">
                                                    <p className="truncate text-sm font-medium text-neutral-900 dark:text-white">{a.name || "No name"}</p>
                                                    <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">{a.email}</p>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell><Pill>{formatAdminRole(a.adminRole)}</Pill></TableCell>
                                        <TableCell><StatusDot status={a.status} /></TableCell>
                                        <TableCell className="text-neutral-600 dark:text-neutral-400">{a.lastLoginAt ? formatDate(a.lastLoginAt, true) : "Never"}</TableCell>
                                        <TableCell pin="end" className="text-right">
                                            <Button size="sm" variant="outline" className="cursor-pointer rounded-xl" data-sheet-keep-open=""
                                                onClick={(e) => { e.stopPropagation(); setSelectedId(a.id); setSheetOpen(true) }}>
                                                Manage
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </ScrollArea>
            )}

            <AdminSheet
                admin={selected}
                open={sheetOpen && !!selected}
                onOpenChange={setSheetOpen}
                onExitComplete={() => setSelectedId(null)}
            />
        </>
    )
}
