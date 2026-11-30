/**
 * Persistência e validação das fases criadas no navegador.
 */
const CustomLevels = (() => {
  const STORAGE_KEY = "codegrid.customLevels";
  const validDirections = ["NORTE", "LESTE", "SUL", "OESTE"];
  const validCommands = ["mover", "virar_esquerda", "virar_direita", "repita"];

  function validate(level) {
    if (!level || typeof level !== "object") {
      throw new Error("Os dados da fase são inválidos.");
    }
    if (level.id !== undefined &&
        (typeof level.id !== "string" || !level.id.startsWith("custom-"))) {
      throw new Error("O identificador da fase personalizada é inválido.");
    }

    for (const [field, label] of [
      ["titulo", "Nome"],
      ["conceito", "Conceito"],
      ["objetivoTexto", "Objetivo"],
      ["dica", "Dica"]
    ]) {
      if (typeof level[field] !== "string" || !level[field].trim()) {
        throw new Error(`Preencha o campo ${label.toLowerCase()}.`);
      }
    }

    const { grid } = level;
    if (!Array.isArray(grid) || grid.length < 4 || grid.length > 12) {
      throw new Error("O tabuleiro deve ter entre 4 e 12 linhas.");
    }

    const cols = Array.isArray(grid[0]) ? grid[0].length : 0;
    if (cols < 4 || cols > 12 || grid.some((row) => !Array.isArray(row) || row.length !== cols)) {
      throw new Error("O tabuleiro deve ser retangular e ter entre 4 e 12 colunas.");
    }

    const tileCounts = new Map([[2, 0], [3, 0]]);
    for (const row of grid) {
      for (const tile of row) {
        if (!Number.isInteger(tile) || tile < 0 || tile > 4) {
          throw new Error("O tabuleiro contém uma peça inválida.");
        }
        if (tileCounts.has(tile)) tileCounts.set(tile, tileCounts.get(tile) + 1);
      }
    }

    if (tileCounts.get(2) !== 1) {
      throw new Error("O tabuleiro precisa ter exatamente um robô.");
    }
    if (tileCounts.get(3) !== 1) {
      throw new Error("O tabuleiro precisa ter exatamente um portal.");
    }
    if (!validDirections.includes(level.direcaoInicial)) {
      throw new Error("Selecione uma direção inicial válida.");
    }
    if (!Array.isArray(level.comandosPermitidos) ||
        level.comandosPermitidos.length === 0 ||
        level.comandosPermitidos.some((command) => !validCommands.includes(command))) {
      throw new Error("A lista de comandos permitidos é inválida.");
    }
    if (!Number.isInteger(level.limiteBlocos) || level.limiteBlocos < 1 || level.limiteBlocos > 100) {
      throw new Error("O limite deve ser um número entre 1 e 100.");
    }

    return level;
  }

  function readAll() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) return [];

    let levels;
    try {
      levels = JSON.parse(stored);
    } catch {
      throw new Error("Os dados salvos das fases personalizadas estão corrompidos.");
    }

    if (!Array.isArray(levels)) {
      throw new Error("Os dados salvos das fases personalizadas estão inválidos.");
    }

    levels.forEach((level) => {
      validate(level);
      if (typeof level.id !== "string") {
        throw new Error("Uma fase personalizada salva não tem identificador válido.");
      }
    });
    return levels;
  }

  function save(level) {
    validate(level);
    const levels = readAll();
    const savedLevel = {
      ...level,
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...levels, savedLevel]));
    return savedLevel;
  }

  function remove(id) {
    const levels = readAll();
    const updatedLevels = levels.filter((level) => level.id !== id);
    if (updatedLevels.length === levels.length) {
      throw new Error("A fase personalizada selecionada não foi encontrada.");
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedLevels));
  }

  return { readAll, save, remove, validate };
})();
