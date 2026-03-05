//Los IDS por tema que se personalize por defecto
const temasPorNombre = {
    hojas: 1,
    agua: 2,
    girasoles: 3,
    helado: 4,
    cerezos: 5,
    cosmos: 6
};

function toggleAjustes() {
    const panelAjustes = document.getElementById('panelAjustes');
    const boton = document.getElementById("btnAjustes");

    if (panelAjustes.style.display === "block") {
        panelAjustes.style.display = "none";
        boton.title = "⚙️ Abrir Ajustes";
    }
    else {
        panelAjustes.style.display = "block";
        boton.title = "🚫⚙️ Cerrar Ajustes"
    }
}

function cerrarAjustesVoz() {
    const submenu = document.getElementById('submenuSpeech');
    submenu.classList.add('closing');

    // Espera a que termine la animación antes de ocultarlo
    submenu.addEventListener('animationend', () => {
        submenu.classList.remove('active');
        submenu.classList.remove('closing');
        verificarChatYMostrarBienvenida();
    }, { once: true });
}

function cerrarAjustesTheme() {
    /*const panelAjustes = document.getElementById('panelAjustes');
    const submenu = document.getElementById('submenuSpeechTheme');

    submenu.classList.toggle('active');

    verificarChatYMostrarBienvenida();*/

    const submenu = document.getElementById('submenuSpeechTheme');
    submenu.classList.remove('active');
    verificarChatYMostrarBienvenida();
}

// Función para alternar la visibilidad del submenú
function toggleSubmenu() {
    const submenu = document.getElementById('submenuSpeech');
    const toggleButon = document.getElementById('toggleSpeech');
    wellcome.style.display = 'none'

    submenu.classList.toggle('active');

    if (submenu.classList.contains('active')) {
        toggleButon.title = "🚫⚙️ Pulse aquí para cerrar ajustes de voz"
    }
    else {
        toggleButon.title = "🛠️⚙️ Pulse aqui para abrir los ajustes de voz"
    }
}
function toggleSubmenuTheme() {
    const submenu = document.getElementById('submenuSpeechTheme');
    const toggleButon = document.getElementById('toggleTheme');
    wellcome.style.display = 'none'

    submenu.classList.toggle('active');

    if (submenu.classList.contains('active')) {
        toggleButon.title = "🚫🎨 Pulse aquí para cerrar los ajustes de temas";
    }
    else {
        toggleButon.title = "🎨 Pulse aquí para abrir los ajustes de temas";
    }
}

function togglethemes() {
    const submenu = document.getElementById('themas-l-d');
    wellcome.style.display = 'none'
    submenu.classList.toggle('active');
    document.getElementById('submenuSpeechTheme').scrollTop = document.getElementById('submenuSpeechTheme').scrollHeight;

}

function toggleSubmenuSesion() {
    const submenu = document.getElementById('submenuSpeechSesion');
    submenu.classList.toggle('active');
}

// Función para mostrar el valor del slider
function mostrarValor(ajuste) {
    var valor = document.getElementById('slider' + ajuste).value;
    document.getElementById('valor' + ajuste).textContent = valor;
}

/// Función para guardar los valores de los sliders en el almacenamiento local
function guardarAjustes() {
    const volumen = document.getElementById('slider1').value;
    const velocidad = document.getElementById('slider2').value;
    const tono = document.getElementById('slider3').value;
    const idioma = document.getElementById('language').value;

    const autoSend = document.getElementById('check_enviarauto').checked;
    const autoRead = document.getElementById('check_reproduceauto').checked;
    const voiceInstructions = document.getElementById('check_instruciones').checked;

    const fraseActivacion = document.getElementById('frase_act').value || "Hola Cosmos";

    const ajustes = {
        user_id: 53,  // Aquí el ID fijo para realizar las pruebas
        volume: parseInt(volumen),
        speed: parseInt(velocidad),
        pitch: parseInt(tono),
        language: idioma,
        activation_phrase: fraseActivacion,
        auto_send_message: autoSend,
        auto_read_message: autoRead,
        voice_instructions_enabled: voiceInstructions
    };

    fetch("http://localhost:8000/settings", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(ajustes)
    })
        .then(response => response.json())
        .then(data => {
            console.log("Ajustes guardados en backend:", data);
        })
        .catch(error => {
            console.error("Error al guardar los ajustes en backend:", error);
        });
}


// Función para cargar los valores de los sliders desde el almacenamiento local
function cargarAjustes() {
    fetch("http://localhost:8000/settings?user_id=59")
        .then(response => response.json())
        .then(data => {
            document.getElementById('slider1').value = data.volume;
            document.getElementById('valor1').textContent = data.volume;

            document.getElementById('slider2').value = data.speed;
            document.getElementById('valor2').textContent = data.speed;

            document.getElementById('slider3').value = data.pitch;
            document.getElementById('valor3').textContent = data.pitch;

            document.getElementById('language').value = data.language;
            document.getElementById("frase_act").value = data.activation_phrase;

            document.getElementById("check_enviarauto").checked = data.auto_send_message;
            document.getElementById("check_reproduceauto").checked = data.auto_read_message;
            document.getElementById("check_instruciones").checked = data.voice_instructions_enabled;
        })
        .catch(error => {
            console.error("Error al cargar ajustes:", error);
        });
}

