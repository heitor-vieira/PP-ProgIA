const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const engineSource = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");

function createEngine() {
  const context = vm.createContext({ setTimeout, clearTimeout });
  vm.runInContext(engineSource, context);
  return vm.runInContext("new GameEngine()", context);
}

test("expands repeat blocks and maps runtime instructions to source lines", () => {
  const engine = createEngine();
  const compiled = engine.compileProgram([
    "virar_direita",
    { type: "repeat", count: 2, body: ["mover", "mover"] },
    "virar_esquerda"
  ]);

  assert.deepEqual(Array.from(compiled.commands), [
    "virar_direita",
    "mover",
    "mover",
    "mover",
    "mover",
    "virar_esquerda"
  ]);
  assert.deepEqual(
    Array.from(
      compiled.sources,
      ({ topIndex, bodyIndex, codeLine }) => [topIndex, bodyIndex, codeLine]
    ),
    [
      [0, null, 0],
      [1, 0, 2],
      [1, 1, 3],
      [1, 0, 2],
      [1, 1, 3],
      [2, null, 4]
    ]
  );
});

test("rejects empty, nested, and out-of-range repeat blocks", () => {
  const engine = createEngine();

  assert.throws(
    () => engine.compileProgram([{ type: "repeat", count: 2, body: [] }]),
    /Adicione comandos/
  );
  assert.throws(
    () => engine.compileProgram([{ type: "repeat", count: 11, body: ["mover"] }]),
    /2 a 10/
  );
  assert.throws(
    () => engine.compileProgram([
      { type: "repeat", count: 2, body: [{ type: "repeat", count: 2, body: ["mover"] }] }
    ]),
    /comando inválido/
  );
});

test("executes every expanded instruction until the goal is reached", async () => {
  const engine = createEngine();
  engine.loadLevel({
    grid: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 2, 0, 0, 0, 0, 3, 1],
      [1, 1, 1, 1, 1, 1, 1, 1]
    ],
    direcaoInicial: "LESTE"
  });
  const { commands } = engine.compileProgram([
    { type: "repeat", count: 5, body: ["mover"] }
  ]);
  const completion = new Promise((resolve, reject) => {
    engine.run(commands, 0, {
      onUpdate() {},
      onComplete: resolve,
      onError: reject
    });
  });

  const message = await completion;
  assert.match(message, /5 instruções/);
  assert.equal(engine.status, "success");
  assert.equal(engine.robot.col, 6);
});
