const API_URL = "https://portfolio-api-three-black.vercel.app/api/v1";
const config = window.PORTFOLIO_CONFIG || {};
const projectList = document.getElementById("project-list");
const projectStatus = document.getElementById("project-status");
const retryButton = document.getElementById("retry-projects");

if (config.name) {
  document.title = `Portafolio | ${config.name}`;
  document.getElementById("brand-name").textContent = config.name;
  document.getElementById("footer-name").textContent = config.name;
}

retryButton.addEventListener("click", loadProjects);
loadProjects();

async function loadProjects() {
  const itsonId = (config.itsonId || "").trim();
  projectList.replaceChildren();
  retryButton.hidden = true;

  if (!/^\d{6}$/.test(itsonId)) {
    projectStatus.textContent = "Configura tu ID ITSON de seis dígitos en config.js.";
    return;
  }

  projectStatus.textContent = "Cargando proyectos...";

  try {
    const response = await fetch(
      `${API_URL}/publicProjects/${itsonId}`,
      { headers: { Accept: "application/json" } }
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error((data && data.message) || `Error ${response.status}`);
    }

    const projects = Array.isArray(data) ? data : data && data.projects;
    if (!Array.isArray(projects)) {
      throw new Error("La respuesta no contiene proyectos.");
    }

    showProjects(projects);
  } catch (error) {
    projectStatus.textContent = `No se pudieron cargar los proyectos: ${error.message}`;
    retryButton.hidden = false;
  }
}

function showProjects(projects) {
  projectList.replaceChildren();

  if (projects.length === 0) {
    projectStatus.textContent = "No hay proyectos publicados.";
    return;
  }

  projectStatus.textContent = projects.length === 1
    ? "1 proyecto publicado"
    : `${projects.length} proyectos publicados`;
  projects.forEach((project) => projectList.appendChild(createProject(project || {})));
}

function createProject(project) {
  const card = document.createElement("article");
  card.className = "project-card";

  const title = document.createElement("h3");
  title.textContent = project.title || "Proyecto sin título";
  card.appendChild(title);

  const description = document.createElement("p");
  description.className = "project-description";
  description.textContent = project.description || "Sin descripción.";
  card.appendChild(description);

  const techList = Array.isArray(project.technologies)
    ? project.technologies.filter((technology) =>
      typeof technology === "string" && technology.trim())
    : [];

  if (techList.length) {
    const technologies = document.createElement("ul");
    technologies.className = "technology-list";

    techList.forEach((technology) => {
      const item = document.createElement("li");
      item.className = "technology-tag";
      item.textContent = technology;
      technologies.appendChild(item);
    });

    card.appendChild(technologies);
  }

  const repository = getWebUrl(project.repository);
  if (repository) {
    const link = document.createElement("a");
    link.className = "project-link";
    link.href = repository;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Ver repositorio";
    card.appendChild(link);
  }

  return card;
}

function getWebUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}
