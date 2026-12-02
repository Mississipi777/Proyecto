// =====================================================
//  LOGIN - manejo de sesión
// =====================================================

const formLogin = document.getElementById("formLogin");
const mensajeLogin = document.getElementById("mensajeLogin");
const btnEntrar = document.getElementById("btnEntrar");

// 1) Al abrir la página: si ya hay una sesión guardada, entra directo al panel
//    (mantiene conectado al usuario sin pedir credenciales otra vez)
async function revisarSesionGuardada() {
    try {
        const { data, error } = await supabaseCliente.auth.getSession();
        if (error) throw error;

        if (data.session) {
            window.location.href = "panel.html";
        }
    } catch (error) {
        console.error("Error al revisar la sesión:", error.message);
    }
}

// 2) Inicio de sesión con correo y contraseña
async function iniciarSesion(evento) {
    evento.preventDefault();   // evita que el formulario recargue la página

    const correo = document.getElementById("txtCorreo").value.trim();
    const password = document.getElementById("txtPassword").value;

    mostrarMensaje("Verificando...", "");
    btnEntrar.disabled = true;

    try {
        const { error } = await supabaseCliente.auth.signInWithPassword({
            email: correo,
            password: password
        });

        if (error) throw error;

        mostrarMensaje("¡Bienvenida!", "exito");
        window.location.href = "panel.html";

    } catch (error) {
        // Manejo de errores: se traduce el error más común
        if (error.message.includes("Invalid login credentials")) {
            mostrarMensaje("Correo o contraseña incorrectos.", "error");
        } else {
            mostrarMensaje("No se pudo iniciar sesión: " + error.message, "error");
        }
    } finally {
        btnEntrar.disabled = false;
    }
}

function mostrarMensaje(texto, tipo) {
    mensajeLogin.textContent = texto;
    mensajeLogin.className = "mensaje " + tipo;
}

formLogin.addEventListener("submit", iniciarSesion);
revisarSesionGuardada();
