document.addEventListener("DOMContentLoaded", async function () {
    // --- Evitar bucle infinito redirigiendo ---
    const sessionToken = localStorage.getItem("session_token");
    const currentPath = window.location.pathname;

    // if (!sessionToken && currentPath !== "/") {
    //     // No logueado y no está en login => ir a login
    //     window.location.href = "/";
    //     return; // Detener ejecución para evitar código innecesario
    // } else if (sessionToken && currentPath === "/") {
    //     // Logueado y está en login => ir a dashboard
    //     window.location.href = "/dashboard/";
    //     return;
    // }
    // // --- Fin comprobación de sesión y redirección inicial ---

    // Continúa con el resto de funciones solo si no hubo redirección:
    loadDisabilityTypes();

    const userNameElement = document.getElementById("userName");
    const dropdownContent = document.getElementById("dropdownContent");
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const logoutButton = document.getElementById("logout");


    // Abrir/Cerrar el dropdown
    userNameElement.addEventListener("click", function (e) {
        e.preventDefault();

        if (userNameElement.textContent === "Iniciar sesión") {
            openModal();
        } else {
            dropdownContent.classList.toggle("active");
        }
    });

    // Cerrar el dropdown si se hace clic fuera
    document.addEventListener("click", function (e) {
        if (!userNameElement.contains(e.target) && !dropdownContent.contains(e.target)) {
            dropdownContent.classList.remove("active");
        }
    });

    function openModal() {
        const modal = document.getElementById("authModal");
        const overlay = document.getElementById("loginOverlay");

        if (modal) modal.classList.add("active");
        if (overlay) overlay.style.display = "block";

        // Bloquear scroll de fondo
        document.body.style.overflow = "hidden";
    }


    function closeModal() {
        const modal = document.getElementById("authModal");
        const overlay = document.getElementById("loginOverlay");

        if (modal) modal.classList.remove("active");
        if (overlay) overlay.style.display = "none";

        // Restaurar scroll
        document.body.style.overflow = "auto";
    }


    async function registerUser(event) {
        event.preventDefault();

        const username = document.getElementById("register-username").value.trim();
        const email = document.getElementById("register-email").value.trim();
        const password = document.getElementById("register-password").value;
        const disabilityTypeId = document.getElementById("register-disability-type").value;
        const customDisability = document.getElementById("custom_disability").value.trim();

        // Validación: debe haber algo en select o en customDisability
        if (!disabilityTypeId && !customDisability) {
            alert("Por favor selecciona un tipo de discapacidad o escribe uno personalizado.");
            return;
        }

        let disability_type_id = disabilityTypeId;

        if (customDisability) {
            // Crear nuevo tipo de discapacidad
            const response = await createDisabilityType(customDisability);
            if (response && response.type_id) {
                disability_type_id = response.type_id;
            } else {
                alert("Error al crear el tipo de discapacidad.");
                return;
            }
        }

        try {
            const response = await fetch("/create_user/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username, email, password, disability_type_id })
            });

            if (response.ok) {
                const data = await response.json();
                // Suponiendo que backend te devuelve token y datos de sesión al crear usuario
                if (data.session_token && data.user_id && data.username) {
                    // Guardar sesión local
                    localStorage.setItem("session_token", data.session_token);
                    localStorage.setItem("user_id", data.user_id);
                    localStorage.setItem("username", data.username);
                    document.cookie = `session_token=${data.session_token}; path=/`;

                    updateUserUI(data.username);
                    closeModal();
                    cargarPreferencias(data.user_id, data.session_token);

                    // Opcional: redirigir a dashboard
                    window.location.href = "/dashboard/";
                } else {
                    alert("Usuario creado, pero no se pudo iniciar sesión automáticamente.");
                }
            } else {
                const data = await response.json();
                alert(data.error);
            }
        } catch (error) {
            console.error("Error en la creación de usuario:", error);
        }
    }


    async function loginUser(event) {
        event.preventDefault();

        const email = document.getElementById("login-email").value;
        const password = document.getElementById("login-password").value;

        try {
            const response = await fetch("/login_user/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password })
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem("session_token", data.session_token);
                localStorage.setItem('user_id', data.user_id);
                localStorage.setItem("username", data.username);
                console.log("User ID after login:", data.user_id);

                document.cookie = `session_token=${data.session_token}; path=/`;

                updateUserUI(data.username);
                closeModal();

                cargarPreferencias(data.user_id, data.session_token);

                window.location.href = "/dashboard/";
            } else {
                const data = await response.json();
                alert(data.error);
            }
        } catch (error) {
            console.error("Error en el inicio de sesión:", error);
        }
    }

    async function checkUserStatus() {
        const sessionToken = localStorage.getItem("session_token");

        if (sessionToken) {
            try {
                const response = await fetch("/get_current_user/", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": sessionToken
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    const username = data.username;
                    localStorage.setItem("username", username); // Asegura que sea válido
                    updateUserUI(username);

                    if (data.user_id) {
                        localStorage.setItem("user_id", data.user_id);
                        cargarPreferencias(data.user_id, sessionToken);
                    }
                } else {
                    // Si no es válido, limpia el localStorage y muestra iniciar sesión
                    localStorage.removeItem("session_token");
                    localStorage.removeItem("user_id");
                    localStorage.removeItem("username");
                    updateUserUI(null);
                }
            } catch (error) {
                console.error("Error al verificar el estado del usuario:", error);
                updateUserUI(null);
            }
        } else {
            updateUserUI(null);
        }
    }

    function updateUserUI(username) {
        const logoutButton = document.getElementById("logout");
        const currentPath = window.location.pathname;

        if (!username) {
            userNameElement.textContent = "Iniciar sesión";
        } else {
            userNameElement.textContent = username;
        }

        if (currentPath === "/dashboard/" || currentPath === "/dashboard") {
            userNameElement.style.display = "none";
            logoutButton.style.display = username ? "inline-block" : "none";
        } else {
            userNameElement.style.display = "inline-block";
            logoutButton.style.display = username ? "inline-block" : "none";
        }

        dropdownContent.classList.remove("active");
    }


    async function logoutUser() {
        const sessionToken = localStorage.getItem('session_token');

        try {
            const response = await fetch('/logout_user/', {
                method: 'POST',
                headers: {
                    'Authorization': sessionToken,
                }
            });

            if (response.ok) {
                // Borrar localStorage
                localStorage.removeItem('session_token');
                localStorage.removeItem('user_id');
                localStorage.removeItem('username'); // si lo tienes

                // Borrar cookies si tienes alguna
                document.cookie.split(";").forEach(c => {
                    document.cookie = c
                        .replace(/^ +/, "")
                        .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
                });

                // Redirigir al inicio
                window.location.href = "/";
            } else {
                console.error("Error al cerrar sesión");
            }

        } catch (error) {
            console.error("Error en logout:", error);
        }
    }

    async function loadDisabilityTypes() {
        console.log("Cargando tipos de discapacidad...");
        try {
            const response = await fetch("/get_disability_types/");
            if (response.ok) {
                const data = await response.json();
                const selectElement = document.getElementById("register-disability-type");
                selectElement.innerHTML = `<option value="">Seleccionar</option>`;
                data.forEach(type => {
                    const option = document.createElement("option");
                    option.value = type.id;
                    option.textContent = type.type_name;
                    selectElement.appendChild(option);
                });
            }
        } catch (error) {
            console.error("Error al cargar los tipos de discapacidad:", error);
        }
    }

    async function createDisabilityType(typeName) {
        try {
            const response = await fetch("/create_disability_type/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ type_name: typeName })
            });

            if (response.ok) {
                const data = await response.json();
                return { type_id: data.type_id };
            } else {
                const data = await response.json();
                alert(data.error);
            }
        } catch (error) {
            console.error("Error al crear el tipo de discapacidad:", error);
        }
    }

    // Eventos
    if (loginForm) {
        loginForm.addEventListener("submit", loginUser);
    }

    if (registerForm) {
        registerForm.addEventListener("submit", registerUser);
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", function (e) {
            e.preventDefault();
            logoutUser();
        });
    }

    function guardarPreferencias(userID, sessionToken) {
        const preferencias = {
            font_size: document.body.font_size || 'medium',
            contrast_mode: document.body.getAttribute('data-constrast-mode') || 'normal',
            screen_reader: window.SpeechSynthesis.speaking,
            animations_enabled: !document.querySelector('#stop_animation'),
            navigation_mode: document.body.getAttribute('data-navigation-mode') || 'normal',
            dislexia: document.body.classList.contains('dislexia-mode'),
            espaciado: document.body.style.letterSpacing || 'normal'
        };

        fetch(`/users/${userID}/preferences/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': sessionToken
            },
            body: JSON.stringify(preferencias)
        })
            .then(response => response.json())
            .then(data => {
                console.log('Preferencias guardadas:', data);
            })
            .catch(error => {
                console.error('Error al guardar preferencias:', error);
            });
    }

    function cargarPreferencias(userID, sessionToken) {
        fetch(`/users/${userID}/preferences/get/`, {
            method: 'GET',
            headers: {
                'Authorization': sessionToken
            }
        })
            .then(response => response.json())
            .then(data => {
                if (data.error) {
                    console.warn('Error al cargar preferencias:', data.error);
                    return;
                }

                console.log('Preferencias cargadas:', data);

                // Aplicar preferencias
                document.body.style.fontSize = data.font_size || 'medium';
                document.body.setAttribute('data-contrast-mode', data.contrast_mode || 'normal');
                document.body.setAttribute('data-navigation-mode', data.navigation_mode || 'normal');
                document.body.style.letterSpacing = data.espaciado || 'normal';

                // Screen Reader
                if (data.screen_reader) {
                    activarLecturaPantalla(true);
                } else {
                    activarLecturaPantalla(false);
                }

                // Animaciones
                if (!data.animations_enabled) {
                    detenerAnimaciones(true);
                } else {
                    detenerAnimaciones(false);
                }

                // Dislexia
                if (data.dislexia) {
                    document.body.classList.add('dislexia-mode');
                } else {
                    document.body.classList.remove('dislexia-mode');
                }
            })
            .catch(error => {
                console.error('Error al cargar preferencias:', error);
            });
    }
    document.body.addEventListener('change', () => {
        const sessionToken = localStorage.getItem("session_token");
        const userID = localStorage.getItem("user_id");

        if (sessionToken && userID) {
            guardarPreferencias(userID, sessionToken);
        }
    });

    await checkUserStatus();
    // Mostrar modal si no hay sesión en páginas restringidas
    if ((currentPath === "/dashboard/" || currentPath === "/chat/") && !sessionToken) {
        openModal();
    }
    const closeModalBtn = document.getElementById("closeModal");
    if (closeModalBtn) {
        closeModalBtn.addEventListener("click", closeModal);
    }

});
