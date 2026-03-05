let respondiendo = false;
let reproduciendoAudio = false;
let modoSimplificar = false;
let modoRutinaActivo = false;
let currentStep = 0;
let userResponses = "";



let historial = [];

async function enviarArchivos(formData, files) {
    // Append each file to the FormData object
    for (let i = 0; i < files.length; i++) {
        formData.append("files", files[i]);
    }

    try {
        // Send the FormData with files to the server via POST
        const response = await fetch('/save_file_summary/', {
            method: 'POST',
            body: formData,
        });

        // If the response is not OK, throw an error
        if (!response.ok) {
            if (response.status === 405) {
                return ("⚠️ Servidor no permite POST. Continuando sin subir el archivo...");
            }

            console.error(`Error en la solicitud: ${response.status}`);
            return ("🔴 Error en el proceso de subida de archivos");
            //throw new Error('Error in uploading files: ' + response.statusText);
        }

        // Parse the JSON response and return it
        const data = await response.json();
        return data.content;

    } catch (error) {
        // Handle any errors that occur during the fetch or response parsing

        return "🔴 Error en el proceso de conexion con Cosmos Ficheros"
        //throw error;  // Re-throw the error so that the caller can handle it

    }
}


function createFileListContainerMessage(message) {
    const fileListContainer = document.createElement("div");
    fileListContainer.id = "file-list-message";
    fileListContainer.style.display = "flex";
    fileListContainer.style.flexWrap = "wrap";
    fileListContainer.style.gap = "10px";
    fileListContainer.style.marginBottom = "10px";
    message.prepend(fileListContainer);
}

function createFileBubbleMessage(message, file) {
    const fileListContainer = message.querySelector("#file-list-message");

    const fileBubble = document.createElement("div");
    fileBubble.classList.add("file-bubble");
    fileBubble.style.display = "flex";
    fileBubble.style.alignItems = "center";
    fileBubble.style.gap = "8px";
    fileBubble.style.backgroundColor = "#f3f3f3";
    fileBubble.style.padding = "8px 12px";
    fileBubble.style.borderRadius = "20px";
    fileBubble.style.fontSize = "14px";
    fileBubble.style.boxShadow = "2px 2px 5px rgba(0, 0, 0, 0.1)";

    const fileIcon = document.createElement("img");
    fileIcon.src = getFileIcon(file.type);
    fileIcon.style.width = "20px";
    fileIcon.style.height = "20px";

    const fileName = document.createElement("span");
    fileName.textContent = file.name;

    const removeBtn = document.createElement("button");
    removeBtn.textContent = "✖";
    removeBtn.style.background = "none";
    removeBtn.style.border = "none";
    removeBtn.style.cursor = "pointer";
    removeBtn.style.color = "red";
    removeBtn.onclick = () => fileBubble.remove();

    fileBubble.appendChild(fileIcon);
    fileBubble.appendChild(fileName);
    fileBubble.appendChild(removeBtn);

    fileListContainer.appendChild(fileBubble);
}

async function queryLLM(formData) {
    respondiendo = true;
    const query = formData.get("query");

    console.log("Consulta enviada al backend:", query);
    // Aquí puedes establecer la URL del endpoint que desees
    const urlGemini = 'http://localhost:8001/llm/generate_response_gemini';
    const urlInternet = 'http://localhost:8001/llm/generate_response_context_internet';

    try {
        // Primero, intenta realizar la consulta con el contexto de búsqueda (Internet)
        const responseContext = await fetch(urlInternet, {
            method: 'POST',
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ query: query })
        });

        // Si la respuesta es válida y contiene contexto de búsqueda
        if (responseContext.ok) {
            const resultContext = await responseContext.json();
            // Si el modelo ha encontrado resultados relevantes en Internet
            if (resultContext.response && resultContext.context) {
                let contextSummary = "**Información relevante encontrada:**\n\n";
                resultContext.context.forEach(item => {
                    contextSummary += (
                        `**Título:** ${item.title || 'Sin título'}\n` +
                        `**Enlace:** ${item.href || 'Sin enlace'}\n` +
                        `**Descripción:** ${item.body || 'Sin descripción'}\n\n`
                    );
                });
                return "🌍 " + resultContext.response + "\n\n" + contextSummary;
            } else {
                return await queryWithoutContext(formData); // Llamamos a la función normal
            }
        } else {
            // Si no se encontró contexto, se pasa a la consulta normal
            return await queryWithoutContext(formData);
        }
    } catch (error) {
        console.error("Error al consultar el LLM con contexto de Internet:", error);
        return "🔴 Error en el proceso de conexión con el asistente";
    }
}

