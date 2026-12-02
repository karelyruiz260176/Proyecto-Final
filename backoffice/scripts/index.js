import { getUser, getToken, logout } from "./sesionService.js";
import {
    getProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject
} from "./proyectosService.js";

const usuario = getUser();
const formulario = document.getElementById("project-form");
const listaProyectos = document.getElementById("project-list");
const mensaje = document.getElementById("project-message");
let proyectos = [];
let idEditando = null;

if (!getToken()) {
    window.location.replace("./login.html");
} else {
    iniciar();
}

function iniciar() {
    document.getElementById("logout").addEventListener("click", cerrarSesion);
    document.getElementById("welcome-user").textContent =
        usuario && usuario.name ? `Hola, ${usuario.name}` : "";
    document.getElementById("new-project").addEventListener("click", () => abrirFormulario());
    document.getElementById("cancel-edit").addEventListener("click", cerrarFormulario);
    document.getElementById("dismiss-editor").addEventListener("click", cerrarFormulario);
    document.getElementById("project-search").addEventListener("input", mostrarProyectos);
    formulario.addEventListener("submit", guardarProyecto);

    document.getElementById("auth-status").hidden = true;
    document.getElementById("home-shell").hidden = false;
    cargarProyectos().catch((error) => {
        mostrarMensaje(`No se pudieron cargar los proyectos: ${error.message}`, "error");
    });
}

function cerrarSesion() {
    logout();
    window.location.replace("./login.html");
}

async function cargarProyectos() {
    proyectos = await getProjects();
    mostrarProyectos();
}

function mostrarProyectos() {
    const busqueda = document.getElementById("project-search").value.toLowerCase().trim();
    const proyectosVisibles = proyectos.filter((proyecto) => {
        const tecnologias = Array.isArray(proyecto.technologies) ? proyecto.technologies : [];
        const texto = [
            proyecto.title,
            proyecto.description,
            ...tecnologias
        ].filter(Boolean).join(" ").toLowerCase();
        return texto.includes(busqueda);
    });
    const tecnologiasUnicas = new Set();
    proyectos.forEach((proyecto) => {
        (Array.isArray(proyecto.technologies) ? proyecto.technologies : [])
            .forEach((tecnologia) => tecnologiasUnicas.add(String(tecnologia).toLowerCase()));
    });

    document.getElementById("stat-projects").textContent = proyectos.length;
    document.getElementById("stat-technologies").textContent = tecnologiasUnicas.size;
    document.getElementById("stat-repositories").textContent =
        proyectos.filter((proyecto) => proyecto.repository).length;
    document.getElementById("project-count").textContent =
        `${proyectosVisibles.length} ${proyectosVisibles.length === 1 ? "proyecto" : "proyectos"}`;
    document.getElementById("empty-state").hidden = proyectosVisibles.length > 0;

    if (proyectos.length > 0 && proyectosVisibles.length === 0) {
        document.getElementById("empty-title").textContent = "No encontramos proyectos";
        document.getElementById("empty-description").textContent =
            "Prueba con otro término de búsqueda.";
    } else {
        document.getElementById("empty-title").textContent = "Aún no tienes proyectos";
        document.getElementById("empty-description").textContent =
            "Agrega el primer proyecto para mostrarlo en tu portafolio.";
    }

    listaProyectos.replaceChildren();
    proyectosVisibles.forEach((proyecto) => listaProyectos.appendChild(crearTarjeta(proyecto)));
}

function crearTarjeta(proyecto) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "project-card";

    const informacion = document.createElement("div");
    informacion.className = "project-info";
    informacion.appendChild(crearElemento("h3", "", proyecto.title || "Proyecto sin título"));
    informacion.appendChild(crearElemento("p", "project-description", proyecto.description || ""));

    const tecnologias = Array.isArray(proyecto.technologies) ? proyecto.technologies : [];
    if (tecnologias.length) {
        const listaTecnologias = document.createElement("ul");
        listaTecnologias.className = "technology-list";
        tecnologias.forEach((tecnologia) => {
            listaTecnologias.appendChild(crearElemento("li", "technology-tag", String(tecnologia)));
        });
        informacion.appendChild(listaTecnologias);
    }

    if (proyecto.repository) {
        const repositorio = crearEnlace(proyecto.repository, "Ver repositorio");
        if (repositorio) {
            repositorio.className = "project-link";
            informacion.appendChild(repositorio);
        }
    }

    tarjeta.appendChild(informacion);

    const acciones = document.createElement("div");
    acciones.className = "project-actions";
    const projectId = proyecto._id || proyecto.id;
    const botonEditar = crearBoton("Editar", "boton-secundario");
    botonEditar.disabled = !projectId;
    botonEditar.addEventListener("click", () => editarProyecto(projectId));
    acciones.appendChild(botonEditar);

    const botonEliminar = crearBoton("Eliminar", "boton-eliminar");
    botonEliminar.disabled = !projectId;
    botonEliminar.addEventListener("click", () => eliminarProyecto(proyecto));
    acciones.appendChild(botonEliminar);
    tarjeta.appendChild(acciones);
    return tarjeta;
}

