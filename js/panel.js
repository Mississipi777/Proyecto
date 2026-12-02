// =====================================================
//  PANEL PRINCIPAL - documentos, carpetas, buscador
// =====================================================

let usuario = null;            // usuario con sesión iniciada
let documentos = [];           // todos los documentos traídos de la BD
let carpetaActual = "Todas";   // carpeta seleccionada en la barra lateral

// Elementos de la página
const listaDocumentos = document.getElementById("listaDocumentos");
const mensajePanel = document.getElementById("mensajePanel");
const cargando = document.getElementById("cargando");
const txtBuscar = document.getElementById("txtBuscar");
const ventanaDocumento = document.getElementById("ventanaDocumento");
const formDocumento = document.getElementById("formDocumento");
const mensajeVentana = document.getElementById("mensajeVentana");
const btnGuardar = document.getElementById("btnGuardar");
const ventanaVer = document.getElementById("ventanaVer");


// =====================================================
//  MANEJO DE SESIÓN
// =====================================================

// Protección de sesión: si no hay sesión iniciada, regresa al login
async function protegerPagina() {
    try {
        const { data, error } = await supabaseCliente.auth.getSession();
        if (error) throw error;

        if (!data.session) {
            window.location.href = "index.html";
            return;
        }

        usuario = data.session.user;
        document.getElementById("correoUsuario").textContent = usuario.email;
        await cargarDocumentos();

    } catch (error) {
        mostrarMensaje(mensajePanel, "Error al verificar la sesión: " + error.message, "error");
    }
}

// Cierre de sesión
async function cerrarSesion() {
    try {
        const { error } = await supabaseCliente.auth.signOut();
        if (error) throw error;
        window.location.href = "index.html";
    } catch (error) {
        mostrarMensaje(mensajePanel, "No se pudo cerrar sesión: " + error.message, "error");
    }
}

// Si la sesión se cierra (o expira) en otra pestaña, también regresa al login
supabaseCliente.auth.onAuthStateChange(function (evento) {
    if (evento === "SIGNED_OUT") {
        window.location.href = "index.html";
    }
});


// =====================================================
//  PETICIONES A LA BASE DE DATOS (tabla)
// =====================================================

// Consultar todos los documentos del usuario
async function cargarDocumentos() {
    cargando.classList.remove("oculto");
    try {
        const { data, error } = await supabaseCliente
            .from(TABLA)
            .select("*")
            .order("created_at", { ascending: false });

        if (error) throw error;

        documentos = data;
        await obtenerEnlaces();     // enlaces para ver las imágenes y PDF
        actualizarContadores();
        mostrarDocumentos();

    } catch (error) {
        mostrarMensaje(mensajePanel, "Error al cargar los documentos: " + error.message, "error");
    } finally {
        cargando.classList.add("oculto");
    }
}

// Guardar: inserta uno nuevo o edita uno existente
async function guardarDocumento(evento) {
    evento.preventDefault();

    const id = document.getElementById("txtId").value;
    const archivo = document.getElementById("fileArchivo").files[0];

    const datos = {
        nombre: document.getElementById("txtNombre").value.trim(),
        tipo_documento: document.getElementById("selTipo").value,
        carpeta: document.getElementById("selCarpeta").value,
        descripcion: document.getElementById("txtDescripcion").value.trim()
    };

    // Validaciones antes de mandar a Supabase
    if (!id && !archivo) {
        mostrarMensaje(mensajeVentana, "Selecciona un archivo para subir.", "error");
        return;
    }
    if (archivo && archivo.size > 10 * 1024 * 1024) {
        mostrarMensaje(mensajeVentana, "El archivo pesa más de 10 MB.", "error");
        return;
    }

    btnGuardar.disabled = true;
    mostrarMensaje(mensajeVentana, "Guardando...", "");

    try {
        // Si hay archivo nuevo, primero se sube al Storage
        if (archivo) {
            datos.archivo_ruta = await subirArchivo(archivo);
            datos.archivo_tipo = archivo.type;
        }

        if (id) {
            // EDITAR
            const anterior = documentos.find(d => d.id == id);
            const { error } = await supabaseCliente.from(TABLA).update(datos).eq("id", id);
            if (error) throw error;

            // si se cambió el archivo, se borra el anterior del Storage
            if (archivo && anterior) await borrarArchivo(anterior.archivo_ruta);
            mostrarMensaje(mensajePanel, "Documento actualizado.", "exito");
        } else {
            // INSERTAR
            const { error } = await supabaseCliente.from(TABLA).insert(datos);
            if (error) throw error;
            mostrarMensaje(mensajePanel, "Documento guardado.", "exito");
        }

        cerrarVentana();
        await cargarDocumentos();

    } catch (error) {
        mostrarMensaje(mensajeVentana, "Error al guardar: " + error.message, "error");
    } finally {
        btnGuardar.disabled = false;
    }
}