// Función para hacer la consulta sin usar contexto de búsqueda (solo Gemini)
async function queryWithoutContext(formData) {
    const query = formData.get("query");
    const urlGemini = 'http://localhost:8001/llm/generate_response_gemini'; // Endpoint normal

    try {
        const response = await fetch(urlGemini, {
            method: 'POST',
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ query: query })
        });

        if (!response.ok) {
            throw new Error(`Error en la solicitud: ${response.statusText}`);
        }

        const result = await response.json();
        console.log(result)
        return "🌌 " + result.response; // Devuelve la respuesta de Gemini
    } catch (error) {
        console.error("Error al consultar el LLM:", error);
        return "🔴 Error en el proceso de conexión con el asistente";
    }
}

async function simplificarTexto(query) {
    console.log("Llamando al endpoint de simplificar con:", query);

    const urlSimplify = "http://localhost:8001/llm/simplify_text";

    try {
        const response = await fetch(urlSimplify, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ query: query })
        });

        if (!response.ok) {
            throw new Error(`Error en la solicitud: ${response.statusText}`);
        }

        console.log("Enviando solicitud al endpoint simplify_text...");
        const result = await response.json();

        actualizarConversacion(query, result.response)

        return result.response;
    } catch (error) {
        console.log("Error al simplificar el texto", error)
        return "🔴 Error en el proceso de conexión con el asistente";
    }
}


async function iniciarFlujoPreguntas() {
    try {
        currentStep = 0; // Iniciamos desde la primera pregunta
        userResponses = ""; // Limpiamos respuestas previas
        modoRutinaActivo = true

        const response = await crearRutinaDiaria("", currentStep, "flujo"); // Enviamos sin query
        console.log("Pregunta recibida:", response.response);

        let chatBox = document.querySelector(".chat-box");
        console.log("chatBox encontrado:", chatBox);
        insertarMensaje(response.response, chatBox, "bot");

        actualizarConversacion("Iniciar rutina", response.response)

        currentStep = response.next_step;
    } catch (error) {
        console.error("Error al iniciar el flujo de preguntas:", error);
    }
}

async function enviarRespuestaUsuario(mensajeUsuario) {
    try {
        userResponses += `${mensajeUsuario}\n`; // Acumulamos respuestas

        const response = await crearRutinaDiaria(userResponses, currentStep, "flujo");

        let chatBox = document.querySelector(".chat-box");
        insertarMensaje(response.response, chatBox, "bot");

        actualizarConversacion(mensajeUsuario, response.response)

        if (response.next_step !== null) {
            currentStep = response.next_step;
        } else {
            console.log("Flujo completado. Rutina generada.");
            currentStep = 0;
            userResponses = "";
            modoRutinaActivo = false
        }
    } catch (error) {
        console.error("Error al enviar respuesta:", error);
    }
}

async function crearRutinaDiaria(query, step = 0, modo = 'directo') {
    const url = "http://localhost:8001/llm/daily_routine_assistant";

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                query: query,
                metadata: { step: step, modo: modo }
            })
        });

        if (!response.ok) {
            throw new Error("Error en la solicitud: " + response.statusText);
        }

        const data = await response.json();
        console.log("Respuesta del backend:", data);
        return data;

    } catch (error) {
        console.error("Error al comunicarse con el backend:", error);
        throw error;
    }
}


async function processPDF(formData, file) {
    console.log("Contenido de formData antes de enviar:", Array.from(formData.entries()));

    const response = await fetch('http://localhost:8001/llm/generate_response_from_pdf', {
        method: 'POST',
        body: formData
    });
    const data = await response.json();
    return data.response;  // Return the response text for the bot
}

async function processAudio(formData, file) {
    console.log("Contenido de formData antes de enviar:", Array.from(formData.entries()));
    // Send audio to backend for processing
    const response = await fetch('http://localhost:8001/llm/describe_audio', {
        method: 'POST',
        body: formData
    });
    const data = await response.json();
    return data.response;  // Return the response text for the bot
}


