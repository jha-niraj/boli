/**
 * The only way to deploy: `pnpm deploy:staging <app|all>` / `pnpm deploy:prod <app|all>`. A person runs these, never an
 * agent. Each guard below was paid for by a bad deploy in an earlier project.
 *
 * WHY THE ENV FILES ARE MOVED. `next build` reads `.env*` off disk, and under NODE_ENV=production `.env.local` OUTRANKS
 * `.env.production`, so a machine holding `.env.local` bakes http://localhost into the client bundle, where no runtime
 * variable can reach it. OpenNext also bundles those files into the Worker as fallbacks, so a stray `.env.production` ships
 * production's keys inside a staging build. So: every standard file is moved aside, the chosen one is staged as
 * `.env.production`, the build reads exactly that, and the originals come back in a `finally`. Keys that came from an env file
 * are also removed from this process, because `@next/env` never overrides a value that is already set.
 *
 * WHY THE TOP LEVEL OF wrangler IS STAGING. A bare `wrangler deploy` then cannot reach the live app.
 */
import { spawnSync } from 'child_process';
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'fs';
import { join } from 'path';
import { createInterface } from 'readline/promises';
import { ROOT, STANDARD_ENV_FILES, appDir, hostLabel, isPlaceholder, readEnv, restoreEnvFiles } from './env-files.mts';

type Target = 'staging' | 'prod';
const ENV_FILE: Record<Target, string> = { staging: '.env', prod: '.env.production' };

/** In deploy order: what others call goes first. */
const APPS: Record<string, { next: boolean; memory?: number; before?: string[]; stagingOnly?: boolean }> = {
    // Add every deployable here, in deploy order: what others call goes first.
    // boli-jobs (Workflows + the RateLimiter Durable Object) FIRST: main and admin bind to it (JOBS), and a service
    // binding to a Worker that does not exist yet fails their deploy. A plain Worker: no Next build, just wrangler.
    jobs: { next: false },
    admin: { next: true, memory: 4096 },
    main: { next: true },
    // The public site. Last: it only links to main, nothing calls it. ONE deployment (owner, 2026-12-21): the Worker
    // `boli-web-staging` is the live site, so `deploy:prod` skips it instead of making a second web Worker.
    web: { next: true, stagingOnly: true },
};

/*
 * WHAT TO DEPLOY (same words as gurukul's script):
 *   pnpm deploy:staging all                      every app, in deploy order
 *   pnpm deploy:staging next                     only the Next.js apps (admin, main, web)
 *   pnpm deploy:staging main web                 just these (any order - they run in deploy order)
 *   pnpm deploy:staging all --skip jobs          everything except these (`--skip jobs,web` works too)
 *   ... --dry-run                                print what would deploy, then stop
 */
const USAGE = `Usage: pnpm deploy:<staging|prod> <all | next | app ...> [--skip app ...] [--dry-run]
  apps: ${Object.keys(APPS).join(', ')}
  e.g.  pnpm deploy:staging all
        pnpm deploy:staging next
        pnpm deploy:staging main --dry-run`;
const target = process.argv[2] as Target;
const args = process.argv.slice(3);
const dryRun = args.includes('--dry-run');
const words = args.filter((w) => w !== '--dry-run').flatMap((w) => w.split(',')).map((w) => w.trim()).filter(Boolean);
const skipAt = words.indexOf('--skip');
const picks = skipAt === -1 ? words : words.slice(0, skipAt);
const skips = skipAt === -1 ? [] : words.slice(skipAt + 1);
const unknown = [...picks, ...skips].filter((w) => w !== 'all' && w !== 'next' && !(w in APPS));
if (!target || !(target in ENV_FILE) || picks.length === 0 || unknown.length || (skipAt !== -1 && skips.length === 0)) {
    if (unknown.length) console.error(`Not an app: ${unknown.join(', ')}\n`);
    console.error(USAGE);
    process.exit(1);
}
const wanted = new Set<string>(picks.filter((w) => w in APPS));
for (const a of Object.keys(APPS)) {
    if (picks.includes('all') || (picks.includes('next') && APPS[a]!.next)) wanted.add(a);
}
for (const a of skips) wanted.delete(a);
// A one-deployment app is never built for prod: say so and drop it, so `deploy:prod all` still runs the rest.
const singleTarget = target === 'prod' ? [...wanted].filter((a) => APPS[a]!.stagingOnly) : [];
for (const a of singleTarget) {
    wanted.delete(a);
    console.log(`[deploy] skipping ${a}: it has one deployment (boli-${a}-staging is the live one). Use \`pnpm deploy:staging ${a}\`.`);
}
// Always in APPS order (what others call goes first), whatever order they were typed in.
const chosen = Object.keys(APPS).filter((a) => wanted.has(a));
if (chosen.length === 0) {
    if (singleTarget.length) process.exit(0); // `deploy:prod web`: the line above said what to run instead
    console.error('Nothing left to deploy after --skip.');
    process.exit(1);
}
console.log(`[deploy] ${target}: ${chosen.join(', ')}${skips.length ? ` (skipped: ${skips.join(', ')})` : ''}`);
if (dryRun) process.exit(0);

