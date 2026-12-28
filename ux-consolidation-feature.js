/* Compasso · Consolidação da experiência e hierarquia visual */
const uxModel = globalThis.CompassoUxModel;
const UX_MODE_KEY = "compasso.ux.mode.v1";
let uxMode = uxModel.mode(localStorage.getItem(UX_MODE_KEY));
const uxRuntime = { selected: null, ritualChoice: null, ritualInitialValue: "" };
function uxInstall() {
  settingsMenu.insertAdjacentHTML(
    "beforeend",
    `<div class="ux-mode-row"><strong>Modo da interface</strong><div class="ux-mode-tabs"><button type="button" data-ux-mode="essential">Padrão</button><button type="button" data-ux-mode="advanced">Avançado</button></div></div>`,
  );
  document.body.insertAdjacentHTML(
    "beforeend",
    `<dialog id="uxExecutionDialog" class="ux-execution-dialog"><form method="dialog"><div class="today-dialog-head"><div><div class="eyebrow">Uma entrada para executar</div><h2 id="uxExecutionTitle">Como você quer começar?</h2></div><button class="quiet-btn" value="cancel">Fechar</button></div><div id="uxExecutionBody" class="ux-execution-body"></div></form></dialog>`,
  );
}
function uxApplyMode() {
  document
    .querySelectorAll("[data-ux-mode]")
    .forEach((b) => {
      const active = b.dataset.uxMode === uxMode;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
  document.querySelectorAll(".sidebar .nav-item").forEach((b) => {
    const level = b.dataset.uxLevel || "essential";
    b.classList.toggle("ux-nav-hidden", !uxModel.visible(level, uxMode));
  });
}
function uxEnhanceCard(card) {
  const actions = card.querySelector(".card-actions");
  if (!actions || actions.classList.contains("ux-card-actions")) return;
  const edit = card.querySelector("[data-edit]");
  if (!edit) return;
  const ref = edit.dataset.edit;
  const [domain] = ref.split(":");
  const existing = Array.from(actions.querySelectorAll(":scope > button"));
  const notebookBtn = existing.find((b) => b.dataset.openNotebook);
  const menu = document.createElement("div");
  menu.className = "ux-menu";
  existing
    .filter(
      (b) =>
        b !== notebookBtn &&
        uxModel.actionRole(b.dataset) !== "execute",
    )
    .forEach((b) => {
      b.className = "ux-menu-item";
      menu.appendChild(b);
    });
  actions.innerHTML = "";
  actions.classList.add("ux-card-actions");
  actions.insertAdjacentHTML(
    "beforeend",
    `<button type="button" class="ux-btn ux-execute" data-ux-execute="${ref}">▶ ${domain === "goal" ? "Executar" : "Focar"}</button>`,
  );
  if (notebookBtn) {
    notebookBtn.className = "ux-btn ux-notebook";
    actions.appendChild(notebookBtn);
  }
  actions.insertAdjacentHTML(
    "beforeend",
    '<button type="button" class="ux-btn ux-more" data-ux-more aria-label="Mais opções" title="Mais opções">•••</button>',
  );
  if (!menu.children.length)
    menu.innerHTML = '<div class="ux-empty">Nenhuma opção adicional.</div>';
  actions.appendChild(menu);
}
function uxEnhanceGrid(domain) {
  document.querySelectorAll(`#${domain}Grid .item-card`).forEach(uxEnhanceCard);
}
CompassoFeatures.register("ux-consolidation", {
  order: 1000,
  afterGrid: uxEnhanceGrid,
  afterRender: uxApplyMode,
});
function uxOpenExecution(domain, itemId) {
  const item = state.data[domain]?.find((x) => x.id === itemId);
  if (!item) return;
  uxRuntime.selected = { domain, itemId };
  uxRuntime.ritualChoice = item.ritualId ? { ritualId: item.ritualId, provenance: "linked" } : { ritualId: "", provenance: "none" };
  uxRuntime.ritualInitialValue = uxRuntime.ritualChoice.ritualId;
  uxExecutionDialog.dataset.ritualId = uxRuntime.ritualChoice.ritualId;
  uxExecutionDialog.dataset.ritualProvenance = uxRuntime.ritualChoice.provenance;
  uxExecutionTitle.textContent = item.title;
  const canSession = ["reading", "study"].includes(domain);
  const minimum = item.minimumVersion;
  const contingencies = (item.contingencies || []).filter((x) => x.enabled);
  const rituals = (state.data.ritualTemplates || []).filter((x) => !x.archived);
  const ritualBlock = `<details class="ux-ritual-disclosure"${uxRuntime.ritualChoice.ritualId ? " open" : ""}><summary>Ritual desta execução (opcional)</summary><label class="ux-empty"><select id="uxExecutionRitual"><option value="">Sem ritual</option>${rituals.map((r) => `<option value="${r.id}" ${r.id === uxRuntime.ritualChoice.ritualId ? "selected" : ""}>${escapeHtml(r.name)}</option>`).join("")}</select><span>Aplicado apenas a esta sessão.</span></label></details>`;
  uxExecutionBody.innerHTML = `${canSession ? `<button type="button" class="ux-execution-option ux-ideal" data-ux-run="quick-direct"><span class="mark">▶</span><span><strong>Iniciar foco agora</strong><span>Começa o cronômetro em 1 clique e atualiza o progresso ao encerrar.</span></span></button><button type="button" class="ux-execution-option ux-minimum" data-ux-run="start-small"><span class="mark">5m</span><span><strong>Começar pequeno (5 min)</strong><span>Bloco curto sem pressão para quebrar a inércia inicial.</span></span></button>` : ""}${minimum && canSession ? `<button type="button" class="ux-execution-option ux-minimum" data-ux-run="minimum"><span class="mark">M</span><span><strong>Versão mínima</strong><span>${escapeHtml(minimum.description || "Executar o menor passo útil")}${minimum.estimatedMinutes ? ` · ${minimum.estimatedMinutes} min` : ""}.</span></span></button>` : ""}${contingencies.map((c) => `<button type="button" class="ux-execution-option ux-planb" data-ux-run="contingency:${c.id}"><span class="mark">B</span><span><strong>Contingência aplicável</strong><span>Se ${escapeHtml(c.condition)}, então ${escapeHtml(c.response)}.</span></span></button>`).join("")}<button type="button" class="ux-execution-option ux-deep" data-ux-run="deep"><span class="mark">D</span><span><strong>Deep Work</strong><span>Tela focada, distrações, encerramento e atualização de progresso.</span></span></button>${ritualBlock}${canSession ? `<button type="button" class="quiet-btn" data-ux-run="ideal">Ajustar intenção e detalhes antes de começar →</button>` : ""}`;
  const ritualSelect = document.getElementById("uxExecutionRitual");
  ritualSelect.onchange = () => {
    uxRuntime.ritualChoice = ritualSelect.value ? { ritualId: ritualSelect.value, provenance: "explicit" } : { ritualId: "", provenance: "none" };
    uxExecutionDialog.dataset.ritualId = uxRuntime.ritualChoice.ritualId;
    uxExecutionDialog.dataset.ritualProvenance = uxRuntime.ritualChoice.provenance;
  };
  uxExecutionBody.querySelectorAll("[data-ux-run]").forEach((button) => button.addEventListener("click", () => {
    const value = ritualSelect.value || "";
    const choice = value !== uxRuntime.ritualInitialValue
      ? { ritualId: value, provenance: value ? "explicit" : "none" }
      : uxRuntime.ritualChoice;
    button.dataset.ritualId = choice.ritualId;
    button.dataset.ritualProvenance = choice.provenance;
  }, { capture: true }));
  uxExecutionDialog.showModal();
}
function uxRun(value, trigger) {
  const s = uxRuntime.selected;
  if (!s) return;
  const ritualValue = trigger?.dataset.ritualId ?? uxExecutionDialog.dataset.ritualId ?? "";
  const ritualProvenance = trigger?.dataset.ritualProvenance ?? uxExecutionDialog.dataset.ritualProvenance ?? "none";
  const ritualChoice = { ritualId: ritualValue, provenance: ritualProvenance };
  uxExecutionDialog.close();
  if (value === "deep") {
    deepOpen(s.domain, s.itemId, { ritualSelection: ritualChoice });
    return;
  }
  if (!["reading", "study"].includes(s.domain))
    return showToast("Use Deep Work para esta ação");
  if (value === "quick-direct" || value === "start-small") {
    const startOpts = { ritualSelection: ritualChoice, ...(value === "start-small" ? { startSmall: true, plannedMinutes: 5 } : {}) };
    if (CompassoFeatures?.execute) {
      CompassoFeatures.execute("session.startDefault", { domain: s.domain, itemId: s.itemId, options: startOpts, trigger });
      return;
    }
  }
  if (typeof openSessionStartCore === "function") openSessionStartCore(s.domain, s.itemId, { ritualSelection: ritualChoice });
  else openSessionStart(s.domain, s.itemId, { ritualSelection: ritualChoice });
  requestAnimationFrame(() => {
    const select = document.getElementById("sessionVariant");
    if (select) {
      select.value = value;
      select.dispatchEvent(new Event("change"));
    }
  });
}
uxInstall();
CompassoFeatures.action("[data-ux-mode]", ({ target }) => {
  uxMode = uxModel.mode(target.dataset.uxMode);
  localStorage.setItem(UX_MODE_KEY, uxMode);
  uxApplyMode();
  showToast(`Interface: ${target.textContent}`);
});
CompassoFeatures.action("[data-ux-execute]", ({ target }) => {
  const [d, id] = target.dataset.uxExecute.split(":");
  uxOpenExecution(d, id);
});
function uxCloseMenu(menu) {
  menu.classList.remove("open");
  const trigger = menu.parentElement.querySelector("[data-ux-more]");
  trigger?.setAttribute("aria-expanded", "false");
  return trigger;
}
CompassoFeatures.action("[data-ux-more]", ({ target }) => {
  const menu = target.parentElement.querySelector(".ux-menu");
  document.querySelectorAll(".ux-menu.open").forEach((openMenu) => {
    if (openMenu !== menu) uxCloseMenu(openMenu);
  });
  menu?.classList.toggle("open");
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".ux-card-actions")) {
    document.querySelectorAll(".ux-menu.open").forEach(uxCloseMenu);
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  const menu = event.target.closest(".ux-menu.open");
  if (!menu) return;
  event.preventDefault();
  uxCloseMenu(menu)?.focus();
});
CompassoFeatures.action("[data-ux-run]", ({ target }) =>
  uxRun(target.dataset.uxRun, target),
);
CompassoFeatures.install();