function insertarMensaje(message, chatBox, entity, isThinking = false) {
    let userMessage = document.createElement("div");
    userMessage.classList.add("message", entity);

    let contenidoMessage = document.createElement("span");
    userMessage.appendChild(contenidoMessage);
    chatBox.appendChild(userMessage);

    if (isThinking) {
        contenidoMessage.textContent = "🧠 Pensando...";
        crearBotonesValoracion(userMessage)
    } else {
        let index = 0;
        if (entity === 'bot') {
            let aniadidoHistorial = false;

            function typeWriter() {
                if (index < message.length) {
                    contenidoMessage.textContent += message.charAt(index);
                    index++;

                    setTimeout(typeWriter, 50); // Velocidad de escritura

                    // Añadimos al historial solo cuando la respuesta real comienza a llegar
                    if (!aniadidoHistorial && index === 1) {
                        historial.push({ role: "bot", content: message });
                        aniadidoHistorial = true;
                    }

                    setTimeout(typeWriter, 50); // Velocidad de escritura
                }
            }
            typeWriter();
        } else {
            contenidoMessage.textContent = message;
            historial.push({ role: "user", content: message });
        }
    }

    return userMessage;
}

async function sendMessage() {
    if (modoSimplificar) {
        return;
    }

    if (!respondiendo) {
        let input = document.getElementById("userInput");
        let message = input.value.trim();
        let chatBox = document.querySelector(".chat-box");
        let welcomeMessage = document.getElementById("welcomeMessage");

        if (message !== "") {
            if (welcomeMessage) {
                welcomeMessage.style.display = "none";
            }

            let userMessage = insertarMensaje(message, chatBox, 'user');
            input.value = "";
            chatBox.scrollTop = chatBox.scrollHeight;

            let botMessageElement = document.createElement("div");
            botMessageElement.classList.add("message", "bot");
            let span = document.createElement("span");
            span.textContent = "🧠 Pensando...";
            botMessageElement.appendChild(span);
            chatBox.appendChild(botMessageElement);
            chatBox.scrollTop = chatBox.scrollHeight;

            let speakButton = document.createElement("span");
            speakButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="17px" height="17px" viewBox="0 0 24 24" fill="currentColor"> <path opacity="0.15" d="M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" fill="currentColor"/> <path d="M16 8.99998C16.5 9.49999 17 10.5 17 12C17 13.5 16.5 14.5 16 15M19 6C20.5 7.5 21 10 21 12C21 14 20.5 16.5 19 18M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" stroke="currentColor" fill="currentColor"/> </svg>';
            speakButton.classList.add("speak-button");

            let fileInput = document.getElementById("filemenu");
            let formData = new FormData();
            formData.append("query", message);

            let conversationTitle = message.split(" ")[0];
            let userId = localStorage.getItem("user_id");
            const palabrasEjercicio = ["ejercicio"];
            const fuse = new Fuse(palabrasEjercicio, {
                includeScore: true,
                threshold: 0.4,
            });

            const contieneEjercicio = (message) => {
                const palabrasClave = ["ejercicio" , "actividad física", "deporte"];
                return palabrasClave.some(palabra => message.toLowerCase().includes(palabra));
            };



            try {
                if (contieneEjercicio(message)) {
                    const response = await fetch("http://localhost:8001/llm/recommend_exercise", {
                        method: 'POST',
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ user_id: userId, disability_type: "desconocido" })
                    });

                    const data = await response.json();
                    console.log("Data recibida de /llm/recommend_exercise:", data);

                    botMessageElement.textContent = data.response;
                    chatBox.scrollTop = chatBox.scrollHeight;

                    if (idconversacion === 0) {
                        nuevaConver();
                        setTimeout(() => {
                            if (idconversacion !== 0) {
                                actualizarTituloConversacion(idconversacion, "Ejercicio");
                                actualizarConversacion(message, data.response);
                            }
                        }, 300);
                    } else {
                        actualizarConversacion(message, data.response);
                    }

                    console.log("Response que se enviará al backend:", data.response);

                    await fetch("/save_exercise/", {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            user_id: userId,
                            response: data.response
                        })
                    });


                    chatBox.scrollTop = chatBox.scrollHeight;
                } else {
                    if (fileInput && window.selectedFiles.length > 0) {
                        createFileListContainerMessage(userMessage);

                        for (let i = 0; i < window.selectedFiles.length; i++) {
                            formData.append("files", fileInput.files[i]);
                            createFileBubbleMessage(userMessage, window.selectedFiles[i]);
                        }

                        document.getElementById('file-list').innerHTML = '';
                        window.selectedFiles = [];

                        const file = fileInput.files[0];
                        const fileType = file.type;

                        try {
                            let response;
                            if (fileType === "application/pdf") {
                                response = await processPDF(formData, file);
                            } else if (fileType.startsWith("audio/")) {
                                response = await processAudio(formData, file);
                            } else {
                                response = await enviarArchivos(formData, fileInput.files);
                            }

                            handleBotResponse(response, botMessageElement, speakButton);

                            if (idconversacion !== 0) {
                                actualizarConversacion(message, response);
                            } else {
                                nuevaConver();
                                setTimeout(() => {
                                    if (idconversacion !== 0) {
                                        actualizarTituloConversacion(idconversacion, conversationTitle);
                                        actualizarConversacion(message, response);
                                    }
                                }, 300);
                            }


                        } catch (error) {
                            span.textContent = "Error processing the file.";
                            console.error('File processing failed:', error);
                        }
                    } else {
                        queryLLM(formData).then(respuesta => {
                            span.textContent = "";
                            let index = 0;
                            let aniadidoHistorial = false;

                            if (document.getElementById('check_reproduceauto').checked) {
                                textToSpeech(respuesta);
                            }

                            speakButton.addEventListener("click", function () {
                                if (!reproduciendoAudio) {
                                    textToSpeech(respuesta);
                                    speakButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="17px" height="17px" viewBox="0 0 24 24" fill="currentColor"><path opacity="0.15" d="M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" fill="currentColor"/><path d="M16 9L22 15M22 9L16 15M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
                                    reproduciendoAudio = true;
                                } else {
                                    stopSpeech();
                                    reproduciendoAudio = false;
                                }
                            });

                            function typeWriter() {
                                if (index < respuesta.length) {
                                    span.textContent += respuesta.charAt(index);
                                    index++;
                                    setTimeout(typeWriter, 50);

                                    if (!aniadidoHistorial && index === 1) {
                                        historial.push({ role: "bot", content: respuesta });
                                        aniadidoHistorial = true;
                                    }

                                    setTimeout(typeWriter, 50);
                                }
                            }
                            typeWriter();
                            if (idconversacion === 0) {
                                // Crear nueva conversación
                                nuevaConver();

                                setTimeout(() => {
                                    // Verificamos si se ha creado correctamente
                                    if (idconversacion !== 0) {
                                        console.log("Asignando título a la nueva conversación...");
                                        actualizarTituloConversacion(idconversacion, conversationTitle);
                                        actualizarConversacion(message, "");  // Enviar mensaje inicial
                                    }
                                }, 300);

                            } else {
                                // Actualizar conversación existente
                                actualizarConversacion(userMessage, respuesta);

                                if (historial.length === 1) {
                                    // Actualizar título solo para el primer mensaje
                                    actualizarTituloConversacion(idconversacion, conversationTitle);
                                }
                            }

                        }).catch(error => {
                            span.textContent = "Error en el proceso de conexión con el asistente.";
                            console.error("Error al consultar el LLM:", error);
                        });

                        botMessageElement.appendChild(speakButton);
                    }
                }
            } catch (error) {
                console.error("Error al procesar el mensaje:", error);
                botMessageElement.textContent = "🔴 Hubo un error. Inténtalo de nuevo.";
            }
            respondiendo = false;
        }
    }
    // Quitar el resaltado de los botones después de enviar
    
    verificarChatYMostrarBienvenida();
}