// Llamar a la función para cargar los ajustes cuando la página se cargue
document.addEventListener('DOMContentLoaded', function () {
    cargarAjustes();
});

// Actualizar el almacenamiento local cada vez que cambie un valor en un slider
document.getElementById('slider1').addEventListener('input', function () {
    mostrarValor(1);
    guardarAjustes();
});
document.getElementById('slider2').addEventListener('input', function () {
    mostrarValor(2);
    guardarAjustes();
});
document.getElementById('slider3').addEventListener('input', function () {
    mostrarValor(3);
    guardarAjustes();
});
document.getElementById('language').addEventListener('change', function () {
    guardarAjustes();
})

// Cerrar sesión que nos lleva a la página de inicio de sesión
function cerrarSesion() {
    window.location.href = "login/templates/login.html";
}

const inputImagen = document.getElementById('inputImagenFondo');
const miDiv = document.getElementById('contenido-lateral');

// Agregar un evento para escuchar cuando se selecciona un archivo
inputImagen.addEventListener('change', async function (event) {
    const archivo = event.target.files[0]; // Obtener el primer archivo seleccionado

    if (archivo) {
        try {
            // Convertir la imagen a Base64
            const base64 = await convertirAImagenBase64(event.target);
            console.log('Imagen en Base64:', base64);

            // Crear una URL temporal para la imagen seleccionada
            const urlImagen = await decodificarBase64AImagen(base64);
            console.log('Imagen Decriptada:', urlImagen);

            // Cambiar el fondo del div con la imagen seleccionada
            miDiv.style.backgroundImage = `url(${urlImagen})`;
            miDiv.style.backgroundSize = 'cover'; // Para cubrir todo el div
            miDiv.style.backgroundPosition = 'center'; // Centrar la imagen
        } catch (error) {
            console.error('Error en el proceso de conversión o decodificación:', error);
        }
    } else {
        console.log('No se seleccionó ningún archivo.');
    }
});

// Función para convertir una imagen a base64
async function convertirAImagenBase64(inputFile) {

    return new Promise((resolve, reject) => {
        const file = inputFile.files[0];

        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();

            reader.onload = function (event) {
                // Resolvemos la promesa con el resultado en base64
                resolve(event.target.result);
            };

            reader.onerror = function (error) {
                // Si ocurre un error, rechazamos la promesa
                reject(error);
            };

            // Leemos el archivo como una URL de datos en base64
            reader.readAsDataURL(file);
        } else {
            reject('El archivo seleccionado no es una imagen.');
        }
    });
}

async function decodificarBase64AImagen(base64) {
    console.log("Cadena Base64 completa:", base64);  // Ver la cadena completa

    const matches = base64.match(/^data:(image\/[a-zA-Z0-9\+\.-]+);base64,/);

    if (!matches || matches.length < 2) {
        console.error("Base64 no contiene una cabecera de tipo MIME válida.");
        return;
    }

    const mimeType = matches[1];
    console.log("Tipo MIME detectado:", mimeType);  // Verificar tipo MIME

    const base64Data = base64.split(',')[1];

    const byteCharacters = atob(base64Data);
    const byteArrays = new Uint8Array(byteCharacters.length);

    for (let i = 0; i < byteCharacters.length; i++) {
        byteArrays[i] = byteCharacters.charCodeAt(i);
    }

    const blob = new Blob([byteArrays], { type: mimeType });
    const imageUrl = URL.createObjectURL(blob);

    return imageUrl;
    /*
    const imgElement = document.getElementById('imgOutput');
    if (imgElement) {
        imgElement.src = imageUrl;
    } else {
        console.warn("Elemento con id 'imgOutput' no encontrado.");
    }*/
}



async function themaPrecargado(thema) {
    let element = document.body;
    element.classList = '';
    element.style = '';
    element.classList.add(thema);

    const botonFondo = document.getElementById("colorFondo");
    const sol = document.querySelector('.sol');
    const luna = document.querySelector('.luna');

    luna.style.display = element.classList.contains("dark-mode") ? 'none' : 'block';
    sol.style.display = element.classList.contains("dark-mode") ? 'block' : 'none';
    botonFondo.title = element.classList.contains("dark-mode") ?
        "🌞 Pulse aquí para desactivar el modo oscuro" :
        "🌚 Pulse aquí para activar el modo oscuro";

    const fondoImagenes = {
        hojas: "./imagenes/hojas_agua.avif",
        agua: "./imagenes/fondo_agua.jpg",
        girasoles: "./imagenes/girasol_paisaje.jpg",
        helado: "./imagenes/paisaje_nevado.jpg",
        cerezos: "./imagenes/montana-fuji-flores-cerezo-primavera-japon.jpeg",
        cosmos: "./imagenes/galaxia_cosmos.webp"
    };

    if (fondoImagenes[thema]) {
        miDiv.style.backgroundImage = `url("${fondoImagenes[thema]}")`;
    }

    const temasConIds = {
        hojas: 1,
        agua: 2,
        girasoles: 3,
        helado: 4,
        cerezos: 5,
        cosmos: 6
    };
    await guardarPreferencia(userId, false, temasConIds[thema]);
}

