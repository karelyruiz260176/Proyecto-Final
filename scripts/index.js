import { getToken, getUser, logout } from "./sesionService.js";

const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";
const token = getToken();
const user = getUser();
const authStatus = document.getElementById("auth-status");
const homeShell = document.getElementById("home-shell");
const projectList = document.getElementById("project-list");
const projectCount = document.getElementById("project-count");
const emptyState = document.getElementById("empty-state");
const message = document.getElementById("project-message");
const editor = document.getElementById("project-editor");
const form = document.getElementById("project-form");
const submitButton = document.getElementById("save-project");
let projects = [];
let editingId = null;

if (!token) {
    window.location.replace("./login.html");
} else {
    loadProjects(true);
}

document.getElementById("logout").addEventListener("click", () => {
    logout();
    window.location.replace("./login.html");
});

document.getElementById("new-project").addEventListener("click", () => openEditor());
document.getElementById("cancel-edit").addEventListener("click", closeEditor);
document.getElementById("dismiss-editor").addEventListener("click", closeEditor);
form.addEventListener("submit", saveProject);

async function loadProjects(initialLoad = false) {
    try {
        const data = await request("/projects");
        projects = Array.isArray(data) ? data : data && data.projects;
        if (!Array.isArray(projects)) {
            throw new Error("La API devolvió un formato de proyectos no válido.");
        }
        renderProjects();
        if (initialLoad) {
            authStatus.hidden = true;
            homeShell.hidden = false;
        }
    } catch (error) {
        if (initialLoad) {
            authStatus.textContent = `No se pudo validar la sesión: ${error.message}`;
        } else {
            showMessage(error.message, "error");
        }
    }
}

async function request(path, options = {}) {
    const headers = { "auth-token": token };
    if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
    }
    const response = await fetch(`${API_BASE}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });

    const raw = await response.text();
    let data = null;
    if (raw) {
        try {
            data = JSON.parse(raw);
        } catch {
            if (response.ok) {
                throw new Error("La API devolvió una respuesta no válida.");
            }
        }
    }

    if (response.status === 401 || response.status === 403) {
        logout();
        window.location.replace("./login.html");
        throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
    }
    if (!response.ok) {
        throw new Error((data && data.message) || raw || "Ocurrió un error al comunicarse con la API.");
    }
    return data;
}

function renderProjects() {
    projectList.replaceChildren();
    projectCount.textContent = `${projects.length} ${projects.length === 1 ? "proyecto" : "proyectos"}`;
    emptyState.hidden = projects.length > 0;

    projects.forEach((project) => {
        const card = document.createElement("article");
        card.className = "project-card";

        const details = document.createElement("div");
        details.className = "project-details";

        const title = document.createElement("h3");
        title.textContent = project.title || "Proyecto sin título";
        details.append(title);

        const description = document.createElement("p");
        description.className = "project-description";
        description.textContent = project.description || "";
        details.append(description);

        const technologies = Array.isArray(project.technologies) ? project.technologies : [];
        if (technologies.length) {
            const tags = document.createElement("ul");
            tags.className = "technology-list";
            technologies.forEach((technology) => {
                const tag = document.createElement("li");
                tag.textContent = technology;
                tags.append(tag);
            });
            details.append(tags);
        }

        const repositoryUrl = safeWebUrl(project.repository);
        if (repositoryUrl) {
            const repository = document.createElement("a");
            repository.className = "repository-link";
            repository.href = repositoryUrl;
            repository.target = "_blank";
            repository.rel = "noopener noreferrer";
            repository.textContent = "Ver repositorio ↗";
            details.append(repository);
        }

        const actions = document.createElement("div");
        actions.className = "project-actions";
        const editButton = document.createElement("button");
        editButton.className = "boton-secundario";
        editButton.type = "button";
        editButton.textContent = "Actualizar";
        editButton.addEventListener("click", () => openEditor(project));

        const deleteButton = document.createElement("button");
        deleteButton.className = "boton-eliminar";
        deleteButton.type = "button";
        deleteButton.textContent = "Eliminar";
        deleteButton.addEventListener("click", () => removeProject(project));
        actions.append(editButton, deleteButton);

        card.append(details, actions);
        projectList.append(card);
    });
}

function openEditor(project = null) {
    form.reset();
    editingId = project ? (project._id || project.id) : null;
    document.getElementById("editor-title").textContent = project ? "Actualizar proyecto" : "Agregar proyecto";
    submitButton.textContent = project ? "Guardar cambios" : "Guardar proyecto";
    if (project) {
        form.elements.title.value = project.title || "";
        form.elements.description.value = project.description || "";
        form.elements.technologies.value = Array.isArray(project.technologies) ? project.technologies.join(", ") : "";
        form.elements.repository.value = project.repository || "";
        form.elements.images.value = Array.isArray(project.images) ? project.images.join(", ") : "";
    }
    editor.hidden = false;
    hideMessage();
    editor.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.title.focus();
}

function closeEditor() {
    editor.hidden = true;
    form.reset();
    editingId = null;
}

async function saveProject(event) {
    event.preventDefault();
    hideMessage();
    const formData = new FormData(form);
    const repository = formData.get("repository").trim();
    const technologies = splitList(formData.get("technologies"));
    const images = splitList(formData.get("images"));

    try {
        if (repository && !safeWebUrl(repository)) {
            throw new Error("El repositorio debe ser una URL válida que comience con http:// o https://.");
        }
        if (images.some((image) => !safeWebUrl(image))) {
            throw new Error("Cada imagen debe ser una URL válida que comience con http:// o https://.");
        }

        const payload = {
            title: formData.get("title").trim(),
            description: formData.get("description").trim(),
            technologies,
            repository,
            images
        };
        if (!editingId) {
            if (!user || !user.id) {
                throw new Error("No se encontró el ID de usuario de la sesión. Cierra sesión e inicia nuevamente.");
            }
            payload.userId = user.id;
            await request("/projects", { method: "POST", body: payload });
            showMessage("El proyecto se agregó correctamente.", "success");
        } else {
            await request(`/projects/${encodeURIComponent(editingId)}`, { method: "PUT", body: payload });
            showMessage("El proyecto se actualizó correctamente.", "success");
        }
        closeEditor();
        await loadProjects();
    } catch (error) {
        showMessage(error.message, "error");
    }
}

async function removeProject(project) {
    const projectId = project._id || project.id;
    if (!projectId) {
        showMessage("No se encontró el identificador de este proyecto.", "error");
        return;
    }
    if (!window.confirm(`¿Eliminar "${project.title || "este proyecto"}"? Esta acción no se puede deshacer.`)) {
        return;
    }

    try {
        await request(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
        showMessage("El proyecto se eliminó correctamente.", "success");
        await loadProjects();
    } catch (error) {
        showMessage(error.message, "error");
    }
}

function splitList(value) {
    return value.split(",").map((item) => item.trim()).filter(Boolean);
}

function safeWebUrl(value) {
    if (!value) {
        return null;
    }
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch {
        return null;
    }
}

function showMessage(text, type) {
    message.textContent = text;
    message.className = `mensaje ${type}`;
    message.hidden = false;
}

function hideMessage() {
    message.hidden = true;
}