let idconversacion = 0;  // Esto representa el ID de la conversación, puedes actualizar este valor según el estado.

function handleBotResponse(respuesta, botMessageElement, speakButton) {
    let index = 0;

    botMessageElement.getElementsByTagName("span")[0].textContent = respuesta;
    insetarAudio(respuesta, botMessageElement)
}


function sincronizarConversacion(userMessage, botMessage) {
    if (idconversacion === 0) {
        // Nueva conversación: Crear conversación
        crearConversacion(userMessage, botMessage);
    } else {
        if (botMessage && botMessage !== "🧠 Pensando...") {
            actualizarConversacion(userMessage, botMessage);
        }
    }
}

function crearConversacion(userMessage, botMessage) {
    console.log("User Message:", userMessage);
    console.log("Bot Message:", botMessage);

    const userId = localStorage.getItem('user_id');

    if (!userId) {
        console.error("No se ha encontrado el ID del usuario en el almacenamiento local.");
        return;
    }

    const conversationTitle = userMessage ? userMessage.substring(0, 30) : "Nueva conversación";

    const datos = {
        user_id: userId,
        user_message: userMessage,
        bot_response: botMessage,
        conversation_title: conversationTitle
    };

    fetch("/create/conversation/", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(datos)
    })
        .then(response => response.json())
        .then(data => {
            console.log("Datos recibidos del backend: ", data);

            if (data.id) {
                console.log("Conversación creada con éxito, ID:", data.id);
                idconversacion = data.id;  // Asignar el ID de la conversación creada

                // Llamar a la función para actualizar el título de la conversación
                actualizarTituloConversacion(idconversacion, conversationTitle);

                obtenerHistorialDeConversaciones();  // Actualizar la lista de conversaciones
            } else {
                console.error("Error al crear la conversación");
            }
        })
        .catch(error => {
            console.error("Error en la creación de la conversación:", error);
        });
}


