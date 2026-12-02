import { getToken, getUser, logout } from "./sesionService.js";

const usuario = getUser();
const idUsuario = usuario ? (usuario.id || usuario._id || usuario.email || "local") : "local";
const storageKey = "biblioteca.books.v1." + encodeURIComponent(String(idUsuario).toLowerCase());

let libros = [];
let idEditando = null;
let idPrestamo = null;

const formularioLibro = document.getElementById("book-form");
const formularioPrestamo = document.getElementById("loan-form");
const listaLibros = document.getElementById("book-list");
const mensaje = document.getElementById("library-message");

if (!getToken()) {
    window.location.replace("./login.html");
} else {
    iniciar();
}

function iniciar() {
    document.getElementById("logout").addEventListener("click", cerrarSesion);
    document.getElementById("welcome-user").textContent = usuario && usuario.name
        ? "Hola, " + usuario.name : "";
    document.getElementById("new-book").addEventListener("click", function () {
        abrirFormulario();
    });
    document.getElementById("cancel-edit").addEventListener("click", cerrarFormulario);
    document.getElementById("dismiss-editor").addEventListener("click", cerrarFormulario);
    document.getElementById("book-search").addEventListener("input", mostrarLibros);
    document.getElementById("category-filter").addEventListener("change", mostrarLibros);
    formularioLibro.addEventListener("submit", guardarLibro);
    formularioPrestamo.addEventListener("submit", guardarPrestamo);
    document.getElementById("dismiss-loan").addEventListener("click", cerrarPrestamo);
    document.getElementById("cancel-loan").addEventListener("click", cerrarPrestamo);

    try {
        libros = JSON.parse(localStorage.getItem(storageKey) || "[]");
        if (!Array.isArray(libros)) {
            throw new Error("Los datos guardados no tienen un formato válido.");
        }
        mostrarLibros();
        document.getElementById("auth-status").hidden = true;
        document.getElementById("home-shell").hidden = false;
    } catch (error) {
        document.getElementById("auth-status").textContent =
            "No se pudo cargar el catálogo: " + error.message;
    }
}

function cerrarSesion() {
    logout();
    window.location.replace("./login.html");
}

function guardarCambios(nuevosLibros) {
    try {
        localStorage.setItem(storageKey, JSON.stringify(nuevosLibros));
        libros = nuevosLibros;
        mostrarLibros();
        return true;
    } catch (error) {
        mostrarMensaje("No se pudieron guardar los cambios: " + error.message, "error");
        return false;
    }
}

function mostrarLibros() {
    const filtro = document.getElementById("category-filter");
    const categoriaSeleccionada = filtro.value;
    const categorias = [];

    for (let i = 0; i < libros.length; i++) {
        if (libros[i].category && categorias.indexOf(libros[i].category) === -1) {
            categorias.push(libros[i].category);
        }
    }
    categorias.sort();

    filtro.replaceChildren();
    const opcionTodas = document.createElement("option");
    opcionTodas.value = "";
    opcionTodas.textContent = "Todos los géneros";
    filtro.appendChild(opcionTodas);

    for (let i = 0; i < categorias.length; i++) {
        const opcion = document.createElement("option");
        opcion.value = categorias[i];
        opcion.textContent = categorias[i];
        filtro.appendChild(opcion);
    }
    filtro.value = categoriaSeleccionada;

    let ejemplaresDisponibles = 0;
    let prestamosActivos = 0;
    for (let i = 0; i < libros.length; i++) {
        const prestados = contarPrestamos(libros[i]);
        prestamosActivos += prestados;
        ejemplaresDisponibles += Math.max(0, libros[i].copies - prestados);
    }
    document.getElementById("stat-titles").textContent = libros.length;
    document.getElementById("stat-available").textContent = ejemplaresDisponibles;
    document.getElementById("stat-loans").textContent = prestamosActivos;

    const busqueda = document.getElementById("book-search").value.toLowerCase().trim();
    const librosVisibles = [];
    for (let i = 0; i < libros.length; i++) {
        const textoLibro = (libros[i].title + " " + libros[i].author).toLowerCase();
        const coincideBusqueda = textoLibro.indexOf(busqueda) !== -1;
        const coincideCategoria = !filtro.value || libros[i].category === filtro.value;
        if (coincideBusqueda && coincideCategoria) {
            librosVisibles.push(libros[i]);
        }
    }

    const cantidad = librosVisibles.length;
    document.getElementById("book-count").textContent =
        cantidad + (cantidad === 1 ? " título" : " títulos");
    document.getElementById("empty-state").hidden = cantidad > 0;

    if (libros.length > 0 && cantidad === 0) {
        document.getElementById("empty-title").textContent = "No encontramos libros";
        document.getElementById("empty-description").textContent =
            "Prueba con otro término o selecciona un género diferente.";
    } else {
        document.getElementById("empty-title").textContent = "Tu catálogo está vacío";
        document.getElementById("empty-description").textContent =
            "Agrega el primer libro para comenzar a organizar tu biblioteca.";
    }

    listaLibros.replaceChildren();
    for (let i = 0; i < librosVisibles.length; i++) {
        listaLibros.appendChild(crearTarjeta(librosVisibles[i]));
    }
}

