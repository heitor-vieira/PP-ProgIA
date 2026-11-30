/**
 * Controlador principal do CodeGrid.
 * Conecta a interface HTML ao motor lógico (GameEngine) e ao renderizador (Renderer).
 */
document.addEventListener("DOMContentLoaded", () => {
  // Referências de UI
  const canvas = document.getElementById("game-canvas");
  const levelSelect = document.getElementById("level-select");
  const btnPrevLevel = document.getElementById("btn-prev-level");
  const btnNextLevel = document.getElementById("btn-next-level");
  const btnCreateLevel = document.getElementById("btn-create-level");
  const btnDeleteLevel = document.getElementById("btn-delete-level");
  const levelEditor = document.getElementById("level-editor");
  const levelForm = document.getElementById("level-form");
  const editorGrid = document.getElementById("editor-grid");
  const editorRows = document.getElementById("editor-rows");
  const editorCols = document.getElementById("editor-cols");
  const btnCloseEditor = document.getElementById("btn-close-editor");
  const btnCancelEditor = document.getElementById("btn-cancel-editor");
  const conceptBadge = document.getElementById("concept-badge");
  const levelTitle = document.getElementById("level-title");
  const levelObjective = document.getElementById("level-objective");
  const btnHint = document.getElementById("btn-hint");
  const hintBox = document.getElementById("hint-box");
  const levelHint = document.getElementById("level-hint");

  const btnRun = document.getElementById("btn-run");
  const btnStep = document.getElementById("btn-step");
  const btnReset = document.getElementById("btn-reset");
  const speedSelect = document.getElementById("speed-select");

  const commandPalette = document.getElementById("command-palette");
  const blockCounter = document.getElementById("block-counter");
  const btnClear = document.getElementById("btn-clear");
  const programQueueEl = document.getElementById("program-queue");
  const languageSelect = document.getElementById("language-select");
  const codeViewerEl = document.getElementById("code-viewer");
  const feedbackBox = document.getElementById("feedback-box");

  // Instâncias principais
  const renderer = new Renderer(canvas);
  const engine = new GameEngine();

  let customLevels = [];
  let allLevels = [...LEVELS];
  let currentLevelIndex = 0;
  let program = []; // Fila de comandos montada pelo jogador
  let editorMap = [];
  let selectedTile = 1;

  const commandLabels = {
    mover: { icon: "⬆", queueLabel: "mover()" },
    virar_esquerda: { icon: "↺", queueLabel: "virar_esquerda()" },
    virar_direita: { icon: "↻", queueLabel: "virar_direita()" }
  };

  // Configuração de transpilação visual por linguagem
  const languageConfig = {
    python: {
      commentPrefix: "#",
      header: [],
      footer: [],
      formatCommand: (cmd) => `${cmd}()`
    },
    java: {
      commentPrefix: "//",
      header: [
        "public class CodigoRobo {",
        "    public static void main(String[] args) {"
      ],
      footer: [
        "    }",
        "}"
      ],
      formatCommand: (cmd) => `        robo.${toCamelCase(cmd)}();`
    },
    cpp: {
      commentPrefix: "//",
      header: [
        "#include \"robo.h\"",
        "int main() {"
      ],
      footer: [
        "    return 0;",
        "}"
      ],
      formatCommand: (cmd) => `    robo.${cmd}();`
    }
  };

  function toCamelCase(snakeStr) {
    return snakeStr.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
  }

  // Inicializa seletor de fases
  function initLevelSelector() {
    levelSelect.innerHTML = "";
    allLevels.forEach((lvl, index) => {
      const option = document.createElement("option");
      option.value = index;
      option.textContent = lvl.id.toString().startsWith("custom-")
        ? `${lvl.titulo} (personalizada)`
        : lvl.titulo;
      levelSelect.appendChild(option);
    });
  }

  function loadCustomLevels() {
    let loadError = null;
    try {
      customLevels = CustomLevels.readAll();
    } catch (error) {
      customLevels = [];
      loadError = error;
    }

    allLevels = [...LEVELS, ...customLevels];
    initLevelSelector();
    return loadError;
  }

  // Carrega uma fase pelo índice
  function selectLevel(index) {
    if (index < 0 || index >= allLevels.length) return;

    currentLevelIndex = index;
    const level = allLevels[currentLevelIndex];

    levelSelect.value = String(currentLevelIndex);
    btnPrevLevel.disabled = currentLevelIndex === 0;
    btnNextLevel.disabled = currentLevelIndex === allLevels.length - 1;
    btnDeleteLevel.classList.toggle("hidden", !String(level.id).startsWith("custom-"));

    conceptBadge.textContent = level.conceito;
    levelTitle.textContent = level.titulo;
    levelObjective.textContent = level.objetivoTexto;
    levelHint.textContent = level.dica;
    hintBox.classList.add("hidden");

    // Habilita apenas os comandos permitidos na fase
    const cmdButtons = commandPalette.querySelectorAll(".cmd-btn");
    cmdButtons.forEach((btn) => {
      const cmd = btn.dataset.cmd;
      const allowed = level.comandosPermitidos.includes(cmd);
      btn.style.display = allowed ? "flex" : "none";
    });

    program = [];
    engine.loadLevel(level);
    setControlsDisabled(false);
    setFeedback("Pronto. Monte sua sequência de blocos e clique em <strong>Executar</strong>.", "idle");
    refreshAllViews();
  }

  // Atualiza fila visual, visor de código e canvas
  function refreshAllViews() {
    const state = engine.getState();
    renderProgramQueue(state.currentStepIndex);
    renderCodeViewer(state.currentStepIndex);
    updateBlockCounter();
    renderer.render(state);
  }

  function updateBlockCounter() {
    const limit = allLevels[currentLevelIndex].limiteBlocos;
    blockCounter.textContent = `${program.length} / ${limit} blocos`;
    blockCounter.classList.toggle("limit-reached", program.length >= limit);
  }

  function renderProgramQueue(activeIndex) {
    programQueueEl.innerHTML = "";

    if (program.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.className = "queue-empty";
      emptyLi.textContent = "Clique nos comandos acima para montar a sequência de instruções do robô.";
      programQueueEl.appendChild(emptyLi);
      return;
    }

    const isRunning = engine.status === "running";

    program.forEach((cmd, idx) => {
      const li = document.createElement("li");
      li.className = "queue-item";
      if (idx === activeIndex) {
        li.classList.add("active");
      }

      const leftDiv = document.createElement("div");
      leftDiv.className = "queue-item-left";

      const numSpan = document.createElement("span");
      numSpan.className = "step-num";
      numSpan.textContent = `${idx + 1}.`;

      const labelSpan = document.createElement("span");
      labelSpan.textContent = `${commandLabels[cmd].icon} ${commandLabels[cmd].queueLabel}`;

      leftDiv.appendChild(numSpan);
      leftDiv.appendChild(labelSpan);
      li.appendChild(leftDiv);

      if (!isRunning) {
        const removeBtn = document.createElement("button");
        removeBtn.className = "remove-block-btn";
        removeBtn.title = "Remover bloco";
        removeBtn.textContent = "✕";
        removeBtn.addEventListener("click", () => {
          program.splice(idx, 1);
          engine.reset();
          setFeedback("Bloco removido. Tabuleiro reiniciado.", "idle");
          refreshAllViews();
        });
        li.appendChild(removeBtn);
      }

      programQueueEl.appendChild(li);
    });
  }

  function createCodeLine(lineNumber, text, options = {}) {
    const lineDiv = document.createElement("div");
    lineDiv.className = "code-line";
    if (options.isComment) lineDiv.classList.add("comment");
    if (options.isActive) lineDiv.classList.add("active-line");

    const lineNum = document.createElement("span");
    lineNum.className = "line-num";
    lineNum.textContent = lineNumber !== null ? String(lineNumber) : "";

    const codeText = document.createElement("pre");
    codeText.style.margin = "0";
    codeText.style.fontFamily = "inherit";
    codeText.textContent = text;

    lineDiv.appendChild(lineNum);
    lineDiv.appendChild(codeText);
    return lineDiv;
  }

  function renderCodeViewer(activeIndex) {
    codeViewerEl.innerHTML = "";
    const langKey = languageSelect ? languageSelect.value : "python";
    const config = languageConfig[langKey] || languageConfig.python;

    let currentLineNum = 1;

    // Comentário inicial da fase
    codeViewerEl.appendChild(
      createCodeLine(currentLineNum++, `${config.commentPrefix} ${allLevels[currentLevelIndex].titulo}`, {
        isComment: true
      })
    );

    // Cabeçalho estrutural (ex: classe/main em Java ou main em C++)
    config.header.forEach((headerLine) => {
      codeViewerEl.appendChild(createCodeLine(currentLineNum++, headerLine));
    });

    // Corpo do algoritmo
    if (program.length === 0) {
      const indent = config.header.length > 0 ? "    ".repeat(config.header.length) : "";
      codeViewerEl.appendChild(
        createCodeLine(
          currentLineNum++,
          `${indent}${config.commentPrefix} Adicione blocos para gerar o código`,
          { isComment: true }
        )
      );
    } else {
      program.forEach((cmd, idx) => {
        const formattedCode = config.formatCommand(cmd);
        codeViewerEl.appendChild(
          createCodeLine(currentLineNum++, formattedCode, {
            isActive: idx === activeIndex
          })
        );
      });
    }

    // Fechamento de blocos (chaves / return)
    config.footer.forEach((footerLine) => {
      codeViewerEl.appendChild(createCodeLine(currentLineNum++, footerLine));
    });
  }

  function setFeedback(htmlMessage, type) {
    feedbackBox.innerHTML = htmlMessage;
    feedbackBox.className = `feedback-box status-${type}`;
  }

  function setControlsDisabled(disabled) {
    btnRun.disabled = disabled;
    btnStep.disabled = disabled;
    btnClear.disabled = disabled;
    levelSelect.disabled = disabled;
    btnPrevLevel.disabled = disabled || currentLevelIndex === 0;
    btnNextLevel.disabled = disabled || currentLevelIndex === allLevels.length - 1;

    commandPalette.querySelectorAll(".cmd-btn").forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  // Eventos: Adicionar comandos
  commandPalette.addEventListener("click", (event) => {
    const btn = event.target.closest(".cmd-btn");
    if (!btn || btn.disabled) return;

    const limit = allLevels[currentLevelIndex].limiteBlocos;
    if (program.length >= limit) {
      setFeedback(
        `Limite atingido: esta fase permite no máximo <strong>${limit} blocos</strong>. Tente otimizar sua rota!`,
        "error"
      );
      return;
    }

    if (engine.status !== "idle") {
      engine.reset();
    }

    program.push(btn.dataset.cmd);
    setFeedback("Bloco adicionado. Clique em <strong>Executar</strong> para testar.", "idle");
    refreshAllViews();
  });

  // Evento: Troca de linguagem de prévia (Python, Java, C++)
  if (languageSelect) {
    languageSelect.addEventListener("change", () => {
      renderCodeViewer(engine.getState().currentStepIndex);
    });
  }

  // Eventos: Limpar fila e Resetar tabuleiro
  btnClear.addEventListener("click", () => {
    program = [];
    engine.reset();
    setFeedback("Fila de comandos limpa.", "idle");
    refreshAllViews();
  });

  btnReset.addEventListener("click", () => {
    engine.reset();
    setControlsDisabled(false);
    setFeedback("Robô reposicionado no ponto inicial.", "idle");
    refreshAllViews();
  });

  // Evento: Executar algoritmo completo
  btnRun.addEventListener("click", async () => {
    const delayMs = Number(speedSelect.value) || 420;
    setControlsDisabled(true);

    await engine.run(program, delayMs, {
      onUpdate: (state, infoMsg) => {
        renderProgramQueue(state.currentStepIndex);
        renderCodeViewer(state.currentStepIndex);
        renderer.render(state);
        if (infoMsg) {
          setFeedback(infoMsg, "running");
        }
      },
      onComplete: (successMsg) => {
        setControlsDisabled(false);
        const hasNext = currentLevelIndex < allLevels.length - 1;
        const extra = hasNext
          ? " Avance para a próxima fase no topo da tela!"
          : " Você completou todas as fases!";
        setFeedback(`<strong>Sucesso!</strong> ${successMsg}${extra}`, "success");
      },
      onError: (errorMsg) => {
        setControlsDisabled(false);
        setFeedback(`<strong>Atenção:</strong> ${errorMsg}`, "error");
      }
    });
  });

  // Evento: Executar passo a passo
  btnStep.addEventListener("click", () => {
    engine.step(program, {
      onUpdate: (state, infoMsg) => {
        renderProgramQueue(state.currentStepIndex);
        renderCodeViewer(state.currentStepIndex);
        renderer.render(state);
        if (infoMsg) {
          setFeedback(infoMsg, "running");
        }
      },
      onComplete: (successMsg) => {
        setFeedback(`<strong>Sucesso!</strong> ${successMsg}`, "success");
      },
      onError: (errorMsg) => {
        setFeedback(`<strong>Atenção:</strong> ${errorMsg}`, "error");
      }
    });
  });

  // Eventos: Navegação entre fases e Dica
  levelSelect.addEventListener("change", (e) => {
    selectLevel(Number(e.target.value));
  });

  btnPrevLevel.addEventListener("click", () => {
    selectLevel(currentLevelIndex - 1);
  });

  btnNextLevel.addEventListener("click", () => {
    selectLevel(currentLevelIndex + 1);
  });

  btnHint.addEventListener("click", () => {
    hintBox.classList.toggle("hidden");
  });

  function createEditorGrid(rows, cols) {
    const grid = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: cols }, (_, col) =>
        row === 0 || col === 0 || row === rows - 1 || col === cols - 1 ? 1 : 0
      )
    );
    grid[1][1] = 2;
    grid[rows - 2][cols - 2] = 3;
    return grid;
  }

  function renderEditorGrid() {
    const rows = editorMap.length;
    const cols = editorMap[0].length;
    const tileLabels = {
      0: "Piso",
      1: "Parede",
      2: "Robô",
      3: "Portal",
      4: "Núcleo"
    };
    const tileSymbols = { 0: "", 1: "■", 2: "🤖", 3: "◎", 4: "◆" };

    editorGrid.innerHTML = "";
    editorGrid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    editorMap.forEach((row, rowIndex) => {
      row.forEach((tile, colIndex) => {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "editor-cell";
        cell.dataset.row = rowIndex;
        cell.dataset.col = colIndex;
        cell.dataset.tile = tile;
        cell.textContent = tileSymbols[tile];
        cell.setAttribute(
          "aria-label",
          `Linha ${rowIndex + 1}, coluna ${colIndex + 1}: ${tileLabels[tile]}`
        );
        editorGrid.appendChild(cell);
      });
    });
  }

  function showEditor() {
    editorMap = createEditorGrid(Number(editorRows.value), Number(editorCols.value));
    renderEditorGrid();
    levelEditor.classList.remove("hidden");
    btnCreateLevel.disabled = true;
    levelEditor.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function hideEditor() {
    levelEditor.classList.add("hidden");
    btnCreateLevel.disabled = false;
  }

  function resizeEditorGrid() {
    const rows = Number(editorRows.value);
    const cols = Number(editorCols.value);
    if (!Number.isInteger(rows) || !Number.isInteger(cols) || rows < 4 || rows > 12 || cols < 4 || cols > 12) {
      return;
    }

    const resized = createEditorGrid(rows, cols);
    const previousStart = editorMap.flatMap((row, rowIndex) =>
      row.map((tile, colIndex) => tile === 2 ? [rowIndex, colIndex] : null)
    ).find(Boolean);
    const previousGoal = editorMap.flatMap((row, rowIndex) =>
      row.map((tile, colIndex) => tile === 3 ? [rowIndex, colIndex] : null)
    ).find(Boolean);

    editorMap.forEach((row, rowIndex) => {
      row.forEach((tile, colIndex) => {
        if (rowIndex < rows && colIndex < cols && tile !== 2 && tile !== 3) {
          resized[rowIndex][colIndex] = tile;
        }
      });
    });

    if (previousStart && previousStart[0] < rows && previousStart[1] < cols) {
      resized[1][1] = 0;
      resized[previousStart[0]][previousStart[1]] = 2;
    }
    if (previousGoal && previousGoal[0] < rows && previousGoal[1] < cols) {
      resized[rows - 2][cols - 2] = 0;
      resized[previousGoal[0]][previousGoal[1]] = 3;
    }

    editorMap = resized;
    renderEditorGrid();
  }

  function setFeedbackText(message, type) {
    feedbackBox.textContent = message;
    feedbackBox.className = `feedback-box status-${type}`;
  }

  btnCreateLevel.addEventListener("click", showEditor);
  btnCloseEditor.addEventListener("click", hideEditor);
  btnCancelEditor.addEventListener("click", hideEditor);
  editorRows.addEventListener("change", resizeEditorGrid);
  editorCols.addEventListener("change", resizeEditorGrid);

  document.querySelectorAll(".tile-option").forEach((button) => {
    button.addEventListener("click", () => {
      selectedTile = Number(button.dataset.tile);
      document.querySelectorAll(".tile-option").forEach((option) => {
        const isSelected = option === button;
        option.classList.toggle("is-selected", isSelected);
        option.setAttribute("aria-pressed", String(isSelected));
      });
    });
  });

  editorGrid.addEventListener("click", (event) => {
    const cell = event.target.closest(".editor-cell");
    if (!cell) return;

    const row = Number(cell.dataset.row);
    const col = Number(cell.dataset.col);
    if (selectedTile === 2 || selectedTile === 3) {
      editorMap.forEach((cells, rowIndex) => {
        cells.forEach((tile, colIndex) => {
          if (tile === selectedTile) editorMap[rowIndex][colIndex] = 0;
        });
      });
    }
    editorMap[row][col] = selectedTile;
    renderEditorGrid();
  });

  levelForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const level = {
      titulo: document.getElementById("editor-title-input").value.trim(),
      conceito: document.getElementById("editor-concept-input").value.trim(),
      objetivoTexto: document.getElementById("editor-objective-input").value.trim(),
      dica: document.getElementById("editor-hint-input").value.trim(),
      grid: editorMap.map((row) => [...row]),
      direcaoInicial: document.getElementById("editor-direction").value,
      comandosPermitidos: ["mover", "virar_esquerda", "virar_direita"],
      limiteBlocos: Number(document.getElementById("editor-limit").value)
    };

    try {
      const savedLevel = CustomLevels.save(level);
      customLevels = CustomLevels.readAll();
      allLevels = [...LEVELS, ...customLevels];
      initLevelSelector();
      hideEditor();
      selectLevel(allLevels.findIndex((item) => item.id === savedLevel.id));
      setFeedbackText("Fase salva neste navegador e pronta para jogar.", "success");
    } catch (error) {
      setFeedbackText(`Não foi possível salvar a fase: ${error.message}`, "error");
    }
  });

  btnDeleteLevel.addEventListener("click", () => {
    const level = allLevels[currentLevelIndex];
    if (!level || !String(level.id).startsWith("custom-")) return;
    if (!window.confirm(`Excluir a fase "${level.titulo}" deste navegador?`)) return;

    try {
      CustomLevels.remove(level.id);
      customLevels = CustomLevels.readAll();
      allLevels = [...LEVELS, ...customLevels];
      initLevelSelector();
      selectLevel(Math.min(currentLevelIndex, allLevels.length - 1));
      setFeedbackText("Fase personalizada excluída.", "idle");
    } catch (error) {
      setFeedbackText(`Não foi possível excluir a fase: ${error.message}`, "error");
    }
  });

  // Inicialização
  const customLevelLoadError = loadCustomLevels();
  selectLevel(0);
  if (customLevelLoadError) {
    setFeedbackText(
      `Não foi possível carregar as fases personalizadas: ${customLevelLoadError.message}`,
      "error"
    );
  }
});