function obtenerHistorialDeConversaciones() {
    const userId = localStorage.getItem("user_id");

    if (!userId) {
        alert("No estas logueado. Inicia sesión para ver tu historial.");
        return;
    }

    fetch(`/get/conversations/${userId}/`)
        .then(response => response.json())  // Convertir la respuesta JSON a un objeto JavaScript
        .then(data => {
            console.log("Historial de conversaciones:", data);
            renderizarHistorialDeConversaciones(data);
        })
        .catch(error => {
            console.error("Error al obtener la conversación:", error);
        });
}

function renderizarHistorialDeConversaciones(conversaciones) {
    const historialLista = document.getElementById("historial-lista");
    historialLista.innerHTML = "";  // Limpia la lista antes de agregar nuevas conversaciones

    if (conversaciones.length === 0) {
        historialLista.innerHTML = "<li>No tienes conversaciones previas.</li>";
        return;
    }

    conversaciones.forEach(c => {
        const conversationElement = document.createElement("li");
        conversationElement.classList.add("conversacion");

        const menuIcon = document.createElement("span");
        menuIcon.innerHTML = "⋮";
        menuIcon.classList.add("menu-icon");
        menuIcon.addEventListener("click", (event) => {
            event.stopPropagation();
            mostrarMenuContextual(event, conversationElement);
        });

        const titleContainer = document.createElement("div");
        titleContainer.classList.add("conversation-title");
        titleContainer.textContent = c.conversation_title || "Nueva conversación";

        conversationElement.appendChild(menuIcon);
        conversationElement.appendChild(titleContainer);
        historialLista.appendChild(conversationElement);

        // Evento para cargar la conversación al hacer clic
        conversationElement.addEventListener("click", function () {
            cargarConversacion(c.id);
        });
    });
}


function nuevaConver() {
    const userId = localStorage.getItem("user_id");
    if (!userId) {
        alert("No estás logueado.");
        return;
    }

    const datos = {
        user_id: userId,
        user_message: "",
        bot_response: "",
        conversation_title: ""
    };

    fetch("/create/conversation/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(datos)
    })
        .then(response => response.json())
        .then(data => {
            if (data.conversation_id) {
                idconversacion = data.conversation_id;
                // Actualizar historial directamente
                obtenerHistorialDeConversaciones();
            } else {
                console.error("Error al crear la conversación:", data);
            }
        })
        .catch(error => {
            console.error("Error al crear la conversación:", error);
        });
}


function cargarConversacion(conversacionId) {
    fetch(`/get/conversation/${conversacionId}/`)
        .then(response => {
            if (!response.ok) {
                throw new Error("Conversación no encontrada");
            }
            return response.json();
        })
        .then(data => {
            console.log("Conversación obtenida:", data);
            renderizarConversacion(data);
        })
        .catch(error => {
            console.error("Error al cargar la conversación:", error);
        });
}