function crearTarjeta(libro) {
    const disponibles = libro.copies - contarPrestamos(libro);
    const tarjeta = document.createElement("article");
    tarjeta.className = "book-card";

    const info = document.createElement("div");
    info.className = "book-info";
    info.appendChild(crearElemento("span", "book-category", libro.category));
    info.appendChild(crearElemento("h3", "", libro.title));
    info.appendChild(crearElemento("p", "book-author", "Por " + libro.author));

    let detalles = "";
    if (libro.year) detalles += libro.year + " · ";
    detalles += disponibles + " de " + libro.copies + " disponibles";
    info.appendChild(crearElemento("p", "book-metadata", detalles));

    const estado = disponibles > 0 ? "Disponible" : "Todos prestados";
    const claseEstado = disponibles > 0 ? "is-available" : "is-unavailable";
    info.appendChild(crearElemento("span", "availability " + claseEstado, estado));
    tarjeta.appendChild(info);

    const acciones = document.createElement("div");
    acciones.className = "book-actions";
    if (disponibles > 0) {
        const botonPrestar = crearBoton("Prestar", "boton-secundario");
        botonPrestar.addEventListener("click", function () {
            abrirPrestamo(libro.id);
        });
        acciones.appendChild(botonPrestar);
    }

    const botonEditar = crearBoton("Editar", "boton-secundario");
    botonEditar.addEventListener("click", function () {
        abrirFormulario(libro);
    });
    acciones.appendChild(botonEditar);

    const botonEliminar = crearBoton("Eliminar", "boton-eliminar");
    botonEliminar.addEventListener("click", function () {
        eliminarLibro(libro);
    });
    acciones.appendChild(botonEliminar);
    tarjeta.appendChild(acciones);

    const prestamos = crearPrestamos(libro);
    if (prestamos) tarjeta.appendChild(prestamos);
    return tarjeta;
}

function crearPrestamos(libro) {
    let cantidad = 0;
    for (let i = 0; i < libro.loans.length; i++) {
        if (!libro.loans[i].returnedAt) cantidad++;
    }
    if (cantidad === 0) return null;

    const seccion = document.createElement("section");
    seccion.className = "active-loans";
    seccion.appendChild(crearElemento("h4", "", "Préstamos activos (" + cantidad + ")"));

    const lista = document.createElement("ul");
    for (let i = 0; i < libro.loans.length; i++) {
        const prestamo = libro.loans[i];
        if (prestamo.returnedAt) continue;

        const fila = document.createElement("li");
        fila.appendChild(crearElemento("span", "",
            prestamo.borrower + " · devolución: " + formatearFecha(prestamo.dueDate)));
        const botonDevolver = crearBoton("Registrar devolución", "return-button");
        botonDevolver.addEventListener("click", function () {
            devolverLibro(libro, prestamo);
        });
        fila.appendChild(botonDevolver);
        lista.appendChild(fila);
    }
    seccion.appendChild(lista);
    return seccion;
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

function abrirFormulario(libro) {
    formularioLibro.reset();
    idEditando = libro ? libro.id : null;
    document.getElementById("editor-title").textContent =
        libro ? "Editar libro" : "Agregar libro";
    document.getElementById("save-book").textContent =
        libro ? "Guardar cambios" : "Guardar libro";

    if (libro) {
        formularioLibro.elements.title.value = libro.title;
        formularioLibro.elements.author.value = libro.author;
        formularioLibro.elements.category.value = libro.category;
        formularioLibro.elements.year.value = libro.year || "";
        formularioLibro.elements.copies.value = libro.copies;
    }

    document.getElementById("book-editor").hidden = false;
    mensaje.hidden = true;
    document.getElementById("book-editor").scrollIntoView();
    formularioLibro.elements.title.focus();
}

function cerrarFormulario() {
    document.getElementById("book-editor").hidden = true;
    formularioLibro.reset();
    idEditando = null;
}

function guardarLibro(evento) {
    evento.preventDefault();
    const datos = new FormData(formularioLibro);
    const titulo = datos.get("title").trim();
    const autor = datos.get("author").trim();
    const categoria = datos.get("category").trim();
    const anio = datos.get("year") ? Number(datos.get("year")) : null;
    const ejemplares = Number(datos.get("copies"));

    let libroAnterior = null;
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id === idEditando) libroAnterior = libros[i];
    }

    const libro = {
        id: libroAnterior ? libroAnterior.id : crearId(),
        title: titulo,
        author: autor,
        category: categoria,
        year: anio,
        copies: ejemplares,
        loans: libroAnterior ? libroAnterior.loans : []
    };

    if (ejemplares < contarPrestamos(libro)) {
        mostrarMensaje("No puedes registrar menos ejemplares que los que están prestados.", "error");
        return;
    }

    const nuevosLibros = [];
    let libroActualizado = false;
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id === libro.id) {
            nuevosLibros.push(libro);
            libroActualizado = true;
        } else {
            nuevosLibros.push(libros[i]);
        }
    }
    if (!libroActualizado) nuevosLibros.unshift(libro);

    if (guardarCambios(nuevosLibros)) {
        cerrarFormulario();
        mostrarMensaje(libroAnterior ? "Libro actualizado correctamente." : "Libro agregado al catálogo.", "success");
    }
}