// Cerrar los submenús de ajustes de voz y temas al hacer click fuera de ellos y el menú general también
window.addEventListener("click", function (event) {
    const submenuSpeech = document.getElementById('submenuSpeech');
    const submenuSpeechTheme = document.getElementById('submenuSpeechTheme');
    const panelAjustes = document.getElementById('panelAjustes');

    const footerModal = document.getElementById('footerModal');
    const clickedInsideFooterModal = footerModal.contains(event.target);

    const botonSpeech = document.getElementById('toggleSpeech');
    const botonTheme = document.getElementById('toggleTheme');
    const botonAjustes = document.getElementById('btnAjustes');

    const clickedInsideSpeech = submenuSpeech.contains(event.target) || botonSpeech.contains(event.target);
    const clickedInsideTheme = submenuSpeechTheme.contains(event.target) || botonTheme.contains(event.target);
    const clickedInsideAjustes = panelAjustes.contains(event.target) || botonAjustes.contains(event.target);

    if (!clickedInsideSpeech) {
        submenuSpeech.classList.remove('active');
    }

    if (!clickedInsideTheme) {
        submenuSpeechTheme.classList.remove('active');
        verificarChatYMostrarBienvenida();
    }

    if (!clickedInsideAjustes && panelAjustes.style.display === "block") {
        panelAjustes.style.display = "none";
        btnAjustes.title = "⚙️ Abrir Ajustes";
    }
    if (!clickedInsideFooterModal && footerModal.style.display === 'block') {
        footerModal.style.display = 'none';
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                verificarChatYMostrarBienvenida();
            });
        });
    }

    setTimeout(verificarChatYMostrarBienvenida, 50);
});


async function guardarPreferencia(userId, isCostum, topicId = null, customTopic = null) {
    const payload = {
        user_id: userId,
        is_costum: isCostum,
        topic_id: topicId,
        custom_topic: customTopic
    };

    const res = await fetch('/preferences/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await res.json()
    if (!res.ok) {
        console.error("Error al guardar preferencia:", data.detail);
    } else {
        console.log("Preferencia guardada correctamente con ID de tema:", data.topic_id);
    }
}

async function cargarTemaGuardado() {
    try {
        const res = await fetch(`/preferences/${userId}`);
        const data = await res.json();

        if (data.is_custom) {
            aplicarTemaPersonalizado(data.custom_topic);
        } else {
            const tema = Object.keys(temasPorNombre).find(key => temasPorNombre[key] === data.topic_id);
            if (tema) await themaPrecargado(tema);
        }
    } catch (error) {
        console.error("Error al cargar tema guardado:", error);
    }
}

function aplicarTemaPersonalizado(theme) {
    let body = document.body;
    body.classList = '';
    body.style = '';
    body.classList.add('personal-mode');

    document.querySelector('.personal-mode').style.setProperty('--bubble-bot', theme.bubblebot_light);
    document.querySelector('.personal-mode').style.setProperty('--bubble-user', theme.bubbleuser_light);
    document.querySelector('.personal-mode').style.setProperty('--sidebar', theme.sidebar_light);
    document.querySelector('.personal-mode').style.setProperty('--sidebar-bubble', theme.sidebarbubble_light);
    document.querySelector('.personal-mode').style.setProperty('--bubble-icons', theme.bubbleicons_light);

    if (document.querySelector('.personal-dark-mode')) {
        document.querySelector('.personal-dark-mode').style.setProperty('--bubble-bot', theme.bubblebot_dark);
        document.querySelector('.personal-dark-mode').style.setProperty('--bubble-user', theme.bubbleuser_dark);
        document.querySelector('.personal-dark-mode').style.setProperty('--sidebar', theme.sidebar_dark);
        document.querySelector('.personal-dark-mode').style.setProperty('--sidebar-bubble', theme.sidebarbubble_dark);
        document.querySelector('.personal-dark-mode').style.setProperty('--bubble-icons', theme.bubbleicons_dark);
    }

    if (theme.image) {
        decodificarBase64AImagen(theme.image);
    }
}

window.addEventListener('DOMContentLoaded', async () => {
    if (userId) {
        await cargarTemaGuardado();
    }
});

const observer = new MutationObserver((mutationsList) => {
    for (const mutation of mutationsList) {
        if (mutation.type === 'attributes' && mutation.target.id === 'footerModal') {
            const modal = mutation.target;
            const isHidden = getComputedStyle(modal).display === 'none';

            if (isHidden) {
                verificarChatYMostrarBienvenida();
            }
        }
    }
});

const footerModalElement = document.getElementById('footerModal');
if (footerModalElement) {
    observer.observe(footerModalElement, { attributes: true, attributeFilter: ['style'] });
}