function renderizarConversacion(conversacion) {
    const chatBox = document.getElementById("chat-box");
    chatBox.innerHTML = "";

    const welcomeMessage = document.getElementById("welcomeMessage")
    if (welcomeMessage) {
        welcomeMessage.style.display = "none";
    }

    if (!conversacion.messages || conversacion.messages.length === 0) {
        console.warn("No hay mensajes en la conversación.");
        return;
    }

    conversacion.messages.forEach(mensaje => {
        console.log("Tipo de mensaje.content:", typeof mensaje.content);  // Para ver el tipo
        console.log("Contenido de mensaje.content:", mensaje.content);    // Para ver el contenido real

        const messageElement = document.createElement("div");
        messageElement.classList.add("message", mensaje.sender);

        const contentElement = document.createElement("span");

        let contentText = mensaje.content;

        // Si mensaje.content es un objeto HTML o un nodo DOM
        if (contentText === null || contentText === undefined) {
            contentElement.textContent = "[Sin respuesta del bot]";
        } else if (contentText instanceof HTMLElement) {
            contentElement.innerHTML = contentText.outerHTML || '';
        } else if (typeof contentText === "object") {
            contentElement.textContent = JSON.stringify(contentText, null, 2);
        } else {
            contentElement.textContent = String(contentText);
        }


        messageElement.appendChild(contentElement);
        chatBox.appendChild(messageElement);
    });

    chatBox.scrollTop = chatBox.scrollHeight;
}


function actualizarConversacion(userMessage, botMessage) {
    const userMessageText = (userMessage instanceof HTMLElement) ? userMessage.textContent || userMessage.innerText : userMessage;
    const botMessageText = (botMessage instanceof HTMLElement) ? botMessage.textContent || botMessage.innerText : botMessage;

    if (botMessageText && botMessageText !== "🧠 Pensando...") {
        const datos = {
            messages: [
                { sender: "user", content: String(userMessageText) },
                { sender: "bot", content: String(botMessageText) }
            ]
        };

        fetch(`/actualizar/conversacion/${idconversacion}/`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(datos)
        })
            .then(response => response.json())
            .then(data => {
                console.log("Conversación actualizada:", data);
            })
            .catch(error => {
                console.error("Error al actualizar la conversación:", error);
            });
    }
}

function actualizarTituloConversacion(idConversacion, nuevoTitulo) {
    if (!idConversacion || !nuevoTitulo) {
        console.warn("ID de conversación o título no proporcionado.");
        return;
    }

    const datos = {
        conversation_title: nuevoTitulo
    };

    fetch(`/update/title/${idConversacion}/`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(datos)
    })
        .then(response => response.json())
        .then(data => {
            if (data.message) {
                console.log("Título actualizado con éxito:", data.message);
                obtenerHistorialDeConversaciones()
            } else {
                console.warn("Error al actualizar el título:", data);
            }
        })
        .catch(error => {
            console.error("Error al actualizar el título:", error);
        });
}


function obtenerConversacion(id) {
    // Llamada al backend para obtener la conversación por su ID
    fetch(`/obtener/conversacion/${id}`)
        .then(response => {
            // Verificar si la respuesta fue exitosa (código 200)
            if (!response.ok) {
                throw new Error("Conversación no encontrada");
            }
            return response.json();  // Convertir la respuesta JSON a un objeto JavaScript
        })
        .then(data => {
            console.log("Conversación obtenida:", data);
            // Llamar a la función para renderizar la conversación
            renderizarConversacion(data);
        })
        .catch(error => {
            console.error("Error al obtener la conversación:", error);
        });
}


document.getElementById("userInput").addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendMessage();
    }
})

function autoGrow(textarea) {
    textarea.style.height = 'auto'; // Restablece la altura
    textarea.style.height = (textarea.scrollHeight) + 'px'; // Ajusta la altura según el contenido
    localStorage.setItem('prom', textarea.value + " ");
}

function textToSpeech(text) {


    let utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = document.getElementById("language").value;

    utterance.rate = (document.getElementById("valor2").innerText / 7); // Velocidad del habla
    utterance.pitch = document.getElementById("valor3").innerText / 10 * 2; // Tono de la voz
    utterance.volume = document.getElementById("valor1").innerText / 10; // Volumen (0 a 1)

    window.speechSynthesis.speak(utterance);
}

function stopSpeech() {
    window.speechSynthesis.cancel();
}