// Eliminar: borra el registro de la tabla y el archivo del Storage
async function eliminarDocumento(id) {
    const doc = documentos.find(d => d.id == id);
    if (!confirm("¿Eliminar \"" + doc.nombre + "\"? Esta acción no se puede deshacer.")) return;

    try {
        const { error } = await supabaseCliente.from(TABLA).delete().eq("id", id);
        if (error) throw error;

        await borrarArchivo(doc.archivo_ruta);
        mostrarMensaje(mensajePanel, "Documento eliminado.", "exito");
        await cargarDocumentos();

    } catch (error) {
        mostrarMensaje(mensajePanel, "Error al eliminar: " + error.message, "error");
    }
}


// =====================================================
//  PETICIONES DE ALMACENAMIENTO (Storage)
// =====================================================

// Sube el archivo a la carpeta del usuario y regresa su ruta
async function subirArchivo(archivo) {
    const nombreLimpio = archivo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const ruta = usuario.id + "/" + Date.now() + "_" + nombreLimpio;

    const { error } = await supabaseCliente.storage.from(BUCKET).upload(ruta, archivo);
    if (error) throw error;

    return ruta;
}

async function borrarArchivo(ruta) {
    const { error } = await supabaseCliente.storage.from(BUCKET).remove([ruta]);
    if (error) console.error("No se pudo borrar el archivo:", error.message);
}

// El bucket es privado: se piden enlaces temporales (1 hora) para ver los archivos
async function obtenerEnlaces() {
    if (documentos.length === 0) return;

    const rutas = documentos.map(d => d.archivo_ruta);
    const { data, error } = await supabaseCliente.storage.from(BUCKET).createSignedUrls(rutas, 3600);
    if (error) throw error;

    documentos.forEach(function (doc, i) {
        doc.enlace = data[i] ? data[i].signedUrl : null;
    });
}


// =====================================================
//  MOSTRAR EN PANTALLA
// =====================================================

function mostrarDocumentos() {
    const texto = txtBuscar.value.trim().toLowerCase();

    // Filtra por carpeta y por lo escrito en el buscador
    const filtrados = documentos.filter(function (doc) {
        const enCarpeta = carpetaActual === "Todas" || doc.carpeta === carpetaActual;
        const coincide = (doc.nombre + " " + doc.tipo_documento + " " + (doc.descripcion || ""))
            .toLowerCase()
            .includes(texto);
        return enCarpeta && coincide;
    });

    listaDocumentos.innerHTML = "";

    if (filtrados.length === 0) {
        listaDocumentos.innerHTML = '<div class="vacio">📂 No hay documentos aquí todavía.</div>';
        return;
    }

    filtrados.forEach(function (doc) {
        listaDocumentos.appendChild(crearTarjeta(doc));
    });
}

function crearTarjeta(doc) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta";

    const esImagen = doc.archivo_tipo && doc.archivo_tipo.startsWith("image/");
    const vista = esImagen && doc.enlace
        ? '<img src="' + doc.enlace + '" alt="">'
        : "📄";

    tarjeta.innerHTML =
        '<div class="tarjeta-vista">' + vista + '</div>' +
        '<div class="tarjeta-cuerpo">' +
            '<h3></h3>' +
            '<span class="etiqueta"></span>' +
            '<p></p>' +
        '</div>' +
        '<div class="tarjeta-botones">' +
            '<button class="boton boton-claro boton-chico btn-editar">Editar</button>' +
            '<button class="boton boton-peligro boton-chico btn-eliminar">Eliminar</button>' +
        '</div>';

    // textContent evita que se interprete HTML escrito por el usuario
    tarjeta.querySelector("h3").textContent = doc.nombre;
    tarjeta.querySelector(".etiqueta").textContent = doc.tipo_documento;
    tarjeta.querySelector("p").textContent = doc.descripcion || doc.carpeta;

    tarjeta.querySelector(".tarjeta-vista").onclick = () => verDocumento(doc);
    tarjeta.querySelector(".btn-editar").onclick = () => abrirVentana(doc);
    tarjeta.querySelector(".btn-eliminar").onclick = () => eliminarDocumento(doc.id);

    return tarjeta;
}

