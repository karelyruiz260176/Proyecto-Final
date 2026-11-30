import { getToken, getUser, logout } from "./sesionService.js";

const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";
const token = getToken();
const user = getUser();
let projects = [];
let editingId = null;

const elements = {
    authStatus: document.getElementById("auth-status"),
    homeShell: document.getElementById("home-shell"),
    projectList: document.getElementById("project-list"),
    projectCount: document.getElementById("project-count"),
    emptyState: document.getElementById("empty-state"),
    message: document.getElementById("project-message"),
    editor: document.getElementById("project-editor"),
    form: document.getElementById("project-form"),
    submitButton: document.getElementById("save-project")
};

if (!token) {
    window.location.replace("./login.html");
} else {
    loadProjects();
}

document.getElementById("logout").addEventListener("click", () => {
    logout();
    window.location.replace("./login.html");
});
document.getElementById("new-project").addEventListener("click", () => openEditor());
document.getElementById("cancel-edit").addEventListener("click", closeEditor);
document.getElementById("dismiss-editor").addEventListener("click", closeEditor);
elements.form.addEventListener("submit", saveProject);

async function loadProjects() {
    try {
        const data = await request("/projects");
        projects = Array.isArray(data) ? data : (data?.projects || []);
        renderProjects();
        elements.authStatus.hidden = true;
        elements.homeShell.hidden = false;
    } catch (error) {
        elements.authStatus.textContent = error.message;
    }
}

async function request(path, options = {}) {
    const headers = { "auth-token": token };
    if (options.body) {
        headers["Content-Type"] = "application/json";
    }
    const response = await fetch(`${API_BASE}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (response.status === 401 || response.status === 403) {
        logout();
        window.location.replace("./login.html");
        throw new Error("Tu sesión expiró.");
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(data?.message || "Ocurrió un error al comunicarse con la API.");
    }
    return data;
}

function renderProjects() {
    elements.projectList.replaceChildren();
    elements.projectCount.textContent = `${projects.length} ${projects.length === 1 ? "proyecto" : "proyectos"}`;
    elements.emptyState.hidden = projects.length > 0;

    projects.forEach(project => {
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

        if (Array.isArray(project.technologies) && project.technologies.length) {
            const tags = document.createElement("ul");
            tags.className = "technology-list";
            project.technologies.forEach(technology => {
                const tag = document.createElement("li");
                tag.textContent = technology;
                tags.append(tag);
            });
            details.append(tags);
        }

        if (safeWebUrl(project.repository)) {
            const repository = document.createElement("a");
            repository.className = "repository-link";
            repository.href = safeWebUrl(project.repository);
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
        elements.projectList.append(card);
    });
}

function openEditor(project = null) {
    elements.form.reset();
    editingId = project ? (project._id || project.id) : null;
    document.getElementById("editor-title").textContent = project ? "Actualizar proyecto" : "Agregar proyecto";
    elements.submitButton.textContent = project ? "Guardar cambios" : "Guardar proyecto";
    if (project) {
        elements.form.elements.title.value = project.title || "";
        elements.form.elements.description.value = project.description || "";
        elements.form.elements.technologies.value = Array.isArray(project.technologies) ? project.technologies.join(", ") : "";
        elements.form.elements.repository.value = project.repository || "";
        elements.form.elements.images.value = Array.isArray(project.images) ? project.images.join(", ") : "";
    }
    elements.editor.hidden = false;
    hideMessage();
    elements.editor.scrollIntoView({ behavior: "smooth", block: "start" });
    elements.form.elements.title.focus();
}

function closeEditor() {
    elements.editor.hidden = true;
    elements.form.reset();
    editingId = null;
}

async function saveProject(event) {
    event.preventDefault();
    hideMessage();
    const formData = new FormData(elements.form);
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
            const userId = user?.id || user?._id;
            if (!userId) {
                throw new Error("No se encontró el ID de usuario de la sesión. Cierra sesión e inicia nuevamente.");
            }
            payload.userId = userId;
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
    elements.message.textContent = text;
    elements.message.className = `mensaje ${type}`;
    elements.message.hidden = false;
}

function hideMessage() {
    elements.message.hidden = true;
}