function insetarAudio(texto, mensaje) {
    let speakButton = document.createElement("span");
    speakButton.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="icon-md-heavy"><path fill-rule="evenodd" clip-rule="evenodd" d="M11 4.9099C11 4.47485 10.4828 4.24734 10.1621 4.54132L6.67572 7.7372C6.49129 7.90626 6.25019 8.00005 6 8.00005H4C3.44772 8.00005 3 8.44776 3 9.00005V15C3 15.5523 3.44772 16 4 16H6C6.25019 16 6.49129 16.0938 6.67572 16.2629L10.1621 19.4588C10.4828 19.7527 11 19.5252 11 19.0902V4.9099ZM8.81069 3.06701C10.4142 1.59714 13 2.73463 13 4.9099V19.0902C13 21.2655 10.4142 22.403 8.81069 20.9331L5.61102 18H4C2.34315 18 1 16.6569 1 15V9.00005C1 7.34319 2.34315 6.00005 4 6.00005H5.61102L8.81069 3.06701ZM20.3166 6.35665C20.8019 6.09313 21.409 6.27296 21.6725 6.75833C22.5191 8.3176 22.9996 10.1042 22.9996 12.0001C22.9996 13.8507 22.5418 15.5974 21.7323 17.1302C21.4744 17.6185 20.8695 17.8054 20.3811 17.5475C19.8927 17.2896 19.7059 16.6846 19.9638 16.1962C20.6249 14.9444 20.9996 13.5175 20.9996 12.0001C20.9996 10.4458 20.6064 8.98627 19.9149 7.71262C19.6514 7.22726 19.8312 6.62017 20.3166 6.35665ZM15.7994 7.90049C16.241 7.5688 16.8679 7.65789 17.1995 8.09947C18.0156 9.18593 18.4996 10.5379 18.4996 12.0001C18.4996 13.3127 18.1094 14.5372 17.4385 15.5604C17.1357 16.0222 16.5158 16.1511 16.0539 15.8483C15.5921 15.5455 15.4632 14.9255 15.766 14.4637C16.2298 13.7564 16.4996 12.9113 16.4996 12.0001C16.4996 10.9859 16.1653 10.0526 15.6004 9.30063C15.2687 8.85905 15.3578 8.23218 15.7994 7.90049Z" fill="#000000"></path></svg>';
    speakButton.classList.add("speak-button");
    speakButton.addEventListener("click", function () {
        if (!reproduciendoAudio) {
            textToSpeech(texto.replace(texto.charAt(0), ""));
            speakButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="17px" height="17px" viewBox="0 0 24 24" fill="currentColor"><path opacity="0.15" d="M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" fill="currentColor"/><path d="M16 9L22 15M22 9L16 15M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
            reproduciendoAudio = true;
        } else {
            speakButton.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="17px" height="17px" viewBox="0 0 24 24" fill="currentColor"> <path opacity="0.15" d="M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" fill="currentColor"/> <path d="M16 8.99998C16.5 9.49999 17 10.5 17 12C17 13.5 16.5 14.5 16 15M19 6C20.5 7.5 21 10 21 12C21 14 20.5 16.5 19 18M13 3L7 8H5C3.89543 8 3 8.89543 3 10V14C3 15.1046 3.89543 16 5 16H7L13 21V3Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/> </svg>';
            stopSpeech();
            reproduciendoAudio = false;
        }
    });
    mensaje.getElementsByClassName('contenedor-botones')[0].appendChild(speakButton);
}

async function obtenerHashImagen() {

    // Obtener el div que contiene la imagen de fondo

    const div = document.querySelector('#contenido-lateral');

    // Obtener el fondo del div

    const bgImage = getComputedStyle(div).backgroundImage;

    // Extraer la URL de la imagen

    const url = bgImage.match(/url\(["']?([^"']+)["']?\)/);

    if (!url) {

        throw new Error('No se encontró una imagen de fondo en el div');

    }

    const imageUrl = url[1];

    // Fetch la imagen como blob

    const response = await fetch(imageUrl);

    const blob = await response.blob();

    // Crear un objeto FileReader para leer el archivo como ArrayBuffer

    const reader = new FileReader();

    return new Promise((resolve, reject) => {

        reader.onloadend = function () {

            // Crear un hash SHA-1 usando la API Web Crypto

            const arrayBuffer = reader.result;

            const hashBuffer = crypto.subtle.digest('SHA-1', arrayBuffer);

            hashBuffer.then(hash => {

                // Convertir el ArrayBuffer a una cadena hexadecimal

                const hashArray = Array.from(new Uint8Array(hash));

                const hexHash = hashArray.map(byte => byte.toString(16).padStart(2, '0')).join('');

                // Obtener los primeros 16 bits del hash

                const hash16Bits = parseInt(hexHash.slice(0, 4), 16);

                resolve(hash16Bits);

            }).catch(reject);

        };

        reader.onerror = reject;

        // Leer la imagen como ArrayBuffer

        reader.readAsArrayBuffer(blob);

    });

}

