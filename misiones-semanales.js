
(() => {
  "use strict";

  const db = () => window.FNAF?.state?.client;

  const button = document.getElementById("weeklyMissionsButton");

  if (!button) return;

  const dialog = document.createElement("dialog");
  dialog.id = "weeklyMissionsDialog";
  dialog.className = "weekly-missions-dialog";

  dialog.innerHTML = `
    <div class="weekly-missions-header">
      <div>
        <span>✦ FNAFHS HIGH SCHOOL ✦</span>
        <h2>📜 Misiones semanales</h2>
        <p>Participa en la comunidad y consigue completar tus objetivos.</p>
      </div>
      <button type="button" id="weeklyMissionsClose"
        aria-label="Cerrar">×</button>
    </div>

    <div class="weekly-missions-content"
      id="weeklyMissionsContent">
      <p>Cargando misiones...</p>
    </div>

    <div class="weekly-missions-footer">
      ✨ Las misiones se reinician cada lunes.
    </div>
  `;

  document.body.append(dialog);

  button.addEventListener("click", async () => {
    if (!dialog.open) dialog.showModal();
    await loadMissions();
  });

  dialog.querySelector("#weeklyMissionsClose")
    .addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", e => {
    if (e.target === dialog) dialog.close();
  });

  async function loadMissions() {
    const box = dialog.querySelector("#weeklyMissionsContent");
    const client = db();

    if (!client) {
      box.textContent = "No se pudo conectar con el colegio.";
      return;
    }

    const { data: sessionData } = await client.auth.getSession();
    const currentUser = sessionData?.session?.user;

    if (!currentUser) {
      box.innerHTML = `
        <p>🔒 Inicia sesión para consultar tus misiones.</p>
      `;
      return;
    }

    box.textContent = "Cargando misiones...";

    const now = new Date();

    // Lunes de la semana actual en hora peruana.
    const limaDate = new Date(
      now.toLocaleString("en-US", {
        timeZone: "America/Lima"
      })
    );

    const day = limaDate.getDay();
    limaDate.setDate(limaDate.getDate() - ((day + 6) % 7));

    const weekStart =
      `${limaDate.getFullYear()}-${String(
        limaDate.getMonth() + 1
      ).padStart(2, "0")}-${String(
        limaDate.getDate()
      ).padStart(2, "0")}`;

    const [missionsResult, progressResult] = await Promise.all([
      client.from("fnafhs_weekly_missions")
        .select("*")
        .eq("active", true)
        .order("id"),

      client.from("fnafhs_weekly_progress")
        .select("mission_id,progress,completed_at")
        .eq("user_id", currentUser.id)
        .eq("week_start", weekStart)
    ]);

    if (missionsResult.error || progressResult.error) {
      box.textContent = "No se pudieron cargar las misiones.";
      console.error(
        missionsResult.error || progressResult.error
      );
      return;
    }

    const progressMap = new Map(
      progressResult.data.map(item => [
        item.mission_id,
        item
      ])
    );

    box.replaceChildren();

    if (!missionsResult.data.length) {
      box.textContent = "No hay misiones disponibles.";
      return;
    }

    for (const mission of missionsResult.data) {
      const saved = progressMap.get(mission.id);
      const progress = saved?.progress || 0;
      const complete = progress >= mission.target;

      const percent = Math.min(
        100,
        Math.round(progress / mission.target * 100)
      );

      const card = document.createElement("article");
      card.className =
        "weekly-mission-card" +
        (complete ? " is-complete" : "");

      const heading = document.createElement("div");
      heading.className = "weekly-mission-title";

      const title = document.createElement("h3");
      title.textContent = mission.title;

      const status = document.createElement("span");
      status.className = "weekly-mission-status";
      status.textContent = complete
        ? "✓ COMPLETADA"
        : "EN PROGRESO";

      heading.append(title, status);

      const description = document.createElement("p");
      description.textContent = mission.description;

      const bar = document.createElement("div");
      bar.className = "weekly-mission-bar";

      const fill = document.createElement("span");
      fill.style.width = percent + "%";
      bar.append(fill);

      const counter = document.createElement("small");
      counter.textContent =
        `${Math.min(progress, mission.target)} / ${mission.target}`;

      card.append(heading, description, bar, counter);
      box.append(card);
    }
  }

  // Esta función se llama después de que una acción
  // se haya guardado correctamente en Supabase.
  async function track(action) {
    const client = db();
    if (!client) return;

    const { data: sessionData } =
      await client.auth.getSession();

    if (!sessionData?.session?.user) return;

    const { error } = await client.rpc(
      "fnafhs_weekly_mission_track",
      { p_action: action }
    );

    if (error) {
      console.error("Error registrando misión:", error);
      return;
    }

    // Si el panel está abierto, actualizarlo.
    if (dialog.open) await loadMissions();
  }

  window.FNAFHSWeeklyMissions = { track };

  // Permite que el panel actualice los datos al cambiar de cuenta.
  clientAuthListener();

  function clientAuthListener() {
    db()?.auth.onAuthStateChange(() => {
      if (dialog.open) {
        setTimeout(loadMissions, 0);
      }
    });
  }
})();
