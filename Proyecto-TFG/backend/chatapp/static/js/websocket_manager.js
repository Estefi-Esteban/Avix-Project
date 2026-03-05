// websocket_manager.js

let socket;
let reconnectInterval = 3000;

function connectWebSocket() {
    socket = new WebSocket("ws://localhost:8003/ws/activity/");

    socket.onopen = () => {
        console.log("✅ WebSocket conectado");
    };

    socket.onmessage = (event) => {
        try {
            const receivedData = JSON.parse(event.data);
            if (receivedData.activityData) {
                console.log("📦 Datos recibidos del WebSocket:", receivedData.activityData);
                localStorage.setItem("latestActivityData", JSON.stringify(receivedData.activityData));
            }
        } catch (error) {
            console.error("⚠️ Error procesando el mensaje:", error);
        }
    };

    socket.onerror = (error) => {
        console.error("⚠️ WebSocket Error:", error);
    };

    socket.onclose = () => {
        console.warn("⚠️ WebSocket cerrado. Reconectando en 3 segundos...");
        setTimeout(connectWebSocket, reconnectInterval);
    };
}

const userID = localStorage.getItem("user_id");
if (userId) { 
    // Conectar WebSocket desde cualquier pagina si el usuario inicio sesion
    connectWebSocket();
} else {
    console.warn("❌ No se conecta WebSocket: usuario no autenticado");
}