// Funcion para gestionar los mensajes de usuario y bienvenida con la ventana modal de ayuda
function verificarChatYMostrarBienvenida() {
    const chatBox = document.querySelector('.chat-box');
    const welcomeMessage = document.getElementById('welcomeMessage');

    const modales = [
        document.getElementById('ayudaModal'),
        document.getElementById('internetModal'),
        document.getElementById('internetTextModal'),
        document.getElementById('miModal')
    ];

    const submenuSpeech = document.getElementById('submenuSpeech');
    const submenuSpeechTheme = document.getElementById('submenuSpeechTheme');

    // Ajustes para que cuando detecte cualquier modal cerrandose se vuelva a mostrar el welcomeMessage (si ademas aun no hay mensajes en el chat)
    const algunModalVisible = modales.some(modal =>
        modal && getComputedStyle(modal).display !== 'none'
    ) ||
        (submenuSpeech && submenuSpeech.classList.contains('show')) ||
        (submenuSpeechTheme && submenuSpeechTheme.classList.contains('show')) ||
        (submenuSpeech && getComputedStyle(submenuSpeech).display !== 'none') ||
        (submenuSpeechTheme && getComputedStyle(submenuSpeechTheme).display !== 'none');

    const hayMensajes = !!chatBox.querySelector('.message');

    if (!hayMensajes && !algunModalVisible) {
        if (welcomeMessage.style.display !== 'block') {
            welcomeMessage.style.display = 'block';
            welcomeMessage.style.opacity = 1;
        }
    }
    else {
        if (welcomeMessage.style.display !== 'none') {
            welcomeMessage.style.display = 'none';
        }
    }
}

document.addEventListener("DOMContentLoaded", function () {
    const resumirBtn = document.getElementById("simplify-button");
    console.log("ResumirBtn encontrado:", resumirBtn);

    const routineBtn = document.getElementById("routine-button");
    const input = document.getElementById("userInput");
    let chatBox = document.querySelector(".chat-box");

    resumirBtn.addEventListener("click", async () => {
        const message = input.value.trim(); // Captura el texto del usuario

        if (!message) {
            console.log("⚠️ No hay texto para enviar.");
            return;
        }

        modoSimplificar = true;
        modoRutinaActivo = false;

        insertarMensaje(message, chatBox, 'user'); // Muestra el texto del usuario en el chat
        input.value = ""; // Limpia el input

        const botMessageElement = insertarMensaje("⏳ Simplificando texto...", chatBox, 'bot', false);

        console.log("🔄 Enviando texto a simplificar:", message); // Verificación

        const respuesta = await simplificarTexto(message);

        resumirBtn.classList.remove("active");

        botMessageElement.getElementsByTagName("span")[0].textContent = respuesta;
        chatBox.scrollTop = chatBox.scrollHeight;

        modoSimplificar = false;
    });

    routineBtn.addEventListener("click", async () => {
        const message = input.value.trim();

        input.value = ""; // Limpia el campo de entrada

        if (!message) {
            // No hay texto → iniciamos el flujo paso a paso
            iniciarFlujoPreguntas();
            return;
        }

        // Hay texto → generamos rutina directamente
        modoRutinaActivo = true;
        modoSimplificar = false;

        insertarMensaje(message, chatBox, 'user');
        const botMessageElement = insertarMensaje("⏳ Generando rutina diaria...", chatBox, 'bot', false);

        const respuesta = await crearRutinaDiaria(message);
        botMessageElement.getElementsByTagName("span")[0].textContent = respuesta.response;
        chatBox.scrollTop = chatBox.scrollHeight;
        console.log("Antes de actualizarConversacion - user:", message, "bot:", respuesta.response);
        actualizarConversacion(message, respuesta.response)
    });


    obtenerHistorialDeConversaciones();
});

const resumirBtn = document.getElementById("simplify-button");
console.log("ResumirBtn encontrado:", resumirBtn);