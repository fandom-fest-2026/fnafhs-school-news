
(() => {
  "use strict";

  // =====================================================
  // CONFIGURACIÓN DEL PROPIETARIO
  // =====================================================

  const OWNER_ID = "56eed30d-24de-41e5-af65-093b9512b1f7";
  const OWNER_EMAIL = "josuedarioherrerafernandes123@gmail.com";

  const PAGE_SIZE = 10;
  const ARTICLE_PAGE_SIZE = 20;

  // =====================================================
  // ELEMENTOS Y VARIABLES
  // =====================================================

  const $ = selector => document.querySelector(selector);

  const gate = $("#gateCard");
  const dashboard = $("#adminDashboard");

  let client = null;
  let session = null;
  let currentStatus = "pending";

  let articlePage = 0;
  let articleTotal = 0;
  let articles = [];
  let openedArticleId = null;

  const commentPages = new Map();

  const labels = {
    noticia: "Noticia",
    rumor: "Rumor",
    entrevista: "Entrevista",
    evento: "Evento",
    aviso: "Aviso",
    carta: "Carta",
    batalla: "Batalla de canto",
    ship: "Ship"
  };

  // =====================================================
  // UTILIDADES
  // =====================================================

  const safe = value =>
    String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);

  const msg = (node, text, type = "info") => {
    if (!node) return;

    node.textContent = text;
    node.dataset.type = type;
  };

  const err = error =>
    error?.message || "Ocurrió un error inesperado.";

  function ownerIdentity(user) {
    return Boolean(
      user &&
      user.id === OWNER_ID &&
      user.email?.toLowerCase() === OWNER_EMAIL
    );
  }

  // =====================================================
  // MENSAJES
  // =====================================================

  function notice(message, type = "info") {
    let node = $("#adminNotice");

    if (!node) {
      node = document.createElement("p");
      node.id = "adminNotice";
      node.className = "status-message";

      dashboard.prepend(node);
    }

    msg(node, message, type);

    node.scrollIntoView({
      behavior: "smooth",
      block: "nearest"
    });
  }

  function showGate(message, denied = false) {
    if (dashboard) dashboard.hidden = true;
    if (gate) gate.hidden = false;

    const gateMessage = $("#gateMessage");

    if (gateMessage) {
      gateMessage.textContent = message;
      gateMessage.classList.toggle("denied", denied);
    }

    // No ocultar el formulario: permite volver a intentarlo.
    const loginForm = $("#adminLoginForm");

    if (loginForm) {
      loginForm.hidden = false;
    }
  }

  function showDashboard() {
    if (gate) gate.hidden = true;
    if (dashboard) dashboard.hidden = false;

    const identity = $("#adminIdentity");

    if (identity) {
      identity.textContent =
        `Sesión verificada: ${OWNER_EMAIL}`;
    }
  }

  // =====================================================
  // MODAL DE CONFIRMACIÓN
  // =====================================================

  function askConfirm(
    message,
    title = "Confirmar acción"
  ) {
    return new Promise(resolve => {
      let modal = $("#adminConfirmModal");

      if (!modal) {
        modal = document.createElement("div");

        modal.id = "adminConfirmModal";
        modal.className = "confirm-overlay";

        modal.innerHTML = `
          <section class="confirm-card"
            role="dialog"
            aria-modal="true">

            <span class="confirm-mark">!</span>

            <h2 id="adminConfirmTitle"></h2>

            <p id="adminConfirmText"></p>

            <div class="confirm-actions">

              <button
                class="button button-quiet"
                data-no
                type="button">
                Cancelar
              </button>

              <button
                class="button button-primary"
                data-yes
                type="button">
                Continuar
              </button>

            </div>
          </section>
        `;

        document.body.appendChild(modal);
      }

      $("#adminConfirmTitle").textContent = title;
      $("#adminConfirmText").textContent = message;

      modal.classList.add("open");

      const done = value => {
        modal.classList.remove("open");

        modal.removeEventListener("click", click);
        document.removeEventListener("keydown", key);

        resolve(value);
      };

      const click = event => {
        if (
          event.target === modal ||
          event.target.closest("[data-no]")
        ) {
          done(false);
        } else if (event.target.closest("[data-yes]")) {
          done(true);
        }
      };

      const key = event => {
        if (event.key === "Escape") {
          done(false);
        }
      };

      modal.addEventListener("click", click);
      document.addEventListener("keydown", key);
    });
  }

  // =====================================================
  // VERIFICACIÓN DE ACCESO
  // =====================================================

  async function verifyAccess(existingSession = null) {
    let activeSession = existingSession;

    if (!activeSession) {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      activeSession = data.session;
    }

    session = activeSession;

    if (!session) {
      showGate(
        "Inicia sesión con la cuenta propietaria para continuar."
      );

      return false;
    }

    // Comprobar identidad del propietario.
    if (!ownerIdentity(session.user)) {
      await client.auth.signOut();

      session = null;

      showGate(
        "ACCESO DENEGADO. Esta cuenta no está autorizada para administrar el periódico.",
        true
      );

      return false;
    }

    // Comprobar el rol directamente en Supabase.
    const {
      data: profile,
      error: profileError
    } = await client
      .from("profiles")
      .select("id, role")
      .eq("id", OWNER_ID)
      .maybeSingle();

    if (profileError) {
      throw profileError;
    }

    if (!profile || profile.role !== "admin") {
      await client.auth.signOut();

      session = null;

      showGate(
        "ACCESO BLOQUEADO. Tu cuenta no tiene el rol administrativo activo en la base de datos.",
        true
      );

      return false;
    }

    showDashboard();

    // Cargar las secciones iniciales.
    await Promise.all([
      loadArticles(),
      loadCommentSections()
    ]);

    return true;
  }

  // =====================================================
  // INICIO DE SESIÓN
  // =====================================================

  async function login(event) {
    event.preventDefault();

    const form = event.currentTarget;
    const formData = new FormData(form);

    const email = String(
      formData.get("email") || ""
    ).trim().toLowerCase();

    const password = String(
      formData.get("password") || ""
    );

    const button = $("#adminLoginButton");
    const message = $("#loginMessage");
    const emailInput = form.elements.namedItem("email");
    const passwordInput = form.elements.namedItem("password");

    if (!email || !password) {
      msg(
        message,
        "Completa el correo electrónico y la contraseña.",
        "error"
      );

      return;
    }

    if (email !== OWNER_EMAIL) {
      msg(
        message,
        "El correo electrónico no corresponde a la cuenta propietaria.",
        "error"
      );

      return;
    }

    if (button) {
      button.disabled = true;
      button.textContent = "Verificando identidad...";
    }

    msg(
      message,
      "Comprobando tus credenciales...",
      "info"
    );

    try {
      const {
        data,
        error
      } = await client.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      if (!data.user || !data.session) {
        throw new Error(
          "Supabase no devolvió una sesión válida."
        );
      }

      // Comprobar que la cuenta sea la propietaria.
      if (!ownerIdentity(data.user)) {
        await client.auth.signOut();

        session = null;

        throw new Error(
          "La cuenta autenticada no coincide con la identidad autorizada."
        );
      }

      // Comprobar rol y abrir el panel.
      const accessGranted = await verifyAccess(data.session);

      if (!accessGranted) {
        throw new Error(
          "No se pudo verificar el acceso administrativo."
        );
      }

      msg(
        message,
        "Identidad verificada correctamente.",
        "success"
      );

      if (passwordInput) {
        passwordInput.value = "";
      }

    } catch (error) {
      console.error(
        "Error de autenticación administrativa:",
        error
      );

      // Cerrar cualquier sesión parcial fuera del evento
      // onAuthStateChange.
      try {
        await client.auth.signOut();
      } catch (signOutError) {
        console.error(
          "Error al cerrar sesión:",
          signOutError
        );
      }

      session = null;

      showGate(
        "No se pudo completar la verificación. Revisa el mensaje e inténtalo nuevamente."
      );

      msg(
        message,
        `Error: ${err(error)}`,
        "error"
      );

      // Conservar el correo para el siguiente intento.
      if (emailInput) {
        emailInput.value = email;
        emailInput.focus();
      }

      if (passwordInput) {
        passwordInput.value = "";
      }

    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = "Verificar identidad";
      }
    }
  }

  // =====================================================
  // CARGAR PUBLICACIONES
  // =====================================================

  async function loadArticles() {
    const box = $("#adminArticles");
    const status = $("#articleStatus");

    if (!box || !status || !session) return;

    msg(status, "Consultando publicaciones...");

    let query = client
      .from("articles")
      .select(
        "id,title,subtitle,content,image_url,video_url,category,day_of_week,edition_date,created_at,author_id,status",
        { count: "exact" }
      )
      .order("created_at", { ascending: false })
      .range(
        articlePage * ARTICLE_PAGE_SIZE,
        (articlePage + 1) * ARTICLE_PAGE_SIZE - 1
      );

    if (currentStatus !== "all") {
      query = query.eq("status", currentStatus);
    }

    const {
      data,
      error,
      count
    } = await query;

    if (error) {
      box.innerHTML = "";

      msg(
        status,
        `No se pudieron cargar las publicaciones: ${err(error)}`,
        "error"
      );

      return;
    }

    articles = data || [];
    articleTotal = count || 0;

    const totalPages = Math.max(
      1,
      Math.ceil(articleTotal / ARTICLE_PAGE_SIZE)
    );

    // Evitar permanecer en una página que ya no existe.
    if (articlePage >= totalPages) {
      articlePage = totalPages - 1;

      if (articlePage < 0) articlePage = 0;

      return loadArticles();
    }

    msg(
      status,
      `${articleTotal} publicación(es) · Página ${articlePage + 1} de ${totalPages}.`
    );

    box.innerHTML = articles.length
      ? articles.map(article => `
        <article class="admin-article">

          <div class="admin-article-meta">
            <span>
              ${safe(labels[article.category] || article.category)}
            </span>

            <span>${safe(article.status)}</span>

            <span>${safe(article.edition_date || "")}</span>
          </div>

          <h2>${safe(article.title)}</h2>

          ${
            article.subtitle
              ? `<p class="admin-subtitle">${safe(article.subtitle)}</p>`
              : ""
          }

          <p class="admin-content">
            ${safe((article.content || "").slice(0, 900))}
            ${(article.content || "").length > 900 ? "…" : ""}
          </p>

          ${
            article.image_url
              ? `
                <a
                  class="text-link"
                  href="${safe(article.image_url)}"
                  target="_blank"
                  rel="noopener noreferrer">
                  Ver imagen ↗
                </a>
              `
              : ""
          }

          ${
            article.video_url
              ? `
                <div class="admin-video-review">

                  <video
                    src="${safe(article.video_url)}"
                    controls
                    playsinline
                    preload="none">
                  </video>

                  <a
                    class="text-link"
                    href="${safe(article.video_url)}"
                    target="_blank"
                    rel="noopener noreferrer">
                    Abrir video ↗
                  </a>

                </div>
              `
              : ""
          }

          <div class="admin-actions">

            ${
              article.status !== "published"
                ? `
                  <button
                    class="approve-button"
                    data-action="published"
                    data-id="${safe(article.id)}">
                    Aprobar y publicar
                  </button>
                `
                : ""
            }

            ${
              article.status !== "rejected"
                ? `
                  <button
                    class="reject-button"
                    data-action="rejected"
                    data-id="${safe(article.id)}">
                    Rechazar
                  </button>
                `
                : ""
            }

            ${
              article.status !== "pending"
                ? `
                  <button
                    class="admin-neutral"
                    data-action="pending"
                    data-id="${safe(article.id)}">
                    Volver a pendientes
                  </button>
                `
                : ""
            }

            <button
              class="admin-delete"
              data-delete="${safe(article.id)}">
              Eliminar definitivamente
            </button>

          </div>

        </article>
      `).join("")
      : `
        <div class="empty-state">
          No hay publicaciones en esta categoría.
        </div>
      `;

    renderArticlePagination();
  }

  // =====================================================
  // PAGINACIÓN DE PUBLICACIONES
  // =====================================================

  function renderArticlePagination() {
    let nav = $("#articlePagination");

    if (!nav) {
      nav = document.createElement("div");

      nav.id = "articlePagination";
      nav.className = "admin-pagination";

      $("#adminArticles").after(nav);
    }

    const pages = Math.max(
      1,
      Math.ceil(articleTotal / ARTICLE_PAGE_SIZE)
    );

    nav.innerHTML = `
      <button
        class="admin-neutral"
        data-article-page="-1"
        ${articlePage === 0 ? "disabled" : ""}>
        ← Anterior
      </button>

      <span>
        Página ${articlePage + 1} de ${pages}
      </span>

      <button
        class="admin-neutral"
        data-article-page="1"
        ${articlePage + 1 >= pages ? "disabled" : ""}>
        Siguiente →
      </button>
    `;

    nav.hidden = articleTotal === 0;
  }

  // =====================================================
  // CAMBIAR ESTADO DE PUBLICACIÓN
  // =====================================================

  async function updateStatus(id, status) {
    const confirmed = await askConfirm(
      `¿Cambiar el estado de esta publicación a «${status}»?`,
      "Actualizar publicación"
    );

    if (!confirmed) return;

    const { error } = await client
      .from("articles")
      .update({ status })
      .eq("id", id);

    if (error) {
      notice(
        `No se pudo actualizar: ${err(error)}`,
        "error"
      );

      return;
    }

    notice(
      "Estado de la publicación actualizado.",
      "success"
    );

    await loadArticles();
    await loadCommentSections();
  }

  // =====================================================
  // ELIMINAR PUBLICACIÓN
  // =====================================================

  async function deleteArticle(id) {
    const confirmed = await askConfirm(
      "¿Eliminar definitivamente esta publicación? Esta acción no se puede deshacer.",
      "Eliminar publicación"
    );

    if (!confirmed) return;

    const { error } = await client
      .from("articles")
      .delete()
      .eq("id", id);

    if (error) {
      notice(
        `No se pudo eliminar: ${err(error)}`,
        "error"
      );

      return;
    }

    if (openedArticleId === id) {
      openedArticleId = null;
    }

    commentPages.delete(id);

    notice(
      "Publicación eliminada correctamente.",
      "success"
    );

    await loadArticles();
    await loadCommentSections();
  }

  // =====================================================
  // SECCIONES DE COMENTARIOS POR PUBLICACIÓN
  // =====================================================

  async function loadCommentSections() {
    const box = $("#adminComments");
    const status = $("#commentsStatus");

    if (!box || !status || !session) return;

    msg(status, "Cargando publicaciones...");

    // Solo se consultan los datos de las publicaciones.
    // Los comentarios se cargan cuando el administrador
    // abre una publicación.

    const {
      data,
      error
    } = await client
      .from("articles")
      .select("id,title,category,edition_date,status")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      box.innerHTML = "";

      msg(
        status,
        `No se pudieron cargar las secciones: ${err(error)}`,
        "error"
      );

      return;
    }

    const rows = data || [];

    msg(
      status,
      `${rows.length} publicación(es) disponibles para moderación. Abre una sección para consultar sus comentarios.`
    );

    box.innerHTML = rows.length
      ? rows.map(article => `
        <section
          class="comment-publication"
          data-publication="${safe(article.id)}">

          <div class="comment-publication-head">

            <div>

              <span class="comment-category">
                ${safe(labels[article.category] || article.category)}
                ·
                ${safe(article.status)}
              </span>

              <h3>
                ${safe(article.title || "Publicación sin título")}
              </h3>

              <small>
                ${safe(article.edition_date || "Sin fecha")}
              </small>

            </div>

            <button
              class="admin-neutral"
              type="button"
              data-open-comments="${safe(article.id)}">

              ${
                openedArticleId === article.id
                  ? "Ocultar comentarios"
                  : "Ver comentarios"
              }

            </button>

          </div>

          <div
            class="publication-comments"
            id="comments-${safe(article.id)}"
            ${openedArticleId === article.id ? "" : "hidden"}>

            ${
              openedArticleId === article.id
                ? '<p class="form-hint">Cargando comentarios...</p>'
                : ""
            }

          </div>

        </section>
      `).join("")
      : `
        <p class="form-hint">
          Todavía no hay publicaciones registradas.
        </p>
      `;

    if (
      openedArticleId &&
      rows.some(article => article.id === openedArticleId)
    ) {
      await loadCommentsForArticle(openedArticleId);
    } else {
      openedArticleId = null;
    }
  }

  // =====================================================
  // CARGAR COMENTARIOS DE UNA PUBLICACIÓN
  // =====================================================

  async function loadCommentsForArticle(articleId) {
    const panel = document.getElementById(
      `comments-${CSS.escape(articleId)}`
    );

    if (!panel || !session) return;

    const page = commentPages.get(articleId) || 0;

    panel.hidden = false;

    panel.innerHTML = `
      <p class="form-hint">
        Consultando esta página de comentarios...
      </p>
    `;

    const from = page * PAGE_SIZE;

    const {
      data,
      error,
      count
    } = await client
      .from("comments")
      .select(
        "id,article_id,author_id,content,created_at",
        { count: "exact" }
      )
      .eq("article_id", articleId)
      .order("created_at", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      panel.innerHTML = `
        <p class="status-message" data-type="error">
          No se pudieron cargar los comentarios:
          ${safe(err(error))}
        </p>
      `;

      return;
    }

    const comments = data || [];

    // Consultar los perfiles de los autores de esta página.
    const ids = [
      ...new Set(
        comments
          .map(comment => comment.author_id)
          .filter(Boolean)
      )
    ];

    let profiles = {};

    if (ids.length) {
      const {
        data: profileData,
        error: profileError
      } = await client
        .from("profiles")
        .select("id,username,character_name")
        .in("id", ids);

      if (!profileError) {
        for (const profile of profileData || []) {
          profiles[profile.id] = profile;
        }
      }
    }

    const total = count || 0;

    const pages = Math.max(
      1,
      Math.ceil(total / PAGE_SIZE)
    );

    // Si se borraron comentarios y la página quedó vacía,
    // volver a la última página válida.
    if (page >= pages && page > 0) {
      commentPages.set(articleId, pages - 1);

      return loadCommentsForArticle(articleId);
    }

    panel.innerHTML = `
      <div class="comments-page-info">

        ${total} comentario(s) en esta publicación

        ·

        Página ${page + 1} de ${pages}

      </div>

      ${
        comments.length
          ? comments.map(comment => {
              const profile = profiles[comment.author_id] || {};

              const name =
                profile.character_name ||
                profile.username ||
                "Usuario";

              return `
                <article class="admin-comment">

                  <div class="admin-comment-top">

                    <strong>${safe(name)}</strong>

                    <time>
                      ${safe(
                        new Date(comment.created_at)
                          .toLocaleString("es-PE")
                      )}
                    </time>

                  </div>

                  <p>${safe(comment.content)}</p>

                  <button
                    class="admin-delete"
                    type="button"
                    data-delete-comment="${safe(comment.id)}"
                    data-comment-article="${safe(articleId)}">

                    Eliminar comentario

                  </button>

                </article>
              `;
            }).join("")
          : `
            <p class="form-hint">
              Esta publicación todavía no tiene comentarios.
            </p>
          `
      }

      <div class="admin-pagination comment-pagination">

        <button
          class="admin-neutral"
          data-comment-page="-1"
          data-article="${safe(articleId)}"
          ${page === 0 ? "disabled" : ""}>

          ← Anterior

        </button>

        <span>${page + 1} / ${pages}</span>

        <button
          class="admin-neutral"
          data-comment-page="1"
          data-article="${safe(articleId)}"
          ${page + 1 >= pages ? "disabled" : ""}>

          Siguiente →

        </button>

      </div>
    `;
  }

  // =====================================================
  // ELIMINAR COMENTARIO
  // =====================================================

  async function deleteComment(id, articleId) {
    const confirmed = await askConfirm(
      "¿Eliminar este comentario? La acción no se puede deshacer.",
      "Eliminar comentario"
    );

    if (!confirmed) return;

    // Primero eliminar las respuestas asociadas.
    const {
      error: replyError
    } = await client
      .from("comment_replies")
      .delete()
      .eq("comment_id", id);

    if (
      replyError &&
      !/does not exist|relation/i.test(
        replyError.message || ""
      )
    ) {
      notice(
        `No se pudieron eliminar las respuestas: ${err(replyError)}`,
        "error"
      );

      return;
    }

    // Después eliminar el comentario principal.
    const { error } = await client
      .from("comments")
      .delete()
      .eq("id", id);

    if (error) {
      notice(
        `No se pudo eliminar el comentario: ${err(error)}`,
        "error"
      );

      return;
    }

    notice(
      "Comentario eliminado correctamente.",
      "success"
    );

    await loadCommentsForArticle(articleId);
  }


  // =====================================================
  // DESIGNACIÓN DE INTEGRANTES DE DEPARTAMENTOS
  // =====================================================
  const DEPARTMENT_ROLES = {
    "consejo-estudiantil": [["president","Presidenta / Presidente"],["vice_president","Vicepresidencia"],["council_member","Consejero/a"]],
    "equipo-computacion": [["programmer","Programador/a"],["designer","Diseñador/a"],["qa_tester","Probador/a (QA)"],["technician","Técnico/a"],["member","Colaborador/a"]],
    "equipo-arte": [["art_coordinator","Coordinador/a de arte"],["artist","Artista"],["designer","Diseñador/a"],["editorial_reviewer","Revisor/a editorial"],["member","Colaborador/a"]],
    "club-ciencias": [["president","Presidente/a"],["vice_president","Vicepresidencia"],["secretary","Secretario/a"],["treasurer","Tesorero/a"],["coordinator","Coordinador/a"],["participant","Participante"],["member","Integrante"]],
    "equipo-deportes": [["president","Presidente/a"],["vice_president","Vicepresidencia"],["coach","Entrenador/a"],["captain","Capitán/a"],["coordinator","Coordinador/a"],["participant","Deportista"],["member","Integrante"]],
    "club-literatura": [["president","Presidente/a"],["vice_president","Vicepresidencia"],["secretary","Secretario/a"],["coordinator","Coordinador/a"],["participant","Participante"],["member","Integrante"]],
    "teatro-expresion": [["president","Presidente/a"],["vice_president","Vicepresidencia"],["coordinator","Coordinador/a"],["participant","Actor/Actriz"],["member","Integrante"]]
  };
  let departmentUsers = [];
  const departmentLabel = slug => ({
    "consejo-estudiantil":"Consejo Estudiantil","equipo-computacion":"Equipo de Computación",
    "equipo-arte":"Equipo de Arte","club-ciencias":"Club de Ciencias",
    "equipo-deportes":"Equipo de Deportes","club-literatura":"Club de Literatura",
    "teatro-expresion":"Teatro y Expresión"
  }[slug] || slug);
  function renderDepartmentRoles() {
    const slug = $("#departmentSelect")?.value;
    const select = $("#departmentRole");
    if (!select) return;
    select.innerHTML = (DEPARTMENT_ROLES[slug] || []).map(([v,l]) => `<option value="${v}">${safe(l)}</option>`).join("");
  }
  function renderDepartmentUsers() {
    const query = ($("#departmentUserSearch")?.value || "").trim().toLowerCase();
    const select = $("#departmentUserSelect");
    if (!select) return;
    const filtered = departmentUsers.filter(u => `${u.username||""} ${u.character_name||""} ${u.id}`.toLowerCase().includes(query));
    select.innerHTML = `<option value="">Selecciona un usuario (${filtered.length})</option>` +
      filtered.map(u => `<option value="${safe(u.id)}">${safe(u.character_name || u.username || "Usuario")} · @${safe(u.username || "sin_usuario")}</option>`).join("");
  }
  async function loadDepartmentAdmin() {
    if (!session || !(ownerIdentity(session.user))) return;
    const status = $("#departmentAssignMessage");
    try {
      const [{data:users,error:ue},{data:deps,error:de}] = await Promise.all([
        client.from("profiles").select("id,username,character_name").order("username").limit(500),
        client.from("departments").select("id,slug,name").order("name")
      ]);
      if (ue) throw ue; if (de) throw de;
      departmentUsers = users || [];
      renderDepartmentUsers();
      const {data:members,error:me} = await client.from("department_members").select("id,department_id,user_id,role,status").order("created_at",{ascending:false}).limit(250);
      if (me) throw me;
      const names = Object.fromEntries(departmentUsers.map(u => [u.id, u.character_name || u.username || u.id.slice(0,8)]));
      const labels = Object.fromEntries((deps||[]).map(d => [d.id,d.slug]));
      $("#departmentMembersAdmin").innerHTML = (members||[]).length ? (members||[]).map(m =>
        `<article class="admin-article"><div><b>${safe(names[m.user_id] || m.user_id.slice(0,8))}</b><p>${safe(departmentLabel(labels[m.department_id]))} · ${safe(m.role)} · ${safe(m.status)}</p></div></article>`
      ).join("") : `<p class="empty-state">Aún no hay integrantes registrados.</p>`;
      msg(status, "Lista de usuarios y designaciones actualizada.", "success");
    } catch (error) { msg(status, `No se pudo cargar la gestión de departamentos: ${err(error)}`, "error"); }
  }
  function bindDepartmentAdmin() {
    $("#departmentSelect")?.addEventListener("change",renderDepartmentRoles);
    $("#departmentUserSearch")?.addEventListener("input",renderDepartmentUsers);
    $("#reloadDepartmentUsers")?.addEventListener("click",loadDepartmentAdmin);
    $("#departmentAssignForm")?.addEventListener("submit",async event=>{
      event.preventDefault();
      const slug=$("#departmentSelect").value, userId=$("#departmentUserSelect").value, role=$("#departmentRole").value;
      const node=$("#departmentAssignMessage");
      if(!userId){msg(node,"Selecciona un usuario.","error");return;}
      const button=event.currentTarget.querySelector('button[type="submit"]'); button.disabled=true;
      try {
        const {error}=await client.rpc("fnafhs_assign_department_member",{p_department_slug:slug,p_user_id:userId,p_role:role});
        if(error) throw error;
        msg(node,"Integrante designado correctamente.","success");
        await loadDepartmentAdmin();
      } catch(error) { msg(node,`No se pudo designar: ${err(error)}`,"error"); }
      finally { button.disabled=false; }
    });
    renderDepartmentRoles();
  }

  // =====================================================
  // INICIALIZACIÓN DEL PANEL
  // =====================================================

  async function init() {
    // Comprobar configuración de Supabase.
    if (
      !window.SUPABASE_URL ||
      !window.SUPABASE_ANON_KEY ||
      !window.supabase?.createClient
    ) {
      showGate(
        "No se pudo iniciar la conexión segura. Revisa config.js.",
        true
      );

      return;
    }

    // Crear cliente.
    client = window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY
    );

    // =================================================
    // ACTUALIZACIÓN AUTOMÁTICA CON REALTIME
    // =================================================

    const debounce = (callback, delay = 1800) => {
      let timer;

      return () => {
        clearTimeout(timer);

        timer = setTimeout(() => {
          if (!document.hidden && session) {
            callback();
          }
        }, delay);
      };
    };

    const reloadArticles = debounce(() => {
      loadArticles();
      loadCommentSections();
    });

    const reloadComments = debounce(() => {
      if (openedArticleId) {
        loadCommentsForArticle(openedArticleId);
      }
    });

    client
      .channel("fnafhs-admin-live")

      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "articles"
        },
        reloadArticles
      )

      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comments"
        },
        reloadComments
      )

      .subscribe();

    // =================================================
    // EVENTOS DEL FORMULARIO
    // =================================================

    const loginForm = $("#adminLoginForm");

    if (loginForm) {
      loginForm.addEventListener("submit", login);
    }

    // =================================================
    // CERRAR SESIÓN
    // =================================================

    const logoutButton = $("#adminLogout");

    if (logoutButton) {
      logoutButton.addEventListener("click", async () => {
        const confirmed = await askConfirm(
          "¿Quieres cerrar la sesión administrativa?",
          "Cerrar sesión"
        );

        if (!confirmed) return;

        try {
          const { error } = await client.auth.signOut();

          if (error) throw error;

          session = null;

          location.href = "index.html";

        } catch (error) {
          notice(
            `No se pudo cerrar la sesión: ${err(error)}`,
            "error"
          );
        }
      });
    }

    // =================================================
    // RECARGAR COMENTARIOS
    // =================================================

    const reloadButton = $("#reloadComments");

    if (reloadButton) {
      reloadButton.addEventListener("click", () => {
        commentPages.clear();
        openedArticleId = null;

        loadCommentSections();
      });
    }

    // =================================================
    // PESTAÑAS DE PUBLICACIONES
    // =================================================

    document.querySelectorAll(".admin-tab").forEach(button => {
      button.addEventListener("click", () => {
        currentStatus = button.dataset.status;
        articlePage = 0;

        document.querySelectorAll(".admin-tab").forEach(tab => {
          tab.classList.toggle("active", tab === button);
        });

        loadArticles();
      });
    });

    // =================================================
    // EVENTOS DE PUBLICACIONES
    // =================================================

    const articlesContainer = $("#adminArticles");

    if (articlesContainer) {
      articlesContainer.addEventListener("click", event => {
        const action = event.target.closest("[data-action]");
        const remove = event.target.closest("[data-delete]");

        if (action) {
          updateStatus(
            action.dataset.id,
            action.dataset.action
          );
        }

        if (remove) {
          deleteArticle(remove.dataset.delete);
        }
      });
    }

    // =================================================
    // PAGINACIÓN DE PUBLICACIONES
    // =================================================

    document.addEventListener("click", event => {
      const button = event.target.closest("[data-article-page]");

      if (!button || button.disabled) return;

      articlePage += Number(button.dataset.articlePage);

      articlePage = Math.max(0, articlePage);

      loadArticles();
    });

    // =================================================
    // EVENTOS DE COMENTARIOS
    // =================================================

    const commentsContainer = $("#adminComments");

    if (commentsContainer) {
      commentsContainer.addEventListener("click", event => {
        const open = event.target.closest("[data-open-comments]");
        const page = event.target.closest("[data-comment-page]");
        const remove = event.target.closest("[data-delete-comment]");

        // Abrir u ocultar comentarios de una publicación.
        if (open) {
          const id = open.dataset.openComments;

          if (openedArticleId === id) {
            openedArticleId = null;

            const panel = document.getElementById(
              `comments-${CSS.escape(id)}`
            );

            if (panel) panel.hidden = true;

            open.textContent = "Ver comentarios";

          } else {
            openedArticleId = id;

            commentsContainer
              .querySelectorAll(".publication-comments")
              .forEach(panel => {
                panel.hidden = true;
              });

            commentsContainer
              .querySelectorAll("[data-open-comments]")
              .forEach(button => {
                button.textContent = "Ver comentarios";
              });

            open.textContent = "Ocultar comentarios";

            commentPages.set(id, 0);

            loadCommentsForArticle(id);
          }
        }

        // Cambiar página de comentarios.
        if (page && !page.disabled) {
          const id = page.dataset.article;

          const currentPage = commentPages.get(id) || 0;

          const nextPage = Math.max(
            0,
            currentPage + Number(page.dataset.commentPage)
          );

          commentPages.set(id, nextPage);

          loadCommentsForArticle(id);
        }

        // Eliminar comentario.
        if (remove) {
          deleteComment(
            remove.dataset.deleteComment,
            remove.dataset.commentArticle
          );
        }
      });
    }
    client.auth.onAuthStateChange((event, newSession) => {
      session = newSession;

      if (event === "SIGNED_OUT") {
        showGate(
          "Sesión cerrada. Inicia sesión para continuar."
        );
      }
    });

    // =================================================
    // VERIFICAR SESIÓN EXISTENTE
    // =================================================

    try {
      await verifyAccess();
      if (session && ownerIdentity(session.user)) {
        bindDepartmentAdmin();
        await loadDepartmentAdmin();
      }

    } catch (error) {
      console.error(
        "Error al verificar el acceso:",
        error
      );

      session = null;

      showGate(
        `No se pudo verificar el acceso: ${err(error)}`,
        true
      );
    }
  }

  // =====================================================
  // EJECUTAR APLICACIÓN
  // =====================================================

  document.addEventListener("DOMContentLoaded", init);

})();
