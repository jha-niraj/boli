// Re-embed every stored chunk of one bot with the CURRENT embedding provider (JAWAF_EMBED_PROVIDER), from the text
// already in jawaf_chunk - no re-scrape, no Firecrawl spend. Use it once after switching providers (the Mac's quantised
// bge-m3 GGUF -> Workers AI @cf/baai/bge-m3): vectors from two copies of the model do not mix well in one index.
//
// The text embedded matches the indexer (packages/jawaf/src/indexer.ts): "heading\ntext" (or text alone), and for a
// Q&A chunk only the question it was stored for ("Q: <ask>\nA: ..." -> "<ask>").
//
//   cd apps/main && ../../packages/db/node_modules/.bin/dotenv -e .env.local -- \
//     ../../packages/db/node_modules/.bin/tsx --conditions=react-server ../../ml/jawaf-eval/reembed.mts --slug eval-gurukulhq [--apply]
//
// Previews by default (counts only); writes only with --apply. Idempotent: running it twice re-embeds the same text.
// Prints the target database host label and counts, never a secret.
import { asc, db, eq } from "../../packages/db/src/index"
import { jawafBot, jawafChunk } from "../../packages/db/src/schema/index"
import { embed, embedProvider } from "../../packages/jawaf/src/embed"

const arg = (name: string) => {
    const i = process.argv.indexOf(`--${name}`)
    return i > 0 ? process.argv[i + 1] : undefined
}
const slug = arg("slug")
const apply = process.argv.includes("--apply")
if (!slug) throw new Error("Pass --slug <bot slug>")

const host = (() => {
    try {
        return new URL((process.env.DATABASE_URL ?? "").replace(/^["']|["']$/g, "")).hostname.split(".")[0]
    } catch {
        return "(none)"
    }
})()
console.log(`Target database: ${host}`)
console.log(`Embedding provider: ${embedProvider()}`)

const [bot] = await db.select({ id: jawafBot.id, name: jawafBot.name }).from(jawafBot).where(eq(jawafBot.slug, slug))
if (!bot) throw new Error(`No bot with slug ${slug}`)

const rows = await db
    .select({ id: jawafChunk.id, kind: jawafChunk.originKind, heading: jawafChunk.heading, text: jawafChunk.text })
    .from(jawafChunk)
    .where(eq(jawafChunk.botId, bot.id))
    .orderBy(asc(jawafChunk.id))
console.log(`${bot.name} (${slug}): ${rows.length} chunks`)

const inputOf = (r: (typeof rows)[number]) => {
    if (r.kind === "qa") {
        const m = /^Q: ([\s\S]*?)\nA: /.exec(r.text)
        if (m?.[1]) return m[1]
    }
    return r.heading ? `${r.heading}\n${r.text}` : r.text
}

if (!apply) {
    const sample = rows[0]
    console.log("Preview only. Sample input:", sample ? JSON.stringify(inputOf(sample).slice(0, 120)) : "(none)")
    console.log("Run again with --apply to re-embed.")
    process.exit(0)
}

const BATCH = 32
let done = 0
const started = Date.now()
for (let i = 0; i < rows.length; i += BATCH) {
    const part = rows.slice(i, i + BATCH)
    const vectors = await embed(part.map(inputOf))
    await db.batch(
        part.map((r, j) =>
            db.update(jawafChunk).set({ embedding: vectors[j]! }).where(eq(jawafChunk.id, r.id)),
        ) as [ReturnType<typeof db.update>, ...ReturnType<typeof db.update>[]],
    )
    done += part.length
    process.stdout.write(`\r  re-embedded ${done} of ${rows.length}`)
}
console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)}s.`)