function run(cmd: string, args: string[], cwd: string, env: NodeJS.ProcessEnv = process.env): void {
    const r = spawnSync(cmd, args, { cwd, env, stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed in ${cwd}`);
}
const git = (args: string[]) => spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' }).stdout.trim();

/** Anything here means this file must not be deployed, whatever else is true. */
function envProblems(app: string): string[] {
    const dir = appDir(app);
    // Without a pinned account, wrangler deploys to whichever account this machine is logged in to: on 2026-11-05 that
    // was another company's account.
    const config = ['wrangler.jsonc', 'wrangler.toml'].map((f) => join(dir, f)).find((f) => existsSync(f));
    if (!config || !/^\s*"?account_id"?\s*[:=]\s*"[0-9a-f]{32}"/m.test(readFileSync(config, 'utf8'))) {
        return [`${app}: no account_id in its wrangler file, so this could deploy to the wrong Cloudflare account`];
    }
    const file = join(dir, ENV_FILE[target]);
    if (!existsSync(file)) return [`${app}: ${ENV_FILE[target]} not found`];
    const env = readEnv(file);
    const out: string[] = [];
    const holes = [...env].filter(([, v]) => isPlaceholder(v)).map(([k]) => k);
    if (holes.length) out.push(`${app}: still to fill in: ${holes.join(', ')}`);
    const local = [...env].filter(([, v]) => /localhost|127\.0\.0\.1/.test(v)).map(([k]) => k);
    if (local.length) out.push(`${app}: points at localhost: ${local.join(', ')}`);
    if (target === 'prod' && existsSync(join(dir, '.env')) && env.has('DATABASE_URL') && env.get('DATABASE_URL') === readEnv(join(dir, '.env')).get('DATABASE_URL')) {
        out.push(`${app}: .env.production uses the STAGING database`);
    }
    return out;
}

const problems = chosen.flatMap(envProblems);
if (target === 'prod') {
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
    const dirty = git(['status', '--porcelain']).split('\n').filter(Boolean).length;
    const behind = git(['rev-list', '--count', 'HEAD..origin/main']);
    if (branch !== 'main') problems.push(`on "${branch}", not main`);
    if (dirty) problems.push(`${dirty} uncommitted change(s): what is not committed exists nowhere, so the next deploy silently reverts it`);
    if (behind && behind !== '0') problems.push(`${behind} commit(s) behind origin/main: deploying now undoes what was pushed`);
}
if (problems.length) {
    console.error(`\nREFUSING TO DEPLOY TO ${target.toUpperCase()}\n\n  - ${problems.join('\n  - ')}\n`);
    if (process.env.DEPLOY_ANYWAY !== '1' || problems.some((p) => /fill in|localhost|STAGING database|not found|account_id/.test(p))) process.exit(1);
    console.error('DEPLOY_ANYWAY=1: continuing past the git checks.\n');
}

if (target === 'prod') {
    // Typed, not y/n: a reflex keypress is exactly what this is here to stop.
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const typed = await rl.question(`Deploying to PRODUCTION: ${chosen.join(', ')}.\nType "prod" to continue: `);
    rl.close();
    if (typed.trim() !== 'prod') {
        console.error('Cancelled.');
        process.exit(1);
    }
}

function deploy(app: string): void {
    const cfg = APPS[app]!;
    const dir = appDir(app);
    const envFile = ENV_FILE[target];
    const hasEnv = existsSync(join(dir, envFile));
    const wranglerEnv = target === 'prod' ? ['--env', 'prod'] : [];
    const moved = STANDARD_ENV_FILES.filter((f) => existsSync(join(dir, f)));
    const fromFiles = new Set(moved.flatMap((f) => [...readEnv(join(dir, f)).keys()]));
    const secrets = join(dir, '.env.deploy-secrets');

    console.log(`\n[deploy] ${app} -> ${target}, from ${hasEnv ? envFile : 'no env file'}, database ${hostLabel(hasEnv ? readEnv(join(dir, envFile)).get('DATABASE_URL') : undefined)}`);
    if (hasEnv) {
        // Blank means "not set yet" (live payment keys): uploading an empty secret would read as set.
        const lines = [...readEnv(join(dir, envFile))].filter(([, v]) => v !== '').map(([k, v]) => `${k}="${v}"`);
        writeFileSync(secrets, `${lines.join('\n')}\n`, { mode: 0o600 });
    }
    moved.forEach((f) => renameSync(join(dir, f), join(dir, `${f}.deploy-bak`)));

    const onSignal = (signal: NodeJS.Signals) => {
        console.log(`\n[deploy] ${signal}: restoring env files before exiting`);
        restoreEnvFiles(app, console.log);
        rmSync(secrets, { force: true });
        process.exit(130);
    };
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);

    try {
        if (hasEnv) copyFileSync(join(dir, `${envFile}.deploy-bak`), join(dir, '.env.production'));
        const env: NodeJS.ProcessEnv = { ...process.env };
        for (const key of fromFiles) delete env[key];
        if (cfg.next) {
            env.NODE_OPTIONS = `--max-old-space-size=${cfg.memory ?? 6144}`;
            if (cfg.before) run(cfg.before[0]!, cfg.before.slice(1), dir, env);
            run('npx', ['opennextjs-cloudflare', 'build', ...wranglerEnv], dir, env);
        }
        run('npx', ['wrangler', 'deploy', ...wranglerEnv, ...(hasEnv ? ['--secrets-file', secrets] : [])], dir, env);
    } finally {
        // `finally`, so a failed build cannot leave the machine without its env files.
        rmSync(join(dir, '.env.production'), { force: true });
        rmSync(secrets, { force: true });
        restoreEnvFiles(app, () => {});
        process.removeListener('SIGINT', onSignal);
        process.removeListener('SIGTERM', onSignal);
        console.log(`[deploy] ${app}: env files restored`);
    }
}

for (const app of chosen) deploy(app);
console.log(`\n[deploy] ${target} done: ${chosen.join(', ')}`);