function eliminarLibro(libro) {
    if (contarPrestamos(libro) > 0) {
        mostrarMensaje("Registra la devolución antes de eliminar este libro.", "error");
        return;
    }
    if (!confirm("¿Eliminar " + libro.title + " del catálogo?")) return;

    const nuevosLibros = [];
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id !== libro.id) nuevosLibros.push(libros[i]);
    }
    if (guardarCambios(nuevosLibros)) {
        mostrarMensaje("Libro eliminado del catálogo.", "success");
    }
}

function abrirPrestamo(idLibro) {
    const libro = buscarLibro(idLibro);
    if (!libro || libro.copies - contarPrestamos(libro) < 1) {
        mostrarMensaje("No hay ejemplares disponibles para prestar.", "error");
        return;
    }

    idPrestamo = idLibro;
    formularioPrestamo.reset();
    document.getElementById("loan-book-title").textContent = libro.title;
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + 14);
    formularioPrestamo.elements.dueDate.value = fechaInput(fecha);
    formularioPrestamo.elements.dueDate.min = fechaInput(new Date());
    document.getElementById("loan-dialog").showModal();
    formularioPrestamo.elements.borrower.focus();
}

function cerrarPrestamo() {
    document.getElementById("loan-dialog").close();
    idPrestamo = null;
}

function guardarPrestamo(evento) {
    evento.preventDefault();
    const libro = buscarLibro(idPrestamo);
    if (!libro || libro.copies - contarPrestamos(libro) < 1) {
        cerrarPrestamo();
        mostrarMensaje("No hay ejemplares disponibles para prestar.", "error");
        return;
    }

    const datos = new FormData(formularioPrestamo);
    const prestamo = {
        id: crearId(),
        borrower: datos.get("borrower").trim(),
        dueDate: datos.get("dueDate"),
        returnedAt: null
    };

    const nuevosLibros = [];
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id === libro.id) {
            const copia = Object.assign({}, libros[i]);
            copia.loans = libros[i].loans.concat(prestamo);
            nuevosLibros.push(copia);
        } else {
            nuevosLibros.push(libros[i]);
        }
    }

    if (guardarCambios(nuevosLibros)) {
        cerrarPrestamo();
        mostrarMensaje("Préstamo registrado para " + libro.title + ".", "success");
    }
}

function devolverLibro(libro, prestamo) {
    const nuevosLibros = [];
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id === libro.id) {
            const copia = Object.assign({}, libros[i]);
            copia.loans = [];
            for (let j = 0; j < libros[i].loans.length; j++) {
                const prestamoActual = Object.assign({}, libros[i].loans[j]);
                if (prestamoActual.id === prestamo.id) {
                    prestamoActual.returnedAt = new Date().toISOString();
                }
                copia.loans.push(prestamoActual);
            }
            nuevosLibros.push(copia);
        } else {
            nuevosLibros.push(libros[i]);
        }
    }
    if (guardarCambios(nuevosLibros)) {
        mostrarMensaje("Devolución registrada.", "success");
    }
}

function buscarLibro(id) {
    for (let i = 0; i < libros.length; i++) {
        if (libros[i].id === id) return libros[i];
    }
    return null;
}

function contarPrestamos(libro) {
    let total = 0;
    for (let i = 0; i < libro.loans.length; i++) {
        if (!libro.loans[i].returnedAt) total++;
    }
    return total;
}

function crearId() {
    return Date.now().toString() + Math.floor(Math.random() * 1000).toString();
}

function fechaInput(fecha) {
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");
    return fecha.getFullYear() + "-" + mes + "-" + dia;
}

function formatearFecha(valor) {
    const partes = valor.split("-");
    return partes[2] + "/" + partes[1] + "/" + partes[0];
}

function mostrarMensaje(texto, tipo) {
    mensaje.textContent = texto;
    mensaje.className = "mensaje " + tipo;
    mensaje.hidden = false;
}
