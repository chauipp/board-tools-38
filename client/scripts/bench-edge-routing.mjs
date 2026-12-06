import assert from "node:assert/strict";
import { cpus, release } from "node:os";
import { performance } from "node:perf_hooks";
import { parseArgs } from "node:util";
import * as routing from "../src/lib/edge-routing.js";
import { makeRoutingCorpus } from "../src/lib/edge-routing-fixtures.test-support.js";

const { values: { engine, runs: runsArg } } = parseArgs({
  options: {
    engine: { type: "string", default: "legacy" },
    runs: { type: "string", default: "20" }
  }
});
const runs = Number(runsArg);
assert.ok(Number.isSafeInteger(runs) && runs > 0, "--runs must be a positive integer");
assert.ok(engine === "legacy" || engine === "soft", "--engine must be legacy or soft");
if (engine === "soft") {
  assert.equal(typeof routing.buildLegacyEdgeRoutes, "function", "Soft engine is not integrated yet");
}

const warmupRuns = 5;
const dragDistance = 8;
const build = engine === "legacy"
  ? routing.buildLegacyEdgeRoutes ?? routing.buildEdgeRoutes
  : routing.buildEdgeRoutes;

function closestToCenter(nodes) {
  const x = (Math.min(...nodes.map((n) => n.x)) + Math.max(...nodes.map((n) => n.x + n.w))) / 2;
  const y = (Math.min(...nodes.map((n) => n.y)) + Math.max(...nodes.map((n) => n.y + n.h))) / 2;
  const distance = (n) => Math.hypot(n.x + n.w / 2 - x, n.y + n.h / 2 - y);
  return nodes.reduce((best, node) => distance(node) < distance(best) ? node : best);
}

function measure(board, dragNode) {
  const nodes = new Map(board.nodes.map((n) => [n.id, n]));
  const groups = new Map(board.groups.map((g) => [g.id, g]));
  const sizeOf = (id) => nodes.get(id);
  const samples = [];
  let fallbackCount = null; // The legacy router does not report fallback separately.

  for (let run = -warmupRuns; run < runs; run++) {
    if (dragNode) {
      nodes.set(dragNode.id, { ...dragNode, x: dragNode.x + (run % 2 === 0 ? dragDistance : 0) });
    }
    const start = performance.now();
    const routes = build(board.edges, nodes, groups, sizeOf);
    const elapsed = performance.now() - start;
    assert.equal(routes.size, board.edges.length);
    if (run < 0) continue;
    samples.push(elapsed);
    if (engine === "soft") {
      const fallbacks = [...routes.values()].filter((route) => !route.segments).length;
      fallbackCount = Math.max(fallbackCount ?? 0, fallbacks);
    }
  }

  samples.sort((a, b) => a - b);
  const middle = Math.floor(samples.length / 2);
  return {
    medianMs: (samples[middle] + samples[Math.ceil(samples.length / 2) - 1]) / 2,
    p95Ms: samples[Math.ceil(samples.length * 0.95) - 1],
    fallbackCount
  };
}

const cases = Object.entries(makeRoutingCorpus()).map(([name, board]) => {
  const node = closestToCenter(board.nodes);
  return {
    name,
    nodeCount: board.nodes.length,
    edgeCount: board.edges.length,
    full: measure(board),
    drag: { nodeId: node.id, ...measure(board, node) }
  };
});

console.log(JSON.stringify({
  engine,
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  osRelease: release(),
  cpu: cpus()[0]?.model,
  warmupRuns,
  runs,
  dragDistance,
  cases
}, null, 2));
