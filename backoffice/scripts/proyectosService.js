import { getToken } from "./sesionService.js";

const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";

async function request(path, options) {
    const token = getToken();
    if (!token) {
        throw new Error("Tu sesión expiró. Inicia sesión nuevamente.");
    }

    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
            ...(options && options.headers),
            "auth-token": token
        }
    });
    const responseText = await response.text();
    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            if (response.ok) {
                throw new Error("La API devolvió una respuesta con formato inválido.");
            }
        }
    }

    if (!response.ok) {
        const detail = data && (data.message || data.error);
        throw new Error(detail || `La solicitud falló (HTTP ${response.status}).`);
    }

    return data;
}

function jsonOptions(method, body) {
    return {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    };
}

async function getProjects() {
    const data = await request("/projects");
    const projects = Array.isArray(data) ? data : data && data.projects;
    if (!Array.isArray(projects)) {
        throw new Error("La respuesta de la API no contiene una lista de proyectos válida.");
    }
    return projects;
}

async function getProjectById(projectId) {
    const data = await request(`/projects/${encodeURIComponent(projectId)}`);
    const project = data && (data.project || data);
    if (!project || typeof project !== "object" || Array.isArray(project)) {
        throw new Error("La API no devolvió un proyecto válido.");
    }
    return project;
}

function createProject(project) {
    return request("/projects", jsonOptions("POST", project));
}

function updateProject(projectId, project) {
    return request(`/projects/${encodeURIComponent(projectId)}`, jsonOptions("PUT", project));
}

function deleteProject(projectId) {
    return request(`/projects/${encodeURIComponent(projectId)}`, { method: "DELETE" });
}

export {
    getProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject
};