function actualizarContadores() {
    document.querySelectorAll("[data-cuenta]").forEach(function (span) {
        const carpeta = span.dataset.cuenta;
        span.textContent = carpeta === "Todas"
            ? documentos.length
            : documentos.filter(d => d.carpeta === carpeta).length;
    });
}

// Visualizar un documento (imagen o PDF)
function verDocumento(doc) {
    if (!doc.enlace) {
        mostrarMensaje(mensajePanel, "No se pudo obtener el archivo.", "error");
        return;
    }
    document.getElementById("tituloVer").textContent = doc.nombre;
    const contenido = document.getElementById("contenidoVer");

    if (doc.archivo_tipo && doc.archivo_tipo.startsWith("image/")) {
        contenido.innerHTML = '<img src="' + doc.enlace + '" alt="">';
    } else {
        contenido.innerHTML = '<iframe src="' + doc.enlace + '"></iframe>';
    }
    ventanaVer.classList.remove("oculto");
}


// =====================================================
//  VENTANA SUBIR / EDITAR
// =====================================================

function abrirVentana(doc) {
    formDocumento.reset();
    mostrarMensaje(mensajeVentana, "", "");

    if (doc) {
        // modo EDITAR: se llenan los campos
        document.getElementById("tituloVentana").textContent = "Editar documento";
        document.getElementById("etiquetaArchivo").textContent = "Reemplazar archivo (opcional)";
        document.getElementById("txtId").value = doc.id;
        document.getElementById("txtNombre").value = doc.nombre;
        document.getElementById("selTipo").value = doc.tipo_documento;
        document.getElementById("selCarpeta").value = doc.carpeta;
        document.getElementById("txtDescripcion").value = doc.descripcion || "";
    } else {
        // modo NUEVO
        document.getElementById("tituloVentana").textContent = "Subir documento";
        document.getElementById("etiquetaArchivo").textContent = "Archivo (PDF o imagen)";
        document.getElementById("txtId").value = "";
        if (carpetaActual !== "Todas") {
            document.getElementById("selCarpeta").value = carpetaActual;
        }
    }
    ventanaDocumento.classList.remove("oculto");
}

function cerrarVentana() {
    ventanaDocumento.classList.add("oculto");
}

function mostrarMensaje(elemento, texto, tipo) {
    elemento.textContent = texto;
    elemento.className = "mensaje " + tipo;
}


// =====================================================
//  EVENTOS
// =====================================================

// Barra lateral: cambiar de carpeta
document.querySelectorAll(".carpeta").forEach(function (li) {
    li.addEventListener("click", function () {
        document.querySelectorAll(".carpeta").forEach(c => c.classList.remove("activa"));
        li.classList.add("activa");
        carpetaActual = li.dataset.carpeta;
        document.getElementById("tituloCarpeta").textContent = carpetaActual;
        document.getElementById("barraLateral").classList.remove("abierta");
        mostrarDocumentos();
    });
});

txtBuscar.addEventListener("input", mostrarDocumentos);
formDocumento.addEventListener("submit", guardarDocumento);
document.getElementById("btnNuevo").addEventListener("click", () => abrirVentana(null));
document.getElementById("menuSubir").addEventListener("click", function (e) { e.preventDefault(); abrirVentana(null); });
document.getElementById("menuInicio").addEventListener("click", function (e) {
    e.preventDefault();
    document.querySelector('[data-carpeta="Todas"]').click();
});
document.getElementById("btnCancelar").addEventListener("click", cerrarVentana);
document.getElementById("btnCerrarVer").addEventListener("click", function () {
    ventanaVer.classList.add("oculto");
    document.getElementById("contenidoVer").innerHTML = "";
});
document.getElementById("btnCerrarSesion").addEventListener("click", cerrarSesion);
document.getElementById("btnMenuMovil").addEventListener("click", function () {
    document.getElementById("barraLateral").classList.toggle("abierta");
});

// Al abrir la página se protege y se cargan los documentos
protegerPagina();
