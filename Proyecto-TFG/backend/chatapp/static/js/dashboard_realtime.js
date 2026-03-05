document.addEventListener("DOMContentLoaded", function () {
    const ctx = document.getElementById("activityChart").getContext("2d");

    const data = {
        labels: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
        datasets: [{
            label: 'Minutos de actividad',
            data: [0, 0, 0, 0, 0, 0, 0],
            backgroundColor: '#3c4f76'
        }]
    };

    const activityChart = new Chart(ctx, {
        type: 'bar',
        data: data,
        options: {
            responsive: true,
            plugins: {
                legend: { display: true },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.parsed.y.toFixed(2)} minutos`
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    title: { display: true, text: 'Minutos' },
                    ticks: {
                        callback: function (value) {
                            return value.toFixed(2);
                        }
                    },
                    suggestedMax: 5
                }
            }
        }
    });

    function updateChart(activityData) {
        console.log("📊 Actualizando gráfica con:", activityData);

        const updatedData = [
            parseFloat(activityData['Lunes']).toFixed(2),
            parseFloat(activityData['Martes']).toFixed(2),
            parseFloat(activityData['Miércoles']).toFixed(2),
            parseFloat(activityData['Jueves']).toFixed(2),
            parseFloat(activityData['Viernes']).toFixed(2),
            parseFloat(activityData['Sábado']).toFixed(2),
            parseFloat(activityData['Domingo']).toFixed(2)
        ];

        activityChart.data.datasets[0].data = updatedData;

        const maxDataValue = Math.max(...updatedData.map(Number));
        const suggestedMax = maxDataValue <= 1 ? 2 : maxDataValue * 1.2;
        activityChart.options.scales.y.suggestedMax = suggestedMax;

        activityChart.update();
    }

    // NUEVAS FUNCIONES PARA BACKEND:

    async function loadWeeklyActivity() {
        const userId = localStorage.getItem("user_id");
        if (!userId) {
            console.warn("⚠️ No hay user_id para cargar actividad");
            return;
        }

        try {
            const response = await fetch('/get_weekly_activity/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId })
            });
            if (!response.ok) throw new Error('Error cargando actividad');

            const data = await response.json();
            if (data.activity) {
                updateChart(data.activity);
            }
        } catch (e) {
            console.error('⚠️ Error cargando actividad:', e);
        }
    }

    async function saveActivityToBackend(activityData) {
        const userId = localStorage.getItem("user_id");
        if (!userId) {
            console.warn("⚠️ No hay user_id para guardar actividad");
            return;
        }

        try {
            const response = await fetch('/save_weekly_activity/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, activity: activityData })
            });
            if (!response.ok) throw new Error('Error guardando actividad');

            const data = await response.json();
            console.log('✅ Actividad guardada:', data);
        } catch (e) {
            console.error('⚠️ Error guardando actividad:', e);
        }
    }

    // FIN NUEVAS FUNCIONES

    let socket;
    let reconnectInterval = 3000;
    let sessionId = null;

    async function startSession() {
        try {
            const userId = localStorage.getItem("user_id");
            if (!userId) {
                console.warn("⚠️ No se encontró user_id en localStorage");
                return;
            }
            const response = await fetch("/start-session/", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ user_id: userId })
            });
            const data = await response.json();
            console.log("✅ Sesión iniciada:", data);
            sessionId = data.session_id;
        } catch (error) {
            console.error("⚠️ Error al iniciar sesión:", error);
        }
    }

    async function endSession() {
        if (!sessionId) return;
        try {
            await fetch(`/end-session/${sessionId}/`, {
                method: "POST",
                headers: { "Content-Type": "application/json" }
            });
            console.log(`✅ Sesión ${sessionId} finalizada.`);
        } catch (error) {
            console.error("⚠️ Error al finalizar sesión:", error);
        }
    }

    function connectWebSocket() {
        socket = new WebSocket("ws://localhost:8003/ws/activity/");

        socket.onopen = () => {
            console.log("✅ WebSocket conectado en dashboard");
        };

        socket.onmessage = (event) => {
            try {
                const receivedData = JSON.parse(event.data);
                if (receivedData.activityData) {
                    console.log("📦 Datos recibidos en dashboard:", receivedData.activityData);
                    localStorage.setItem("latestActivityData", JSON.stringify(receivedData.activityData));
                    updateChart(receivedData.activityData);

                    // Aquí guardamos en backend cada vez que recibimos datos nuevos
                    saveActivityToBackend(receivedData.activityData);
                }
            } catch (error) {
                console.error("⚠️ Error procesando el mensaje:", error);
            }
        };

        socket.onerror = (error) => {
            console.error("⚠️ WebSocket Error en dashboard:", error);
        };

        socket.onclose = () => {
            console.warn("⚠️ WebSocket cerrado en dashboard. Reconectando en 3 segundos...");
            setTimeout(connectWebSocket, reconnectInterval);
        };
    }

    // Al entrar al dashboard, primero cargamos la actividad almacenada en backend
    loadWeeklyActivity();

    // Conectar WebSocket para recibir actualizaciones en tiempo real
    connectWebSocket();

    // Iniciar sesión
    startSession();

    // Finalizar sesión al cerrar la pestaña o salir
    window.addEventListener("beforeunload", endSession);

    // También actualizar la gráfica si hay cambios en otras pestañas
    window.addEventListener("storage", (event) => {
        if (event.key === "latestActivityData") {
            const updatedData = JSON.parse(event.newValue);
            updateChart(updatedData);
        }
    });
});
