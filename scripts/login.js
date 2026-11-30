import { getToken, saveToken, saveUser } from "./sesionService.js";

const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";
const formulario = document.getElementById("login");
const mensaje = document.getElementById("login-message");

if (getToken()) {
    window.location.replace("./index.html");
}

formulario.addEventListener("submit", async (event) => {
    event.preventDefault();
    mensaje.hidden = true;

    const submitButton = formulario.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Iniciando sesión...";

    try {
        const formData = new FormData(formulario);
        const result = await login({
            email: formData.get("email"),
            password: formData.get("password")
        });
        saveToken(result.token);
        if (result.user) {
            saveUser(result.user);
        }
        window.location.replace("./index.html");
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = "Entrar";
    }
});

async function login({ email, password }) {
    const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || "No fue posible iniciar sesión.");
    }
    if (!data.token) {
        throw new Error("La respuesta de la API no incluyó un token.");
    }
    return data;
}
