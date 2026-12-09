#!/usr/bin/env node
/**
 * graph-check — keeps graphify/graph.json honest against the real import graph.
 *
 *   node scripts/graph-check.mjs          check only (CI / end of every slice)
 *   node scripts/graph-check.mjs --write  sync nodes/edges from code, keeping curated
 *                                         node descriptions; then re-check
 *
 * Checks: every src file has a node, every relative import has an edge (and vice versa),
 * no import cycles, layer rules and forbidden imports/patterns from graphify/rules.json.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GRAPH = join(ROOT, 'graphify', 'graph.json');
const RULES = JSON.parse(readFileSync(join(ROOT, 'graphify', 'rules.json'), 'utf8'));
const WRITE = process.argv.includes('--write');

const toPosix = (p) => p.split('\\').join('/');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('.d.ts')) out.push(toPosix(relative(ROOT, full)));
  }
  return out.sort();
}

// clause may span lines ({ a,\n b }) but never crosses a statement end (;)
const IMPORT_RE = /^\s*(import|export)\s+(type\s+)?([^;]*?)\s+from\s+['"](\.{1,2}\/[^'"]+)['"]/gm;

function importsOf(file) {
  const src = readFileSync(join(ROOT, file), 'utf8');
  const res = [];
  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[4];
    if (!/\.(ts|tsx)$/.test(spec)) continue;
    const target = posix.normalize(posix.join(posix.dirname(file), spec));
    const clause = m[3];
    const typeOnly = !!m[2] || (/^\{[\s\S]*\}$/.test(clause.trim()) && clause.replace(/[{}\s]/g, '').split(',').filter(Boolean).every((s) => s.startsWith('type')));
    res.push({ target, typeOnly });
  }
  // merge duplicates (value import wins)
  const map = new Map();
  for (const r of res) map.set(r.target, map.has(r.target) ? { target: r.target, typeOnly: map.get(r.target).typeOnly && r.typeOnly } : r);
  return { src, imports: [...map.values()] };
}

function layerOf(file) {
  for (const [layer, prefixes] of Object.entries(RULES.layers)) if (prefixes.some((p) => file.startsWith(p))) return layer;
  return null;
}

function inferType(file) {
  if (file.startsWith('src/ui/features/') && /Screen\.tsx$/.test(file)) return 'screen';
  if (file.startsWith('src/ui/state/')) return 'store';
  if (file.startsWith('src/ui/') || file.startsWith('src/motion/') || file === 'src/main.tsx') return 'component';
  if (file.startsWith('src/core/')) return 'formula';
  if (file.startsWith('src/domain/migrations/')) return 'migration';
  if (file.startsWith('src/domain/')) return 'domain_service';
  return 'adapter';
}

function inferRelation(to, typeOnly) {
  for (const r of RULES.relationInference) {
    const hit = (r.toExact && r.toExact === to) || (r.toPrefix && to.startsWith(r.toPrefix));
    if (hit && (!r.valueImportOnly || !typeOnly)) return r.relation;
  }
  return 'DEPENDS_ON';
}

// ── collect real graph ──
const files = walk(join(ROOT, 'src'));
const real = new Map(); // file -> { src, imports }
for (const f of files) real.set(f, importsOf(f));

const errors = [];
const warnings = [];

// ── sync (optional) ──
let graph = existsSync(GRAPH) ? JSON.parse(readFileSync(GRAPH, 'utf8')) : { version: 1, nodes: [], edges: [] };
if (WRITE) {
  const prev = new Map(graph.nodes.map((n) => [n.id, n]));
  graph.nodes = files.map((f) => {
    const p = prev.get(f);
    return { id: f, type: p?.type ?? inferType(f), layer: layerOf(f), label: p?.label ?? posix.basename(f).replace(/\.(tsx?)$/, ''), description: p?.description ?? 'TODO: describe' };
  });
  graph.edges = [];
  for (const [from, { imports }] of real) for (const { target, typeOnly } of imports) graph.edges.push({ from, to: target, relation: inferRelation(target, typeOnly), typeOnly });
  graph.edges.sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to));
  graph.updated = new Date().toISOString().slice(0, 10);
  writeFileSync(GRAPH, JSON.stringify(graph, null, 2) + '\n');
  console.log(`graph.json synced: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
}

// ── node / edge drift ──
const nodeIds = new Set(graph.nodes.map((n) => n.id));
for (const f of files) if (!nodeIds.has(f)) errors.push(`MISSING_NODE  ${f} ไม่มี node ใน graph.json`);
for (const n of graph.nodes) {
  if (!files.includes(n.id)) errors.push(`STALE_NODE    ${n.id} ไม่มีไฟล์จริงแล้ว`);
  if (!n.description || n.description.startsWith('TODO')) warnings.push(`NO_DESC       ${n.id}`);
}
const edgeKey = (a, b) => `${a} -> ${b}`;
const declared = new Map(graph.edges.map((e) => [edgeKey(e.from, e.to), e]));
for (const [from, { imports }] of real) {
  for (const { target, typeOnly } of imports) {
    const e = declared.get(edgeKey(from, target));
    if (!e) errors.push(`MISSING_EDGE  ${edgeKey(from, target)}`);
    else if (e.relation !== inferRelation(target, typeOnly)) errors.push(`WRONG_REL     ${edgeKey(from, target)} ควรเป็น ${inferRelation(target, typeOnly)} (มี ${e.relation})`);
    if (!files.includes(target)) errors.push(`BROKEN_IMPORT ${edgeKey(from, target)}`);
  }
}
for (const e of graph.edges) {
  if (!real.get(e.from)?.imports.some((i) => i.target === e.to)) errors.push(`STALE_EDGE    ${edgeKey(e.from, e.to)} ไม่มี import จริง`);
}

// ── layer rules ──
for (const [from, { src, imports }] of real) {
  const lf = layerOf(from);
  for (const { target, typeOnly } of imports) {
    const lt = layerOf(target);
    if (lf && lt && lf !== lt && !(RULES.allowedImports[lf] ?? []).includes(lt)) errors.push(`LAYER         ${from} (${lf}) → ${target} (${lt}) ไม่ได้รับอนุญาต`);
    for (const rule of RULES.forbiddenImports) {
      if (!from.startsWith(rule.from)) continue;
      if (!rule.to.some((t) => target.startsWith(t))) continue;
      if (rule.allowTypeOnly && typeOnly) continue;
      errors.push(`${rule.id.padEnd(13)} ${from} → ${target}: ${rule.message}`);
    }
  }
  for (const rule of RULES.forbiddenPatterns) {
    if (from.startsWith(rule.files) && new RegExp(rule.pattern).test(src)) errors.push(`${rule.id.padEnd(13)} ${from}: ${rule.message}`);
  }
}

// ── cycles (value imports only matter at runtime, but we forbid all) ──
if (RULES.noCycles) {
  const state = new Map();
  const stack = [];
  const visit = (f) => {
    state.set(f, 1);
    stack.push(f);
    for (const { target } of real.get(f)?.imports ?? []) {
      if (state.get(target) === 1) errors.push(`CYCLE         ${[...stack.slice(stack.indexOf(target)), target].join(' → ')}`);
      else if (!state.has(target) && real.has(target)) visit(target);
    }
    stack.pop();
    state.set(f, 2);
  };
  for (const f of files) if (!state.has(f)) visit(f);
}

for (const w of warnings) console.log(`warn  ${w}`);
for (const e of errors) console.log(`FAIL  ${e}`);
console.log(`\ngraph-check: ${files.length} files · ${graph.edges.length} edges · ${errors.length} error(s) · ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
