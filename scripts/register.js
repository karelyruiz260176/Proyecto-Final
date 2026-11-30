const API_BASE = "https://portfolio-api-three-black.vercel.app/api/v1";
const formulario = document.getElementById("register");
const mensaje = document.getElementById("register-message");

formulario.addEventListener("submit", async (event) => {
    event.preventDefault();
    mensaje.hidden = true;

    const formData = new FormData(formulario);
    const password = formData.get("password");
    if (password !== formData.get("confirmPassword")) {
        mensaje.textContent = "Las contraseñas no coinciden.";
        mensaje.hidden = false;
        return;
    }

    const submitButton = formulario.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Registrando...";
    try {
        await register({
            name: formData.get("name"),
            email: formData.get("email"),
            itsonId: formData.get("itsonId"),
            password
        });
        window.location.replace("./login.html");
    } catch (error) {
        mensaje.textContent = error.message;
        mensaje.hidden = false;
        submitButton.disabled = false;
        submitButton.textContent = "Registrarse";
    }
});

async function register(user) {
    const response = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user)
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || "No fue posible registrar la cuenta.");
    }
    return data;
}