function crearElemento(tipo, clase, texto) {
    const elemento = document.createElement(tipo);
    elemento.className = clase;
    elemento.textContent = texto;
    return elemento;
}

function crearBoton(texto, clase) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = clase;
    boton.textContent = texto;
    return boton;
}

function crearEnlace(valor, texto) {
    try {
        const url = new URL(valor);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        const enlace = document.createElement("a");
        enlace.href = url.href;
        enlace.target = "_blank";
        enlace.rel = "noopener noreferrer";
        enlace.textContent = texto;
        return enlace;
    } catch {
        return null;
    }
}

function abrirFormulario(proyecto) {
    formulario.reset();
    idEditando = proyecto ? (proyecto._id || proyecto.id) : null;
    document.getElementById("editor-title").textContent =
        proyecto ? "Editar proyecto" : "Agregar proyecto";
    document.getElementById("save-project").textContent =
        proyecto ? "Guardar cambios" : "Guardar proyecto";

    if (proyecto) {
        formulario.elements.title.value = proyecto.title || "";
        formulario.elements.description.value = proyecto.description || "";
        formulario.elements.technologies.value =
            Array.isArray(proyecto.technologies) ? proyecto.technologies.join("\n") : "";
        formulario.elements.repository.value = proyecto.repository || "";
    }

    document.getElementById("project-editor").hidden = false;
    mensaje.hidden = true;
    document.getElementById("project-editor").scrollIntoView({ behavior: "smooth", block: "start" });
    formulario.elements.title.focus();
}

async function editarProyecto(projectId) {
    try {
        const proyecto = await getProjectById(projectId);
        abrirFormulario(proyecto);
    } catch (error) {
        mostrarMensaje(`No se pudo cargar el proyecto: ${error.message}`, "error");
    }
}

function cerrarFormulario() {
    document.getElementById("project-editor").hidden = true;
    formulario.reset();
    idEditando = null;
}

async function guardarProyecto(evento) {
    evento.preventDefault();
    const estabaEditando = Boolean(idEditando);
    const userId = usuario && (usuario.id || usuario._id);
    if (!estabaEditando && !userId) {
        mostrarMensaje("No se encontró el identificador de tu cuenta. Inicia sesión nuevamente.", "error");
        return;
    }

    const datos = new FormData(formulario);
    const title = datos.get("title").trim();
    const description = datos.get("description").trim();
    const repository = datos.get("repository").trim();
    if (!title || !description) {
        mostrarMensaje("El título y la descripción son obligatorios.", "error");
        return;
    }
    if (repository && !esUrlWeb(repository)) {
        mostrarMensaje("La URL del repositorio debe comenzar con http:// o https://.", "error");
        return;
    }

    const proyecto = {
        title,
        description,
        technologies: dividirLista(datos.get("technologies"), /[,\r\n]+/),
        repository
    };
    if (!proyecto.repository) delete proyecto.repository;
    if (!idEditando) proyecto.userId = userId;

    const botonGuardar = document.getElementById("save-project");
    botonGuardar.disabled = true;
    try {
        if (idEditando) {
            await updateProject(idEditando, proyecto);
        } else {
            await createProject(proyecto);
        }
    } catch (error) {
        mostrarMensaje(`No se pudo guardar el proyecto: ${error.message}`, "error");
        return;
    } finally {
        botonGuardar.disabled = false;
    }

    cerrarFormulario();
    try {
        await cargarProyectos();
        mostrarMensaje(estabaEditando ? "Proyecto actualizado correctamente." : "Proyecto agregado correctamente.", "success");
    } catch (error) {
        mostrarMensaje(`El proyecto se guardó, pero no se pudo actualizar la lista: ${error.message}`, "error");
    }
}

async function eliminarProyecto(proyecto) {
    const projectId = proyecto._id || proyecto.id;
    if (!confirm(`¿Eliminar "${proyecto.title || "este proyecto"}" del portafolio?`)) return;

    try {
        await deleteProject(projectId);
    } catch (error) {
        mostrarMensaje(`No se pudo eliminar el proyecto: ${error.message}`, "error");
        return;
    }

    try {
        await cargarProyectos();
        mostrarMensaje("Proyecto eliminado correctamente.", "success");
    } catch (error) {
        mostrarMensaje(`El proyecto se eliminó, pero no se pudo actualizar la lista: ${error.message}`, "error");
    }
}

function dividirLista(valor, separador) {
    return String(valor)
        .split(separador)
        .map((elemento) => elemento.trim())
        .filter(Boolean);
}

function esUrlWeb(valor) {
    try {
        const url = new URL(valor);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

function mostrarMensaje(texto, tipo) {
    mensaje.textContent = texto;
    mensaje.className = `mensaje ${tipo}`;
    mensaje.hidden = false;
}
